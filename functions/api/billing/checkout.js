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

function isTrustedCheckoutUrl(value, env) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const customHost = env.LEMONSQUEEZY_CHECKOUT_HOST?.toLowerCase();
    return url.protocol === "https:"
      && !url.username
      && !url.password
      && (
        hostname === "lemonsqueezy.com"
        || hostname.endsWith(".lemonsqueezy.com")
        || (customHost && hostname === customHost)
      );
  } catch {
    return false;
  }
}

export async function onRequestPost({ request, env }) {
  if (!isBillingConfigured(env)) {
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
  if (!requestData || requestData.plan !== "yearly") {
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
      }
    });
  } catch (error) {
    console.error("Could not verify the Handy account for checkout.", error);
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

  let profileResponse;
  try {
    const profileUrl = new URL(`${supabaseUrl}/rest/v1/handy_profiles`);
    profileUrl.searchParams.set("select", "is_premium");
    profileUrl.searchParams.set("id", `eq.${authUser.id}`);
    profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`
      }
    });
  } catch (error) {
    console.error("Could not load the Handy profile for checkout.", error);
    return jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  if (!profileResponse.ok) {
    console.error("Handy profile lookup failed during checkout.", profileResponse.status);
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

  const checkoutPayload = {
    data: {
      type: "checkouts",
      attributes: {
        product_options: {
          redirect_url: `${new URL(env.BILLING_SITE_URL).origin}/?billing=return`
        },
        checkout_data: {
          email: typeof authUser.email === "string" ? authUser.email : undefined,
          custom: { user_id: authUser.id }
        },
        test_mode: env.LEMONSQUEEZY_TEST_MODE === "true"
      },
      relationships: {
        store: {
          data: { type: "stores", id: env.LEMONSQUEEZY_STORE_ID }
        },
        variant: {
          data: { type: "variants", id: env.LEMONSQUEEZY_YEARLY_VARIANT_ID }
        }
      }
    }
  };

  let checkoutResponse;
  try {
    checkoutResponse = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
      method: "POST",
      headers: {
        Accept: "application/vnd.api+json",
        "Content-Type": "application/vnd.api+json",
        Authorization: `Bearer ${env.LEMONSQUEEZY_API_KEY}`
      },
      body: JSON.stringify(checkoutPayload)
    });
  } catch (error) {
    console.error("Lemon Squeezy checkout creation failed.", error);
    return jsonResponse({ error: "Secure checkout could not be started. Please try again." }, 502);
  }
  if (!checkoutResponse.ok) {
    console.error("Lemon Squeezy rejected checkout creation.", checkoutResponse.status);
    return jsonResponse({ error: "Secure checkout could not be started. Please try again." }, 502);
  }

  let checkout;
  try {
    checkout = await checkoutResponse.json();
  } catch {
    return jsonResponse({ error: "Secure checkout returned an invalid response. Please try again." }, 502);
  }
  const checkoutUrl = checkout?.data?.attributes?.url;
  if (typeof checkoutUrl !== "string" || !isTrustedCheckoutUrl(checkoutUrl, env)) {
    console.error("Lemon Squeezy returned an untrusted checkout URL.");
    return jsonResponse({ error: "Secure checkout returned an invalid destination." }, 502);
  }

  return jsonResponse({ checkoutUrl });
}
