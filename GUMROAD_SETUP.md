# Enable Handy Premium with Gumroad

The Gumroad integration is fail-closed: checkout remains unavailable until its server-side configuration is complete. Keep the product unpublished until Gumroad has approved the seller profile and payout method, and the subscription flow has been tested.

## What the integration does

- Sends signed-in customers to the configured Gumroad membership product.
- Requires a verified Handy email at checkout.
- On each Account open, checks Gumroad's authenticated subscriber API for that exact email and product, then updates the profile through a restricted Supabase RPC.
- Reconciles cancellation, expiry, failed-payment, and refund status on the next account refresh. Gumroad—not checkout return parameters, custom fields, or browser data—is the source of truth.

This flow does not use Gumroad Ping or a Gumroad webhook. Do not configure a Ping URL to grant Premium. The browser never receives the Gumroad API token or Supabase service-role key.

## 1. Prepare the Gumroad product and API access

1. Create a monthly membership product and keep it unpublished while configuring billing.
2. Copy the product URL from Gumroad's Share tab. It should be an HTTPS URL in the form `https://<seller>.gumroad.com/l/<permalink>`.
3. Create a Gumroad API access token with the `view_sales` scope. Keep it private.
4. Get the product's API ID from the `id` field returned by Gumroad's `GET /v2/products` API. Do not use the product editor URL slug or the share URL permalink; those are different identifiers.
5. Confirm the price, currency, recurring interval, refund terms, seller verification, and payout account with Gumroad before publishing.

References: [Gumroad API](https://gumroad.com/api#resource-subscriptions), [membership products](https://gumroad.com/help/article/82-membership-products), [product URLs](https://gumroad.com/help/article/136-find-your-products-url), and [testing a purchase](https://gumroad.com/help/article/62-testing-a-purchase).

## 2. Apply the Supabase migrations

Apply migrations in order:

1. `migrations/003_lock_handy_premium_entitlements.sql`
2. `migrations/004_lemonsqueezy_billing.sql`
3. `migrations/005_gumroad_billing.sql`
4. `migrations/006_scope_gumroad_entitlements_to_product.sql`

If migrations 003–005 are already recorded as applied, apply only migration 006. Do not drop or recreate existing billing tables. Migration 005 adds Gumroad subscription state and a service-role-only RPC; migration 006 scopes Gumroad entitlement checks to the configured product.

## 3. Configure Cloudflare Pages

In the Cloudflare Pages project's **Settings → Variables and Secrets**, configure these values for the intended environment:

| Name | Type | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Variable | Supabase project URL |
| `SUPABASE_ANON_KEY` | Variable | Supabase publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Server-only access to the subscription RPC |
| `GUMROAD_ACCESS_TOKEN` | Secret | Server-only Gumroad API access with `view_sales` scope |
| `GUMROAD_PRODUCT_ID` | Variable | Gumroad's unique API product ID, not the URL slug |
| `GUMROAD_PRODUCT_URL` | Variable | Exact HTTPS product Share URL |

Never put either secret in browser code or committed files. After adding or changing variables, redeploy the Pages project so the Functions receive them.

## 4. Verify before publishing

- Confirm `/api/billing/gumroad-status` reports `available: false` until every required variable is set, and `true` after valid configuration.
- Sign in with a verified Handy account and confirm checkout sends the browser to the configured Gumroad product.
- Check that the Gumroad purchase uses the same email address as the verified Handy account.
- Do not use a seller self-purchase test to verify membership; Gumroad excludes those test subscriptions from the Subscribers API. For an end-to-end check, use Gumroad's supported 100%-off membership test with a second person's Gumroad account, email, and network, and use that same verified email for Handy. Confirm the subscription appears in the Subscribers API before expecting Handy Premium to activate.
- Return to Handy and reopen Account. The server refreshes entitlement from Gumroad and updates the profile. A redirect or browser-supplied value alone never grants Premium.
- Test cancellation, expiry, and refund behavior using Gumroad's supported test facilities before enabling live checkout.

Premium status is reconciled when the customer opens Account, not by a push webhook. A cancellation or refund therefore takes effect in Handy at the next account refresh. Keep the product unpublished until these checks and payout eligibility are confirmed.
