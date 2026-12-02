const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SUBSCRIPTION_STATUSES = new Set([
  "alive",
  "payment_method_update_required",
  "pending_cancellation",
  "pending_failure",
  "failed_payment",
  "fixed_subscription_period_ended",
  "cancelled"
]);
const RECURRENCES = new Set([
  "monthly",
  "quarterly",
  "biannually",
  "yearly",
  "every_two_years"
]);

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

function isGumroadProductUrl(value) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:"
      && !url.username
      && !url.password
      && (hostname === "gumroad.com" || hostname.endsWith(".gumroad.com"))
      && /^\/l\/[A-Za-z0-9_-]{1,255}$/.test(url.pathname)
      && !url.search
      && !url.hash;
  } catch {
    return false;
  }
}

function isProductId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_+/-]{1,128}={0,2}$/.test(value);
}

function isGumroadConfigured(env) {
  return Boolean(
    env.SUPABASE_URL
    && isHttpsOrigin(env.SUPABASE_URL)
    && env.SUPABASE_ANON_KEY
    && env.SUPABASE_SERVICE_ROLE_KEY
    && env.GUMROAD_ACCESS_TOKEN
    && isProductId(env.GUMROAD_PRODUCT_ID)
    && isGumroadProductUrl(env.GUMROAD_PRODUCT_URL)
  );
}

function isEmailVerified(authUser) {
  return typeof authUser?.email_confirmed_at === "string"
    || typeof authUser?.confirmed_at === "string";
}

function parseTimestamp(value, field) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new Error(`Gumroad returned an invalid ${field} timestamp.`);
  }
  return new Date(value).toISOString();
}

function normalizeSubscription(subscriber, productId, email) {
  if (
    !subscriber
    || subscriber.product_id !== productId
    || typeof subscriber.email !== "string"
    || subscriber.email.trim().toLowerCase() !== email
  ) {
    return null;
  }
  if (
    typeof subscriber.id !== "string"
    || !subscriber.id.trim()
    || subscriber.id.length > 255
    || typeof subscriber.status !== "string"
    || !SUBSCRIPTION_STATUSES.has(subscriber.status)
    || typeof subscriber.recurrence !== "string"
    || !RECURRENCES.has(subscriber.recurrence)
  ) {
    throw new Error("Gumroad returned an invalid subscription record.");
  }

  return {
    id: subscriber.id,
    status: subscriber.status,
    recurrence: subscriber.recurrence,
    cancelled_at: parseTimestamp(subscriber.cancelled_at, "cancelled_at"),
    ended_at: parseTimestamp(subscriber.ended_at, "ended_at"),
    failed_at: parseTimestamp(subscriber.failed_at, "failed_at"),
    free_trial_ends_at: parseTimestamp(subscriber.free_trial_ends_at, "free_trial_ends_at")
  };
}

export async function onRequestPost({ request, env }) {
  if (!isGumroadConfigured(env)) {
    return jsonResponse({ available: false });
  }

  const authorization = request.headers.get("Authorization") || "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return jsonResponse({ error: "Sign in to your Handy account to refresh Premium status." }, 401);
  }

  const supabaseUrl = env.SUPABASE_URL.replace(/\/+$/, "");
  let authResponse;
  try {
    authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenMatch[1]}`
      },
      signal: AbortSignal.timeout(4000)
    });
  } catch (error) {
    console.error("Could not verify the Handy account for Gumroad entitlement refresh.", error);
    return jsonResponse({ error: "Handy could not verify your account. Please try again." }, 502);
  }
  if (!authResponse.ok) {
    return jsonResponse({ error: "Your sign-in has expired. Sign in again to continue." }, 401);
  }

  let authUser;
  try {
    authUser = await authResponse.json();
  } catch {
    return jsonResponse({ error: "Handy could not verify your account. Please try again." }, 502);
  }
  if (
    !authUser
    || typeof authUser.id !== "string"
    || !UUID_PATTERN.test(authUser.id)
    || !isEmailVerified(authUser)
    || typeof authUser.email !== "string"
    || !authUser.email.includes("@")
  ) {
    return jsonResponse({ error: "Verify your Handy account email to refresh Premium status." }, 403);
  }

  const email = authUser.email.trim().toLowerCase();
  const gumroadUrl = new URL(
    `https://api.gumroad.com/v2/products/${encodeURIComponent(env.GUMROAD_PRODUCT_ID)}/subscribers`
  );
  gumroadUrl.searchParams.set("access_token", env.GUMROAD_ACCESS_TOKEN);
  gumroadUrl.searchParams.set("email", email);

  let gumroadResponse;
  try {
    gumroadResponse = await fetch(gumroadUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5000)
    });
  } catch (error) {
    console.error("Could not retrieve Gumroad subscription status.", error);
    return jsonResponse({ error: "Gumroad could not verify your membership. Please try again." }, 502);
  }
  if (!gumroadResponse.ok) {
    console.error("Gumroad subscription lookup failed.", gumroadResponse.status);
    return jsonResponse({ error: "Gumroad could not verify your membership. Please try again." }, 502);
  }

  let gumroadData;
  try {
    gumroadData = await gumroadResponse.json();
  } catch {
    return jsonResponse({ error: "Gumroad returned an invalid membership response." }, 502);
  }
  if (gumroadData?.success !== true || !Array.isArray(gumroadData.subscribers)) {
    return jsonResponse({ error: "Gumroad returned an invalid membership response." }, 502);
  }

  let subscriptions;
  try {
    subscriptions = gumroadData.subscribers
      .map((subscriber) => normalizeSubscription(subscriber, env.GUMROAD_PRODUCT_ID, email))
      .filter(Boolean);
  } catch (error) {
    console.error("Gumroad returned invalid subscription details.", error);
    return jsonResponse({ error: "Gumroad returned invalid membership details." }, 502);
  }

  const productMatchCount = gumroadData.subscribers.filter((subscriber) =>
    subscriber
    && subscriber.product_id === env.GUMROAD_PRODUCT_ID
  ).length;
  const productAndEmailMatchCount = gumroadData.subscribers.filter((subscriber) =>
    subscriber
    && subscriber.product_id === env.GUMROAD_PRODUCT_ID
    && typeof subscriber.email === "string"
    && subscriber.email.trim().toLowerCase() === email
  ).length;
  console.info("Gumroad entitlement lookup completed.", {
    returnedSubscriberCount: gumroadData.subscribers.length,
    productMatchCount,
    productAndEmailMatchCount,
    acceptedSubscriptionCount: subscriptions.length
  });

  let databaseResponse;
  try {
    databaseResponse = await fetch(
      `${supabaseUrl}/rest/v1/rpc/sync_handy_gumroad_subscription_snapshot`,
      {
        method: "POST",
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          p_user_id: authUser.id,
          p_email: email,
          p_product_id: env.GUMROAD_PRODUCT_ID,
          p_subscriptions: subscriptions
        }),
        signal: AbortSignal.timeout(5000)
      }
    );
  } catch (error) {
    console.error("Could not save the verified Gumroad subscription snapshot.", error);
    return jsonResponse({ error: "Handy could not save your membership status. Please try again." }, 502);
  }
  if (!databaseResponse.ok) {
    console.error("Supabase rejected the verified Gumroad subscription snapshot.", databaseResponse.status);
    return jsonResponse({ error: "Handy could not save your membership status. Please try again." }, 502);
  }

  let profile;
  try {
    profile = await databaseResponse.json();
  } catch {
    return jsonResponse({ error: "Handy returned an invalid membership status." }, 502);
  }
  if (
    !profile
    || typeof profile.is_premium !== "boolean"
    || typeof profile.premium_tier !== "string"
  ) {
    return jsonResponse({ error: "Handy returned an invalid membership status." }, 502);
  }

  console.info("Gumroad subscription snapshot synchronized.", {
    acceptedSubscriptionCount: subscriptions.length,
    isPremium: profile.is_premium,
    premiumTier: profile.premium_tier
  });

  return jsonResponse({
    available: true,
    isPremium: profile.is_premium,
    premiumTier: profile.premium_tier
  });
}
