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

export function onRequestGet({ env }) {
  const checks = {
    supabaseUrl: isHttpsOrigin(env.SUPABASE_URL),
    supabaseAnonKey: Boolean(env.SUPABASE_ANON_KEY),
    supabaseServiceRoleKey: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
    gumroadAccessToken: Boolean(env.GUMROAD_ACCESS_TOKEN),
    gumroadProductId: isProductId(env.GUMROAD_PRODUCT_ID),
    gumroadProductUrl: isGumroadProductUrl(env.GUMROAD_PRODUCT_URL)
  };

  return Response.json(
    { available: isGumroadConfigured(env), checks },
    { headers: { "Cache-Control": "no-store" } }
  );
}
