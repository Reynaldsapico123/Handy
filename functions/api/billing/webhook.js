const MAX_WEBHOOK_BYTES = 262144;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SUBSCRIPTION_EVENTS = new Set([
  "subscription_created",
  "subscription_updated",
  "subscription_cancelled",
  "subscription_resumed",
  "subscription_expired",
  "subscription_paused",
  "subscription_unpaused"
]);
const SUBSCRIPTION_STATUSES = new Set([
  "on_trial",
  "active",
  "paused",
  "past_due",
  "unpaid",
  "cancelled",
  "expired"
]);

function jsonResponse(body, status = 200) {
  return Response.json(body, { status });
}

function isPositiveInteger(value) {
  return typeof value === "string" && /^[1-9]\d*$/.test(value);
}

function isTestModeValid(env) {
  return env.LEMONSQUEEZY_TEST_MODE === undefined
    || env.LEMONSQUEEZY_TEST_MODE === "true"
    || env.LEMONSQUEEZY_TEST_MODE === "false";
}

function isWebhookConfigured(env) {
  try {
    const supabaseUrl = new URL(env.SUPABASE_URL);
    return supabaseUrl.protocol === "https:"
      && Boolean(env.SUPABASE_SERVICE_ROLE_KEY)
      && Boolean(env.LEMONSQUEEZY_WEBHOOK_SECRET)
      && isPositiveInteger(env.LEMONSQUEEZY_STORE_ID)
      && isPositiveInteger(env.LEMONSQUEEZY_YEARLY_VARIANT_ID)
      && isTestModeValid(env);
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

async function verifySignature(body, signature, secret) {
  if (!/^[\da-f]{64}$/i.test(signature || "")) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const expected = toHex(new Uint8Array(await crypto.subtle.sign("HMAC", key, body)));
  const supplied = signature.toLowerCase();
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ supplied.charCodeAt(index);
  }
  return difference === 0;
}

function parseIsoDate(value, fieldName) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new Error(`Invalid ${fieldName}`);
  }
  return new Date(value).toISOString();
}

export async function onRequestPost({ request, env }) {
  if (!isWebhookConfigured(env)) {
    return jsonResponse({ error: "Billing webhook is not configured." }, 503);
  }

  let body;
  try {
    body = await readBoundedBody(request);
  } catch (error) {
    console.error("Could not read the Lemon Squeezy webhook body.", error);
    return jsonResponse({ error: "Webhook request could not be read." }, 400);
  }
  if (!body) return jsonResponse({ error: "Webhook request is too large." }, 413);

  const signature = request.headers.get("X-Signature") || "";
  let signatureIsValid = false;
  try {
    signatureIsValid = await verifySignature(body, signature, env.LEMONSQUEEZY_WEBHOOK_SECRET);
  } catch (error) {
    console.error("Could not verify the Lemon Squeezy webhook signature.", error);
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

  const eventName = request.headers.get("X-Event-Name");
  if (!eventName || eventName !== payload?.meta?.event_name) {
    return jsonResponse({ error: "Webhook event name is invalid." }, 400);
  }
  if (!SUBSCRIPTION_EVENTS.has(eventName)) {
    return new Response(null, { status: 204 });
  }

  const subscription = payload?.data;
  const attributes = subscription?.attributes;
  const userId = payload?.meta?.custom_data?.user_id;
  if (
    subscription?.type !== "subscriptions"
    || typeof subscription.id !== "string"
    || !/^[1-9]\d*$/.test(subscription.id)
    || !attributes
    || !UUID_PATTERN.test(userId || "")
    || String(attributes.store_id) !== env.LEMONSQUEEZY_STORE_ID
    || String(attributes.variant_id) !== env.LEMONSQUEEZY_YEARLY_VARIANT_ID
    || !SUBSCRIPTION_STATUSES.has(attributes.status)
    || !/^[1-9]\d*$/.test(String(attributes.customer_id))
    || typeof attributes.test_mode !== "boolean"
    || attributes.test_mode !== (env.LEMONSQUEEZY_TEST_MODE === "true")
  ) {
    return jsonResponse({ error: "Webhook subscription details are invalid." }, 400);
  }

  let renewsAt;
  let endsAt;
  let updatedAt;
  try {
    renewsAt = parseIsoDate(attributes.renews_at, "renews_at");
    endsAt = parseIsoDate(attributes.ends_at, "ends_at");
    updatedAt = parseIsoDate(attributes.updated_at, "updated_at");
    if (!updatedAt) throw new Error("Missing updated_at");
  } catch {
    return jsonResponse({ error: "Webhook subscription dates are invalid." }, 400);
  }

  const eventId = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", body)));
  let databaseResponse;
  try {
    databaseResponse = await fetch(
      `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/apply_lemonsqueezy_subscription_event`,
      {
        method: "POST",
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          p_event_id: eventId,
          p_event_name: eventName,
          p_user_id: userId,
          p_store_id: Number(attributes.store_id),
          p_variant_id: Number(attributes.variant_id),
          p_subscription_id: subscription.id,
          p_customer_id: Number(attributes.customer_id),
          p_status: attributes.status,
          p_renews_at: renewsAt,
          p_ends_at: endsAt,
          p_updated_at: updatedAt
        })
      }
    );
  } catch (error) {
    console.error("Could not save the Lemon Squeezy subscription event.", eventId, error);
    return jsonResponse({ error: "Subscription update could not be saved." }, 502);
  }

  if (!databaseResponse.ok) {
    console.error("Supabase rejected the Lemon Squeezy subscription event.", eventId, databaseResponse.status);
    return jsonResponse({ error: "Subscription update could not be saved." }, 502);
  }

  return new Response(null, { status: 200 });
}
