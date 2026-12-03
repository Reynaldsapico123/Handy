const MAX_WEBHOOK_BYTES = 262144;
const SUBSCRIPTION_EVENTS = new Set([
  "subscription.created",
  "subscription.updated",
  "subscription.cancelled"
]);
const SUBSCRIPTION_STATUSES = new Set([
  "incomplete",
  "incomplete_cancelled",
  "active",
  "past_due",
  "unpaid",
  "cancelled"
]);
const GUMROAD_PRODUCT_PATTERN = /^[A-Za-z0-9_+/-]{1,128}={0,2}$/;

function jsonResponse(body, status = 200) {
  return Response.json(body, { status });
}

function isTestKey(value) {
  return typeof value === "string"
    && value.startsWith("sk_test_")
    && /^[A-Za-z0-9_]+$/.test(value);
}

function isConfigured(env) {
  try {
    const url = new URL(env.SUPABASE_URL);
    return url.protocol === "https:"
      && Boolean(env.SUPABASE_SERVICE_ROLE_KEY)
      && Boolean(env.PAYMONGO_WEBHOOK_SECRET)
      && isTestKey(env.PAYMONGO_SECRET_KEY)
      && /^plan_[A-Za-z0-9_-]{1,128}$/.test(env.PAYMONGO_MONTHLY_PLAN_ID || "")
      && GUMROAD_PRODUCT_PATTERN.test(env.GUMROAD_PRODUCT_ID || "");
  } catch {
    return false;
  }
}

async function readBoundedBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();

  const chunks = [];
  let totalLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalLength += value.length;
    if (totalLength > MAX_WEBHOOK_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function createHmac(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return toHex(new Uint8Array(
    await crypto.subtle.sign("HMAC", key, message)
  ));
}

function prefixBody(prefix, body) {
  const prefixBytes = new TextEncoder().encode(prefix);
  const message = new Uint8Array(prefixBytes.length + body.length);
  message.set(prefixBytes);
  message.set(body, prefixBytes.length);
  return message;
}

function signaturesMatch(expected, supplied) {
  if (!/^[\da-f]{64}$/i.test(supplied || "")) return false;
  const normalized = supplied.toLowerCase();
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ normalized.charCodeAt(index);
  }
  return difference === 0;
}

async function verifySignature(body, header, secret) {
  const parts = Object.fromEntries(
    (header || "").split(/[;,]/).map((part) => {
      const separator = part.indexOf("=");
      return separator < 0
        ? ["", ""]
        : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
    }).filter(([key, value]) => key && value)
  );

  if (parts.t && parts.te) {
    const timestampedSignature = await createHmac(
      secret,
      prefixBody(`${parts.t}.`, body)
    );
    if (signaturesMatch(timestampedSignature, parts.te)) return true;
  }

  const rawBodySignature = await createHmac(secret, body);
  return signaturesMatch(rawBodySignature, parts.te || header);
}

function toIsoDate(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value * 1000).toISOString();
  }
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) {
    return new Date(value).toISOString();
  }
  return new Date().toISOString();
}

function basicAuthorization(secretKey) {
  return `Basic ${btoa(`${secretKey}:`)}`;
}

async function payMongoGet(env, pathname) {
  const response = await fetch(`https://api.paymongo.com/v1/${pathname}`, {
    headers: {
      Authorization: basicAuthorization(env.PAYMONGO_SECRET_KEY),
      Accept: "application/json"
    },
    signal: AbortSignal.timeout(8000)
  });
  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }
  if (!response.ok || !result?.data) {
    console.error("Could not verify the PayMongo webhook resource.", response.status);
    throw new Error("PayMongo resource verification failed.");
  }
  return result.data;
}

async function saveWebhookEvent(env, event) {
  const response = await fetch(
    `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/apply_paymongo_webhook_event`,
    {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...event,
        p_gumroad_product_id: env.GUMROAD_PRODUCT_ID,
        p_updated_at: event.p_updated_at || new Date().toISOString()
      }),
      signal: AbortSignal.timeout(8000)
    }
  );
  if (!response.ok) {
    console.error("Supabase rejected the PayMongo webhook event.", response.status);
    throw new Error("PayMongo event could not be saved.");
  }
}

async function processPaymentEvent(env, eventId, eventName, eventData) {
  const payment = eventData?.data;
  const paymentAttributes = payment?.attributes;
  const paymentIntentId = paymentAttributes?.payment_intent_id;
  if (
    payment?.type !== "payment"
    || typeof paymentIntentId !== "string"
    || paymentAttributes.description !== "Handy Premium - 30 days"
  ) {
    return new Response(null, { status: 204 });
  }

  const paymentIntent = await payMongoGet(
    env,
    `payment_intents/${encodeURIComponent(paymentIntentId)}`
  );
  const attributes = paymentIntent.attributes;
  if (
    paymentIntent.id !== paymentIntentId
    || attributes?.amount !== 9900
    || attributes?.currency !== "PHP"
  ) {
    return jsonResponse({ error: "PayMongo payment details are invalid." }, 400);
  }

  const paid = eventName === "payment.paid"
    && paymentAttributes.status === "paid"
    && attributes.status === "succeeded";
  await saveWebhookEvent(env, {
    p_event_id: eventId,
    p_event_name: eventName,
    p_subscription_id: null,
    p_customer_id: null,
    p_plan_id: null,
    p_subscription_status: null,
    p_payment_intent_id: paymentIntentId,
    p_payment_paid: paid
  });
  return new Response(null, { status: 200 });
}

async function processSubscriptionEvent(env, eventId, eventName, eventData) {
  const resourceId = eventData?.id;
  if (eventData?.type !== "subscription" || typeof resourceId !== "string") {
    return jsonResponse({ error: "PayMongo subscription details are invalid." }, 400);
  }

  const subscription = await payMongoGet(
    env,
    `subscriptions/${encodeURIComponent(resourceId)}`
  );
  const attributes = subscription.attributes;
  const customerId = attributes?.customer_id;
  const planId = attributes?.plan_id;
  const status = attributes?.status;
  if (
    subscription.id !== resourceId
    || typeof customerId !== "string"
    || !/^cus_[A-Za-z0-9]+$/.test(customerId)
    || planId !== env.PAYMONGO_MONTHLY_PLAN_ID
    || !SUBSCRIPTION_STATUSES.has(status)
  ) {
    return new Response(null, { status: 204 });
  }

  const plan = await payMongoGet(
    env,
    `subscriptions/plans/${encodeURIComponent(planId)}`
  );
  if (
    plan.attributes?.amount !== 9900
    || plan.attributes?.currency !== "PHP"
    || plan.attributes?.interval !== "month"
    || plan.attributes?.interval_count !== 1
  ) {
    return new Response(null, { status: 204 });
  }

  await saveWebhookEvent(env, {
    p_event_id: eventId,
    p_event_name: eventName,
    p_subscription_id: resourceId,
    p_customer_id: customerId,
    p_plan_id: planId,
    p_subscription_status: status,
    p_payment_intent_id: null,
    p_payment_paid: false,
    p_updated_at: toIsoDate(attributes.updated_at)
  });
  return new Response(null, { status: 200 });
}

export async function onRequestPost({ request, env }) {
  if (!isConfigured(env)) {
    return jsonResponse({ error: "PayMongo test webhook is not configured." }, 503);
  }

  let body;
  try {
    body = await readBoundedBody(request);
  } catch (error) {
    console.error("Could not read the PayMongo webhook body.", error);
    return jsonResponse({ error: "Webhook request could not be read." }, 400);
  }
  if (!body) return jsonResponse({ error: "Webhook request is too large." }, 413);

  let signatureIsValid = false;
  try {
    signatureIsValid = await verifySignature(
      body,
      request.headers.get("X-Paymongo-Signature") || "",
      env.PAYMONGO_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error("Could not verify the PayMongo webhook signature.", error);
    return jsonResponse({ error: "Webhook signature could not be verified." }, 401);
  }
  if (!signatureIsValid) {
    return jsonResponse({ error: "Webhook signature is invalid." }, 401);
  }

  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return jsonResponse({ error: "Webhook payload must be valid JSON." }, 400);
  }

  const event = payload?.data;
  const eventId = event?.id;
  const attributes = event?.attributes;
  const eventName = attributes?.type;
  if (
    event?.type !== "event"
    || typeof eventId !== "string"
    || !/^evt_[A-Za-z0-9]+$/.test(eventId)
    || attributes?.livemode !== false
    || typeof eventName !== "string"
  ) {
    return jsonResponse({ error: "PayMongo webhook event details are invalid." }, 400);
  }

  try {
    if (eventName === "payment.paid" || eventName === "payment.failed") {
      return await processPaymentEvent(env, eventId, eventName, attributes);
    }
    if (SUBSCRIPTION_EVENTS.has(eventName)) {
      return await processSubscriptionEvent(env, eventId, eventName, attributes.data);
    }
  } catch (error) {
    console.error("Could not process the PayMongo webhook event.", eventId, error);
    return jsonResponse({ error: "Subscription update could not be saved." }, 502);
  }

  return new Response(null, { status: 204 });
}
