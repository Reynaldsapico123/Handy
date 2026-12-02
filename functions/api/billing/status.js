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

function isPositiveInteger(value) {
  return typeof value === "string" && /^[1-9]\d*$/.test(value);
}

function isTestModeValid(env) {
  return env.LEMONSQUEEZY_TEST_MODE === undefined
    || env.LEMONSQUEEZY_TEST_MODE === "true"
    || env.LEMONSQUEEZY_TEST_MODE === "false";
}

function isBillingConfigured(env) {
  return Boolean(
    env.SUPABASE_URL
    && isHttpsOrigin(env.SUPABASE_URL)
    && env.SUPABASE_ANON_KEY
    && env.SUPABASE_SERVICE_ROLE_KEY
    && env.LEMONSQUEEZY_API_KEY
    && env.LEMONSQUEEZY_WEBHOOK_SECRET
    && isPositiveInteger(env.LEMONSQUEEZY_STORE_ID)
    && isPositiveInteger(env.LEMONSQUEEZY_YEARLY_VARIANT_ID)
    && isHttpsOrigin(env.BILLING_SITE_URL)
    && isTestModeValid(env)
  );
}

export function onRequestGet({ env }) {
  return Response.json(
    { available: isBillingConfigured(env) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
