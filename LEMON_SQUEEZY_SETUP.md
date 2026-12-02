# Legacy Lemon Squeezy billing setup

This is a legacy reference only. The Account page now uses Gumroad; follow [GUMROAD_SETUP.md](./GUMROAD_SETUP.md) instead. Do not configure new Lemon Squeezy checkout.

The Lemon Squeezy webhook scaffold is retained for migration history. Confirm the applied database migrations before changing or removing it.

## 1. Prepare the Premium offer

Create a yearly subscription product and variant in Lemon Squeezy. Decide the price, included features, renewal terms, cancellation/refund policy, and customer support process before making the offer live. Use the test-mode store first.

The Account page enables checkout only when the required server-side settings are present. A return from checkout does not grant Premium; only a verified webhook can update the account.

## 2. Apply the Supabase migrations

Apply migrations in order:

1. `migrations/003_lock_handy_premium_entitlements.sql`
2. `migrations/004_lemonsqueezy_billing.sql`

Migration 004 stores subscription lifecycle data, deduplicates webhook deliveries, and grants the database RPC only to `service_role`. Keep authenticated users read-only on `handy_profiles`.

## 3. Add Cloudflare Pages variables and secrets

In the Cloudflare dashboard, open the Handy Pages project’s **Settings → Variables and Secrets**. Configure these for both Preview and Production as appropriate:

| Name | Value type | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Variable | Supabase project URL |
| `SUPABASE_ANON_KEY` | Variable | Supabase publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Server-only access for the verified webhook |
| `LEMONSQUEEZY_API_KEY` | Secret | Server-created checkout requests |
| `LEMONSQUEEZY_WEBHOOK_SECRET` | Secret | Verify webhook signatures |
| `LEMONSQUEEZY_STORE_ID` | Variable | Numeric Lemon Squeezy store ID |
| `LEMONSQUEEZY_YEARLY_VARIANT_ID` | Variable | Numeric ID for the yearly subscription variant |
| `BILLING_SITE_URL` | Variable | The site origin, for example `https://handy-6on.pages.dev` |
| `LEMONSQUEEZY_TEST_MODE` | Variable | Set to `true` while testing; set to `false` for live billing |

If your store uses a custom checkout domain, also set `LEMONSQUEEZY_CHECKOUT_HOST` to its hostname only (for example `checkout.example.com`). Do not add a scheme or path. Never put API keys, the webhook secret, or the Supabase service-role key in browser code or committed files.

## 4. Configure Lemon Squeezy webhooks

Create a webhook pointing to:

`https://<your-deployed-site-origin>/api/billing/webhook`

Subscribe to:

- `subscription_created`
- `subscription_updated`
- `subscription_cancelled`
- `subscription_resumed`
- `subscription_expired`
- `subscription_paused`
- `subscription_unpaused`

Copy the webhook signing secret into Cloudflare as `LEMONSQUEEZY_WEBHOOK_SECRET`. The endpoint verifies the HMAC-SHA256 signature over the exact raw body before accepting a subscription update.

## 5. Test before enabling live checkout

Deploy to a Preview environment with test-mode settings and verify:

- Signed-in users can start checkout; signed-out users cannot.
- The checkout is associated with the immutable Supabase user ID.
- A payment activates Premium only after a signed webhook arrives.
- Replayed webhook deliveries do not duplicate or roll back state.
- Cancellation keeps access only through the paid-through date; expiry removes it.
- Failed payment, recovery, pause, and account mismatch behave as expected.
- A browser redirect alone never grants Premium.

The current implementation grants access for `active`, `on_trial`, and `past_due` subscriptions, and for `cancelled` subscriptions until `ends_at`. Paused, unpaid, and expired subscriptions do not grant access. Review this policy against the offer you publish.

Lemon Squeezy customer-portal links and refund-specific entitlement handling are not included yet. Keep billing in test mode until those operational choices and your end-to-end checks are complete.
