const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

globalThis.crypto = crypto.webcrypto;

const root = path.resolve(__dirname, "..");
const testUserId = "73a2f9d1-7db4-4a80-9f2d-3b4e39ef5c77";
const env = {
  SUPABASE_URL: "https://handy-test.supabase.co",
  SUPABASE_ANON_KEY: "test-publishable-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  GUMROAD_ACCESS_TOKEN: "test-gumroad-token",
  GUMROAD_PRODUCT_ID: "ApqHnz6xd9Nxm-6uG-i-_w==",
  GUMROAD_PRODUCT_URL: "https://reynalds6.gumroad.com/l/handy-premium",
  LEMONSQUEEZY_API_KEY: "test-api-key",
  LEMONSQUEEZY_WEBHOOK_SECRET: "test-webhook-secret",
  LEMONSQUEEZY_STORE_ID: "123",
  LEMONSQUEEZY_YEARLY_VARIANT_ID: "456",
  LEMONSQUEEZY_TEST_MODE: "false",
  BILLING_SITE_URL: "https://handy.example"
};

async function loadPageFunction(filePath) {
  const source = await fs.readFile(path.join(root, filePath), "utf8");
  return import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
}

async function readJson(response) {
  return response.json();
}

async function main() {
  const gumroadMigration = await fs.readFile(
    path.join(root, "migrations", "005_gumroad_billing.sql"),
    "utf8"
  );
  assert.strictEqual(
    (gumroadMigration.match(/and \(ended_at is null or ended_at > now\(\)\)/g) || []).length,
    2,
    "Gumroad entitlement and tier checks must preserve access until the subscription end date"
  );
  assert.strictEqual(
    gumroadMigration.includes("(cancelled_at is null or cancelled_at > now())"),
    false,
    "The cancellation timestamp must not revoke access before the paid-through end date"
  );
  const gumroadProductScopeMigration = await fs.readFile(
    path.join(root, "migrations", "006_scope_gumroad_entitlements_to_product.sql"),
    "utf8"
  );
  assert.strictEqual(
    (gumroadProductScopeMigration.match(/and product_id = p_product_id/g) || []).length,
    2,
    "Gumroad entitlement and tier checks must only use the configured product's subscriptions"
  );

  const statusFunction = await loadPageFunction("functions/api/billing/status.js");
  const checkoutFunction = await loadPageFunction("functions/api/billing/checkout.js");
  const webhookFunction = await loadPageFunction("functions/api/billing/webhook.js");
  const gumroadStatusFunction = await loadPageFunction("functions/api/billing/gumroad-status.js");
  const gumroadCheckoutFunction = await loadPageFunction("functions/api/billing/gumroad-checkout.js");
  const gumroadEntitlementFunction = await loadPageFunction("functions/api/billing/gumroad-entitlement.js");

  const unavailable = await statusFunction.onRequestGet({ env: {} });
  assert.deepStrictEqual(await readJson(unavailable), { available: false });
  assert.strictEqual(unavailable.status, 200);
  assert.strictEqual(
    await fs.access(path.join(root, "dist", "functions")).then(() => true, () => false),
    false,
    "Production static output must not publish the Pages Function source files"
  );

  const available = await statusFunction.onRequestGet({ env });
  assert.deepStrictEqual(await readJson(available), { available: true });

  const gumroadUnavailable = await gumroadStatusFunction.onRequestGet({ env: {} });
  assert.deepStrictEqual(await readJson(gumroadUnavailable), {
    available: false,
    checks: {
      supabaseUrl: false,
      supabaseAnonKey: false,
      supabaseServiceRoleKey: false,
      gumroadAccessToken: false,
      gumroadProductId: false,
      gumroadProductUrl: false
    }
  });
  const gumroadAvailable = await gumroadStatusFunction.onRequestGet({ env });
  const gumroadAvailableJson = await readJson(gumroadAvailable);
  assert.strictEqual(gumroadAvailableJson.available, true);
  assert.deepStrictEqual(gumroadAvailableJson.checks, {
    supabaseUrl: true,
    supabaseAnonKey: true,
    supabaseServiceRoleKey: true,
    gumroadAccessToken: true,
    gumroadProductId: true,
    gumroadProductUrl: true
  });
  const untrustedGumroadProduct = await gumroadStatusFunction.onRequestGet({
    env: { ...env, GUMROAD_PRODUCT_URL: "https://evilgumroad.com/l/handy-premium" }
  });
  assert.strictEqual((await readJson(untrustedGumroadProduct)).available, false);

  const missingConfig = await checkoutFunction.onRequestPost({
    request: new Request("https://handy.example/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ plan: "yearly" })
    }),
    env: {}
  });
  assert.strictEqual(missingConfig.status, 503);

  const originalFetch = globalThis.fetch;
  try {
    let checkoutPayload;
    globalThis.fetch = async (input, options = {}) => {
      const requestUrl = String(input);
      if (requestUrl.endsWith("/auth/v1/user")) {
        assert.strictEqual(options.headers.Authorization, "Bearer user-access-token");
        return Response.json({ id: testUserId, email: "traveler@example.com" });
      }
      if (requestUrl.includes("/rest/v1/handy_profiles")) {
        assert.strictEqual(options.headers.Authorization, "Bearer user-access-token");
        return Response.json([{ is_premium: false }]);
      }
      if (requestUrl === "https://api.lemonsqueezy.com/v1/checkouts") {
        assert.strictEqual(options.headers.Authorization, `Bearer ${env.LEMONSQUEEZY_API_KEY}`);
        checkoutPayload = JSON.parse(options.body);
        return Response.json({
          data: {
            attributes: {
              url: "https://handy.lemonsqueezy.com/checkout/custom/example"
            }
          }
        });
      }
      throw new Error(`Unexpected checkout request: ${requestUrl}`);
    };

    const checkoutResponse = await checkoutFunction.onRequestPost({
      request: new Request("https://handy.example/api/billing/checkout", {
        method: "POST",
        headers: {
          Authorization: "Bearer user-access-token",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ plan: "yearly" })
      }),
      env
    });
    assert.strictEqual(checkoutResponse.status, 200);
    assert.deepStrictEqual(await readJson(checkoutResponse), {
      checkoutUrl: "https://handy.lemonsqueezy.com/checkout/custom/example"
    });
    assert.strictEqual(
      checkoutPayload.data.attributes.checkout_data.custom.user_id,
      testUserId
    );
    assert.strictEqual(
      checkoutPayload.data.relationships.variant.data.id,
      env.LEMONSQUEEZY_YEARLY_VARIANT_ID
    );
    assert.strictEqual(checkoutPayload.data.attributes.test_mode, false);

    const profilePremium = globalThis.fetch;
    globalThis.fetch = async (input, options = {}) => {
      if (String(input).endsWith("/auth/v1/user")) {
        return Response.json({ id: testUserId, email: "traveler@example.com" });
      }
      if (String(input).includes("/rest/v1/handy_profiles")) {
        return Response.json([{ is_premium: true }]);
      }
      throw new Error(`Premium accounts must not create another checkout: ${String(input)}`);
    };
    const alreadyPremium = await checkoutFunction.onRequestPost({
      request: new Request("https://handy.example/api/billing/checkout", {
        method: "POST",
        headers: {
          Authorization: "Bearer user-access-token",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ plan: "yearly" })
      }),
      env
    });
    assert.strictEqual(alreadyPremium.status, 409);
    globalThis.fetch = profilePremium;
  } finally {
    globalThis.fetch = originalFetch;
  }

  const gumroadCheckoutMissingConfig = await gumroadCheckoutFunction.onRequestPost({
    request: new Request("https://handy.example/api/billing/gumroad-checkout", {
      method: "POST",
      body: JSON.stringify({ plan: "monthly" })
    }),
    env: {}
  });
  assert.strictEqual(gumroadCheckoutMissingConfig.status, 503);

  const originalGumroadFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (input, options = {}) => {
      const requestUrl = String(input);
      if (requestUrl.endsWith("/auth/v1/user")) {
        assert.strictEqual(options.headers.Authorization, "Bearer user-access-token");
        return Response.json({
          id: testUserId,
          email: "traveler@example.com",
          email_confirmed_at: "2026-11-01T10:00:00Z"
        });
      }
      if (requestUrl.includes("/rest/v1/handy_profiles")) {
        assert.strictEqual(options.headers.Authorization, "Bearer user-access-token");
        return Response.json([{ is_premium: false }]);
      }
      throw new Error(`Unexpected Gumroad checkout request: ${requestUrl}`);
    };

    const checkoutResponse = await gumroadCheckoutFunction.onRequestPost({
      request: new Request("https://handy.example/api/billing/gumroad-checkout", {
        method: "POST",
        headers: {
          Authorization: "Bearer user-access-token",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ plan: "monthly" })
      }),
      env
    });
    assert.strictEqual(checkoutResponse.status, 200);
    assert.deepStrictEqual(await readJson(checkoutResponse), {
      checkoutUrl: env.GUMROAD_PRODUCT_URL
    });

    const wrongPlan = await gumroadCheckoutFunction.onRequestPost({
      request: new Request("https://handy.example/api/billing/gumroad-checkout", {
        method: "POST",
        headers: {
          Authorization: "Bearer user-access-token",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ plan: "yearly" })
      }),
      env
    });
    assert.strictEqual(wrongPlan.status, 400);
  } finally {
    globalThis.fetch = originalGumroadFetch;
  }

  let gumroadRpcRequest;
  const originalEntitlementFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (input, options = {}) => {
      const requestUrl = String(input);
      if (requestUrl.endsWith("/auth/v1/user")) {
        return Response.json({
          id: testUserId,
          email: "traveler@example.com",
          email_confirmed_at: "2026-11-01T10:00:00Z"
        });
      }
      if (requestUrl.startsWith("https://api.gumroad.com/v2/products/")) {
        const url = new URL(requestUrl);
        assert.strictEqual(
          url.pathname,
          `/v2/products/${encodeURIComponent(env.GUMROAD_PRODUCT_ID)}/subscribers`
        );
        assert.strictEqual(url.searchParams.get("access_token"), env.GUMROAD_ACCESS_TOKEN);
        assert.strictEqual(url.searchParams.get("email"), "traveler@example.com");
        return Response.json({
          success: true,
          subscribers: [
            {
              id: "subscriber-123",
              product_id: env.GUMROAD_PRODUCT_ID,
              email: "traveler@example.com",
              status: "alive",
              recurrence: "monthly",
              cancelled_at: null,
              ended_at: null,
              failed_at: null,
              free_trial_ends_at: null
            },
            {
              id: "subscriber-other-product",
              product_id: "other-product-id",
              email: "traveler@example.com",
              status: "alive",
              recurrence: "monthly"
            },
            {
              id: "subscriber-other-email",
              product_id: env.GUMROAD_PRODUCT_ID,
              email: "someone-else@example.com",
              status: "alive",
              recurrence: "monthly"
            }
          ]
        });
      }
      if (requestUrl.endsWith("/rest/v1/rpc/sync_handy_gumroad_subscription_snapshot")) {
        gumroadRpcRequest = { url: requestUrl, options };
        assert.strictEqual(
          options.headers.Authorization,
          `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
        );
        return Response.json({ is_premium: true, premium_tier: "monthly" });
      }
      throw new Error(`Unexpected Gumroad entitlement request: ${requestUrl}`);
    };

    const entitlementResponse = await gumroadEntitlementFunction.onRequestPost({
      request: new Request("https://handy.example/api/billing/gumroad-entitlement", {
        method: "POST",
        headers: { Authorization: "Bearer user-access-token" }
      }),
      env
    });
    assert.strictEqual(entitlementResponse.status, 200);
    assert.deepStrictEqual(await readJson(entitlementResponse), {
      available: true,
      isPremium: true,
      premiumTier: "monthly"
    });
    const rpcPayload = JSON.parse(gumroadRpcRequest.options.body);
    assert.strictEqual(rpcPayload.p_user_id, testUserId);
    assert.strictEqual(rpcPayload.p_email, "traveler@example.com");
    assert.deepStrictEqual(rpcPayload.p_subscriptions, [
      {
        id: "subscriber-123",
        status: "alive",
        recurrence: "monthly",
        cancelled_at: null,
        ended_at: null,
        failed_at: null,
        free_trial_ends_at: null
      }
    ]);
  } finally {
    globalThis.fetch = originalEntitlementFetch;
  }

  const revokedStatuses = new Set([
    "failed_payment",
    "fixed_subscription_period_ended",
    "cancelled"
  ]);
  const originalLifecycleFetch = globalThis.fetch;
  try {
    for (const status of [
      "alive",
      "payment_method_update_required",
      "pending_cancellation",
      "pending_failure",
      "failed_payment",
      "fixed_subscription_period_ended",
      "cancelled"
    ]) {
      let lifecycleRpcPayload;
      globalThis.fetch = async (input, options = {}) => {
        const requestUrl = String(input);
        if (requestUrl.endsWith("/auth/v1/user")) {
          return Response.json({
            id: testUserId,
            email: "traveler@example.com",
            email_confirmed_at: "2026-11-01T10:00:00Z"
          });
        }
        if (requestUrl.startsWith("https://api.gumroad.com/v2/products/")) {
          return Response.json({
            success: true,
            subscribers: [{
              id: `subscriber-${status}`,
              product_id: env.GUMROAD_PRODUCT_ID,
              email: "traveler@example.com",
              status,
              recurrence: "monthly",
              cancelled_at: status === "cancelled" ? "2026-11-15T12:00:00Z" : null,
              ended_at: status === "fixed_subscription_period_ended"
                ? "2026-11-20T12:00:00Z"
                : null,
              failed_at: status === "failed_payment"
                ? "2026-11-22T12:00:00Z"
                : null,
              free_trial_ends_at: null
            }]
          });
        }
        if (requestUrl.endsWith("/rest/v1/rpc/sync_handy_gumroad_subscription_snapshot")) {
          lifecycleRpcPayload = JSON.parse(options.body);
          return Response.json({
            is_premium: !revokedStatuses.has(status),
            premium_tier: revokedStatuses.has(status) ? "free" : "monthly"
          });
        }
        throw new Error(`Unexpected lifecycle request: ${requestUrl}`);
      };

      const lifecycleResponse = await gumroadEntitlementFunction.onRequestPost({
        request: new Request("https://handy.example/api/billing/gumroad-entitlement", {
          method: "POST",
          headers: { Authorization: "Bearer user-access-token" }
        }),
        env
      });
      assert.strictEqual(lifecycleResponse.status, 200);
      const lifecycleJson = await readJson(lifecycleResponse);
      assert.strictEqual(lifecycleJson.available, true);
      assert.strictEqual(lifecycleJson.isPremium, !revokedStatuses.has(status));
      assert.strictEqual(lifecycleJson.premiumTier, revokedStatuses.has(status) ? "free" : "monthly");
      assert.strictEqual(lifecycleRpcPayload.p_subscriptions.length, 1);
      assert.strictEqual(lifecycleRpcPayload.p_subscriptions[0].status, status);
    }
  } finally {
    globalThis.fetch = originalLifecycleFetch;
  }

  const originalMissingSubscriberFetch = globalThis.fetch;
  let missingSubscriberRpcPayload;
  try {
    globalThis.fetch = async (input, options = {}) => {
      const requestUrl = String(input);
      if (requestUrl.endsWith("/auth/v1/user")) {
        return Response.json({
          id: testUserId,
          email: "traveler@example.com",
          email_confirmed_at: "2026-11-01T10:00:00Z"
        });
      }
      if (requestUrl.startsWith("https://api.gumroad.com/v2/products/")) {
        return Response.json({ success: true, subscribers: [] });
      }
      if (requestUrl.endsWith("/rest/v1/rpc/sync_handy_gumroad_subscription_snapshot")) {
        missingSubscriberRpcPayload = JSON.parse(options.body);
        return Response.json({ is_premium: false, premium_tier: "free" });
      }
      throw new Error(`Unexpected missing-subscriber request: ${requestUrl}`);
    };

    const missingSubscriberResponse = await gumroadEntitlementFunction.onRequestPost({
      request: new Request("https://handy.example/api/billing/gumroad-entitlement", {
        method: "POST",
        headers: { Authorization: "Bearer user-access-token" }
      }),
      env
    });
    assert.strictEqual(missingSubscriberResponse.status, 200);
    assert.deepStrictEqual(await readJson(missingSubscriberResponse), {
      available: true,
      isPremium: false,
      premiumTier: "free"
    });
    assert.deepStrictEqual(missingSubscriberRpcPayload.p_subscriptions, []);
  } finally {
    globalThis.fetch = originalMissingSubscriberFetch;
  }

  const webhookPayload = {
    meta: {
      event_name: "subscription_created",
      custom_data: { user_id: testUserId }
    },
    data: {
      type: "subscriptions",
      id: "987",
      attributes: {
        store_id: 123,
        variant_id: 456,
        customer_id: 789,
        status: "active",
        test_mode: false,
        renews_at: "2027-01-01T00:00:00Z",
        ends_at: null,
        updated_at: "2026-12-01T12:00:00Z"
      }
    }
  };
  const rawBody = JSON.stringify(webhookPayload);
  const hmacKey = await crypto.webcrypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.LEMONSQUEEZY_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = Buffer.from(
    await crypto.webcrypto.subtle.sign("HMAC", hmacKey, new TextEncoder().encode(rawBody))
  ).toString("hex");

  let rpcRequest;
  const originalWebhookFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (input, options = {}) => {
      rpcRequest = { url: String(input), options };
      return Response.json(true);
    };
    const webhookRequest = () => new Request("https://handy.example/api/billing/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Event-Name": "subscription_created",
        "X-Signature": signature
      },
      body: rawBody
    });
    const firstDelivery = await webhookFunction.onRequestPost({
      request: webhookRequest(),
      env
    });
    assert.strictEqual(firstDelivery.status, 200);
    assert.match(rpcRequest.url, /\/rest\/v1\/rpc\/apply_lemonsqueezy_subscription_event$/);
    assert.strictEqual(
      rpcRequest.options.headers.Authorization,
      `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
    );
    const rpcPayload = JSON.parse(rpcRequest.options.body);
    assert.strictEqual(
      rpcPayload.p_event_id,
      crypto.createHash("sha256").update(rawBody).digest("hex")
    );
    assert.strictEqual(rpcPayload.p_user_id, testUserId);
    assert.strictEqual(rpcPayload.p_status, "active");

    const invalidSignature = await webhookFunction.onRequestPost({
      request: new Request("https://handy.example/api/billing/webhook", {
        method: "POST",
        headers: {
          "X-Event-Name": "subscription_created",
          "X-Signature": "0".repeat(64)
        },
        body: rawBody
      }),
      env
    });
    assert.strictEqual(invalidSignature.status, 401);
  } finally {
    globalThis.fetch = originalWebhookFetch;
  }

  console.log("Billing endpoint checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
