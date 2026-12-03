const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PRICE_CENTAVOS = 9900;

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

function isHttpsOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      && url.pathname === "/"
      && !url.search
      && !url.hash;
  } catch {
    return false;
  }
}

function isTestKey(value, prefix) {
  return typeof value === "string"
    && value.startsWith(prefix)
    && /^[A-Za-z0-9_]+$/.test(value);
}

function isConfigured(env) {
  return Boolean(
    isHttpsOrigin(env.SUPABASE_URL)
    && env.SUPABASE_ANON_KEY
    && env.SUPABASE_SERVICE_ROLE_KEY
    && isTestKey(env.PAYMONGO_SECRET_KEY, "sk_test_")
    && isTestKey(env.PAYMONGO_PUBLIC_KEY, "pk_test_")
    && env.PAYMONGO_WEBHOOK_SECRET
    && /^plan_[A-Za-z0-9_-]{1,128}$/.test(env.PAYMONGO_MONTHLY_PLAN_ID || "")
    && /^[A-Za-z0-9_+/-]{1,128}={0,2}$/.test(env.GUMROAD_PRODUCT_ID || "")
    && isHttpsOrigin(env.BILLING_SITE_URL)
  );
}

function isValidName(value) {
  return typeof value === "string"
    && value.trim().length > 0
    && value.trim().length <= 80
    && !/[\u0000-\u001f\u007f]/.test(value);
}

function isValidPhone(value) {
  return value === ""
    || (typeof value === "string" && /^\+?\d{7,15}$/.test(value));
}

function basicAuthorization(secretKey) {
  return `Basic ${btoa(`${secretKey}:`)}`;
}

function databaseHeaders(env) {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json"
  };
}

async function getPayMongoCustomerId(env, userId) {
  const url = new URL(`${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/handy_paymongo_customers`);
  url.searchParams.set("select", "paymongo_customer_id");
  url.searchParams.set("user_id", `eq.${userId}`);
  url.searchParams.set("limit", "1");
  const response = await fetch(url, {
    headers: databaseHeaders(env),
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) {
    console.error("Could not look up the PayMongo customer mapping.", response.status);
    throw new Error("Secure checkout could not be started. Please try again.");
  }
  const rows = await response.json();
  return Array.isArray(rows) ? rows[0]?.paymongo_customer_id : null;
}

async function savePayMongoCustomer(env, userId, customerId) {
  const response = await fetch(
    `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/handy_paymongo_customers`,
    {
      method: "POST",
      headers: {
        ...databaseHeaders(env),
        Prefer: "resolution=ignore-duplicates,return=minimal"
      },
      body: JSON.stringify({
        user_id: userId,
        paymongo_customer_id: customerId
      }),
      signal: AbortSignal.timeout(5000)
    }
  );
  if (!response.ok) {
    console.error("Could not save the PayMongo customer mapping.", response.status);
    throw new Error("Secure checkout could not be started. Please try again.");
  }
}

async function saveCheckoutRecord(env, table, record) {
  const response = await fetch(
    `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/${table}`,
    {
      method: "POST",
      headers: {
        ...databaseHeaders(env),
        Prefer: "return=minimal"
      },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(5000)
    }
  );
  if (!response.ok) {
    console.error(`Could not save the PayMongo ${table} record.`, response.status);
    throw new Error("Secure checkout could not be started. Please try again.");
  }
}

async function payMongoRequest(env, pathname, body) {
  const response = await fetch(`https://api.paymongo.com/v1/${pathname}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: basicAuthorization(env.PAYMONGO_SECRET_KEY),
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(8000)
  });
  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }
  if (!response.ok) {
    console.error("PayMongo rejected the checkout request.", response.status);
    throw new Error("Secure checkout could not be started. Please try again.");
  }
  if (!result?.data) {
    console.error("PayMongo returned an invalid checkout response.");
    throw new Error("Secure checkout returned an invalid response. Please try again.");
  }
  return result.data;
}

async function verifyHandyUser(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return { error: jsonResponse({ error: "Sign in to your Handy account before starting checkout." }, 401) };
  }

  let response;
  try {
    response = await fetch(`${env.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenMatch[1]}`
      },
      signal: AbortSignal.timeout(5000)
    });
  } catch (error) {
    console.error("Could not verify the Handy account for PayMongo checkout.", error);
    return { error: jsonResponse({ error: "Handy could not verify your account. Please try again." }, 502) };
  }
  if (!response.ok) {
    return { error: jsonResponse({ error: "Your sign-in has expired. Sign in again to continue." }, 401) };
  }

  let authUser;
  try {
    authUser = await response.json();
  } catch {
    return { error: jsonResponse({ error: "Handy could not verify your account. Please try again." }, 502) };
  }
  if (!authUser || typeof authUser.id !== "string" || !UUID_PATTERN.test(authUser.id)) {
    return { error: jsonResponse({ error: "Handy could not verify your account. Please sign in again." }, 401) };
  }
  if (
    typeof authUser.email !== "string"
    || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(authUser.email)
    || (typeof authUser.email_confirmed_at !== "string" && typeof authUser.confirmed_at !== "string")
  ) {
    return { error: jsonResponse({ error: "Verify your Handy account email before starting a Premium purchase." }, 403) };
  }

  let profileResponse;
  try {
    const profileUrl = new URL(`${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/handy_profiles`);
    profileUrl.searchParams.set("select", "is_premium");
    profileUrl.searchParams.set("id", `eq.${authUser.id}`);
    profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenMatch[1]}`
      },
      signal: AbortSignal.timeout(5000)
    });
  } catch (error) {
    console.error("Could not load the Handy profile for PayMongo checkout.", error);
    return { error: jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502) };
  }
  if (!profileResponse.ok) {
    console.error("Handy profile lookup failed during PayMongo checkout.", profileResponse.status);
    return { error: jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502) };
  }

  let profiles;
  try {
    profiles = await profileResponse.json();
  } catch {
    return { error: jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502) };
  }
  if (!Array.isArray(profiles) || !profiles[0]) {
    return { error: jsonResponse({ error: "Your Handy profile is not ready for checkout yet." }, 409) };
  }
  if (profiles[0].is_premium === true) {
    return { error: jsonResponse({ error: "Handy Premium is already active on your account." }, 409) };
  }

  return { user: authUser };
}

async function createPayMongoCustomer(env, user, customerDetails) {
  let customerId = await getPayMongoCustomerId(env, user.id);
  if (customerId) return customerId;

  const customer = await payMongoRequest(env, "customers", {
    data: {
      attributes: {
        first_name: customerDetails.firstName.trim(),
        last_name: customerDetails.lastName.trim(),
        email: user.email,
        default_device: "email"
      }
    }
  });
  if (typeof customer.id !== "string" || !/^cus_[A-Za-z0-9]+$/.test(customer.id)) {
    console.error("PayMongo returned an invalid customer identifier.");
    throw new Error("Secure checkout returned an invalid response. Please try again.");
  }

  await savePayMongoCustomer(env, user.id, customer.id);
  customerId = await getPayMongoCustomerId(env, user.id);
  if (!customerId) {
    throw new Error("Secure checkout could not be started. Please try again.");
  }
  return customerId;
}

async function verifyMonthlyPlan(env) {
  const plan = await payMongoRequest(
    env,
    `subscriptions/plans/${encodeURIComponent(env.PAYMONGO_MONTHLY_PLAN_ID)}`
  );
  const attributes = plan.attributes;
  if (
    attributes?.amount !== PRICE_CENTAVOS
    || attributes?.currency !== "PHP"
    || attributes?.interval !== "month"
    || attributes?.interval_count !== 1
  ) {
    console.error("The configured PayMongo plan is not the expected ₱99 monthly plan.");
    throw new Error("The configured PayMongo plan must be PHP 99 billed every month.");
  }
}

export async function onRequestPost({ request, env }) {
  if (!isConfigured(env)) {
    return jsonResponse({ error: "PayMongo test checkout is not configured for this site yet." }, 503);
  }

  let requestData;
  try {
    const requestText = await request.text();
    if (requestText.length > 2048) {
      return jsonResponse({ error: "Checkout request is too large." }, 413);
    }
    requestData = JSON.parse(requestText);
  } catch {
    return jsonResponse({ error: "Checkout request must be valid JSON." }, 400);
  }

  const { flow, paymentMethod, firstName, lastName, phone = "" } = requestData || {};
  const validFlow = (flow === "subscription" && ["card", "paymaya"].includes(paymentMethod))
    || (flow === "gcash" && paymentMethod === "gcash");
  if (
    !validFlow
    || !isValidName(firstName)
    || !isValidName(lastName)
    || !isValidPhone(phone)
  ) {
    return jsonResponse({ error: "The selected payment option or billing details are invalid." }, 400);
  }

  const verification = await verifyHandyUser(request, env);
  if (verification.error) return verification.error;

  try {
    let paymentIntent;
    if (flow === "subscription") {
      await verifyMonthlyPlan(env);
      const customerId = await createPayMongoCustomer(env, verification.user, {
        firstName,
        lastName
      });
      const subscription = await payMongoRequest(env, "subscriptions", {
        data: {
          attributes: {
            customer_id: customerId,
            plan_id: env.PAYMONGO_MONTHLY_PLAN_ID
          }
        }
      });
      const subscriptionAttributes = subscription.attributes;
      const latestInvoice = subscriptionAttributes?.latest_invoice?.data
        || subscriptionAttributes?.latest_invoice;
      const invoiceIntent = latestInvoice?.payment_intent?.data
        || latestInvoice?.payment_intent;
      const intentId = typeof invoiceIntent === "string" ? invoiceIntent : invoiceIntent?.id;
      if (
        typeof subscription.id !== "string"
        || !/^sub_[A-Za-z0-9]+$/.test(subscription.id)
        || typeof subscriptionAttributes?.status !== "string"
        || typeof intentId !== "string"
        || !/^pi_[A-Za-z0-9]+$/.test(intentId)
      ) {
        console.error("PayMongo returned incomplete subscription checkout details.");
        throw new Error("Secure checkout returned an invalid response. Please try again.");
      }

      const resolvedIntent = typeof invoiceIntent === "object" ? invoiceIntent : null;
      let clientKey = resolvedIntent?.client_key || resolvedIntent?.attributes?.client_key;
      if (typeof clientKey !== "string") {
        const retrievedIntent = await payMongoRequest(
          env,
          `payment_intents/${encodeURIComponent(intentId)}`
        );
        clientKey = retrievedIntent.client_key || retrievedIntent.attributes?.client_key;
      }
      if (typeof clientKey !== "string") {
        console.error("PayMongo did not return a client key for the subscription invoice.");
        throw new Error("Secure checkout returned an invalid response. Please try again.");
      }

      await saveCheckoutRecord(env, "handy_paymongo_subscriptions", {
        subscription_id: subscription.id,
        user_id: verification.user.id,
        paymongo_customer_id: customerId,
        plan_id: env.PAYMONGO_MONTHLY_PLAN_ID,
        status: subscriptionAttributes.status,
        updated_at: new Date().toISOString()
      });
      paymentIntent = { id: intentId, client_key: clientKey };
    } else {
      paymentIntent = await payMongoRequest(env, "payment_intents", {
        data: {
          attributes: {
            amount: PRICE_CENTAVOS,
            currency: "PHP",
            payment_method_allowed: ["gcash"],
            description: "Handy Premium - 30 days"
          }
        }
      });
      if (
        typeof paymentIntent.id !== "string"
        || !/^pi_[A-Za-z0-9]+$/.test(paymentIntent.id)
        || typeof paymentIntent.client_key !== "string"
      ) {
        console.error("PayMongo returned incomplete GCash checkout details.");
        throw new Error("Secure checkout returned an invalid response. Please try again.");
      }
      await saveCheckoutRecord(env, "handy_paymongo_one_time_payments", {
        payment_intent_id: paymentIntent.id,
        user_id: verification.user.id,
        amount: PRICE_CENTAVOS,
        status: "pending"
      });
    }

    return jsonResponse({
      flow,
      paymentIntentId: paymentIntent.id,
      clientKey: paymentIntent.client_key,
      publicKey: env.PAYMONGO_PUBLIC_KEY,
      returnUrl: `${new URL(env.BILLING_SITE_URL).origin}/?billing=return`,
      customer: {
        name: `${firstName.trim()} ${lastName.trim()}`,
        email: verification.user.email,
        phone
      }
    });
  } catch (error) {
    console.error("Could not start PayMongo checkout.", error);
    return jsonResponse({
      error: error.message || "Secure checkout could not be started. Please try again."
    }, 502);
  }
}
