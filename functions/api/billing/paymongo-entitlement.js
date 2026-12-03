const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GUMROAD_PRODUCT_PATTERN = /^[A-Za-z0-9_+/-]{1,128}={0,2}$/;

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function onRequestPost({ request, env }) {
  if (
    !env.SUPABASE_URL
    || !env.SUPABASE_ANON_KEY
    || !env.SUPABASE_SERVICE_ROLE_KEY
    || !GUMROAD_PRODUCT_PATTERN.test(env.GUMROAD_PRODUCT_ID || "")
  ) {
    return jsonResponse({ error: "Premium status is not configured." }, 503);
  }

  const tokenMatch = (request.headers.get("Authorization") || "").match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return jsonResponse({ error: "Sign in to verify your Premium status." }, 401);
  }

  let authResponse;
  try {
    authResponse = await fetch(`${env.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenMatch[1]}`
      },
      signal: AbortSignal.timeout(5000)
    });
  } catch (error) {
    console.error("Could not verify the Handy account for Premium status.", error);
    return jsonResponse({ error: "Premium status could not be verified. Please try again." }, 502);
  }
  if (!authResponse.ok) {
    return jsonResponse({ error: "Your sign-in has expired. Sign in again to continue." }, 401);
  }

  let authUser;
  try {
    authUser = await authResponse.json();
  } catch {
    return jsonResponse({ error: "Premium status could not be verified. Please try again." }, 502);
  }
  if (typeof authUser?.id !== "string" || !UUID_PATTERN.test(authUser.id)) {
    return jsonResponse({ error: "Premium status could not be verified. Please sign in again." }, 401);
  }

  let databaseResponse;
  try {
    databaseResponse = await fetch(
      `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/refresh_handy_premium_entitlement`,
      {
        method: "POST",
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          p_user_id: authUser.id,
          p_gumroad_product_id: env.GUMROAD_PRODUCT_ID
        }),
        signal: AbortSignal.timeout(8000)
      }
    );
  } catch (error) {
    console.error("Could not refresh the Handy Premium entitlement.", error);
    return jsonResponse({ error: "Premium status could not be refreshed. Please try again." }, 502);
  }
  if (!databaseResponse.ok) {
    console.error("Supabase rejected the Premium entitlement refresh.", databaseResponse.status);
    return jsonResponse({ error: "Premium status could not be refreshed. Please try again." }, 502);
  }

  let entitlement;
  try {
    entitlement = await databaseResponse.json();
  } catch {
    return jsonResponse({ error: "Premium status returned an invalid response." }, 502);
  }
  if (
    typeof entitlement?.is_premium !== "boolean"
    || typeof entitlement?.premium_tier !== "string"
  ) {
    return jsonResponse({ error: "Premium status returned an invalid response." }, 502);
  }

  return jsonResponse({
    isPremium: entitlement.is_premium,
    premiumTier: entitlement.premium_tier
  });
}
