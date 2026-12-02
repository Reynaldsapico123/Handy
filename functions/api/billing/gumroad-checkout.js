const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

export async function onRequestPost({ request, env }) {
  if (!isGumroadConfigured(env)) {
    return jsonResponse({ error: "Premium checkout is not configured for this site yet." }, 503);
  }

  const authorization = request.headers.get("Authorization") || "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return jsonResponse({ error: "Sign in to your Handy account before starting checkout." }, 401);
  }

  let requestData;
  try {
    const requestText = await request.text();
    if (requestText.length > 1024) {
      return jsonResponse({ error: "Checkout request is too large." }, 413);
    }
    requestData = JSON.parse(requestText);
  } catch {
    return jsonResponse({ error: "Checkout request must be valid JSON." }, 400);
  }
  if (!requestData || requestData.plan !== "monthly") {
    return jsonResponse({ error: "The requested Premium plan is not available." }, 400);
  }

  const supabaseUrl = env.SUPABASE_URL.replace(/\/+$/, "");
  const accessToken = tokenMatch[1];
  let authResponse;
  try {
    authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`
      },
      signal: AbortSignal.timeout(4000)
    });
  } catch (error) {
    console.error("Could not verify the Handy account for Gumroad checkout.", error);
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
  if (!authUser || typeof authUser.id !== "string" || !UUID_PATTERN.test(authUser.id)) {
    return jsonResponse({ error: "Handy could not verify your account. Please sign in again." }, 401);
  }
  if (!isEmailVerified(authUser) || typeof authUser.email !== "string" || !authUser.email.includes("@")) {
    return jsonResponse({
      error: "Verify your Handy account email before starting a Premium membership."
    }, 403);
  }

  let profileResponse;
  try {
    const profileUrl = new URL(`${supabaseUrl}/rest/v1/handy_profiles`);
    profileUrl.searchParams.set("select", "is_premium");
    profileUrl.searchParams.set("id", `eq.${authUser.id}`);
    profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`
      },
      signal: AbortSignal.timeout(4000)
    });
  } catch (error) {
    console.error("Could not load the Handy profile for Gumroad checkout.", error);
    return jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  if (!profileResponse.ok) {
    console.error("Handy profile lookup failed during Gumroad checkout.", profileResponse.status);
    return jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }

  let profiles;
  try {
    profiles = await profileResponse.json();
  } catch {
    return jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  if (!Array.isArray(profiles) || !profiles[0]) {
    return jsonResponse({ error: "Your Handy profile is not ready for checkout yet." }, 409);
  }
  if (profiles[0].is_premium === true) {
    return jsonResponse({ error: "Handy Premium is already active on your account." }, 409);
  }

  return jsonResponse({ checkoutUrl: env.GUMROAD_PRODUCT_URL });
}
