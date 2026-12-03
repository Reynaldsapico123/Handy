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

function isPlanId(value) {
  return typeof value === "string" && /^plan_[A-Za-z0-9_-]{1,128}$/.test(value);
}

function isGumroadProductId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_+/-]{1,128}={0,2}$/.test(value);
}

function getConfiguration(env) {
  const checks = {
    supabaseUrl: isHttpsOrigin(env.SUPABASE_URL),
    supabaseAnonKey: Boolean(env.SUPABASE_ANON_KEY),
    supabaseServiceRoleKey: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
    paymongoSecretKey: isTestKey(env.PAYMONGO_SECRET_KEY, "sk_test_"),
    paymongoPublicKey: isTestKey(env.PAYMONGO_PUBLIC_KEY, "pk_test_"),
    paymongoWebhookSecret: Boolean(env.PAYMONGO_WEBHOOK_SECRET),
    paymongoMonthlyPlanId: isPlanId(env.PAYMONGO_MONTHLY_PLAN_ID),
    gumroadProductId: isGumroadProductId(env.GUMROAD_PRODUCT_ID),
    billingSiteUrl: isHttpsOrigin(env.BILLING_SITE_URL)
  };
  const common = checks.supabaseUrl
    && checks.supabaseAnonKey
    && checks.supabaseServiceRoleKey
    && checks.paymongoSecretKey
    && checks.paymongoPublicKey
    && checks.paymongoWebhookSecret
    && checks.gumroadProductId
    && checks.billingSiteUrl;

  return {
    available: common && checks.paymongoMonthlyPlanId,
    checks
  };
}

export function onRequestGet({ env }) {
  const configuration = getConfiguration(env);
  return Response.json(
    {
      available: configuration.available,
      publicKey: configuration.available ? env.PAYMONGO_PUBLIC_KEY : null,
      checks: configuration.checks
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
