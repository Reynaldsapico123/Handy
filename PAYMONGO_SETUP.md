# PayMongo test checkout

Handy can offer a ₱99/month PayMongo subscription using Visa/Mastercard or Maya, plus a separate ₱99 GCash purchase that grants 30 days of Premium without auto-renewal. This integration accepts **test keys only**. It does not enable live PayMongo charges.

PayMongo's Subscriptions API currently documents Cards and Maya for recurring billing. GCash is only offered here as a one-time 30-day pass. The user's verified Handy email is used for billing; card details are sent directly from the browser to PayMongo and are not sent to Handy's server or stored by Handy.

## 1. Create a test monthly plan

In PayMongo test mode, create a PHP plan for **₱99 every 1 month** using the Subscriptions API. Save its ID (`plan_...`) for Cloudflare. See [PayMongo Subscriptions](https://docs.paymongo.com/docs/payment-acceptance-subscriptions.md).

Keep the plan and keys in test mode. This site rejects live API keys.

## 2. Apply the database migration

Apply `migrations/014_paymongo_billing.sql` in Supabase after the existing migrations. It creates private customer, subscription, one-time payment, and webhook-event tables; only the service role can access them. It also provides idempotent webhook processing and recomputes Premium across PayMongo, Gumroad, Lemon Squeezy, and manual entitlements.

Keep the existing `GUMROAD_PRODUCT_ID` variable configured so Premium reconciliation remains scoped to the Handy Gumroad product.

## 3. Configure Cloudflare Pages

Under **Settings → Variables and Secrets**, configure these values for the test environment:

| Name | Type | Purpose |
| --- | --- | --- |
| `PAYMONGO_SECRET_KEY` | Secret | PayMongo test secret key (`sk_test_...`) |
| `PAYMONGO_PUBLIC_KEY` | Variable | PayMongo test public key (`pk_test_...`) |
| `PAYMONGO_WEBHOOK_SECRET` | Secret | Signing secret for the PayMongo test webhook endpoint |
| `PAYMONGO_MONTHLY_PLAN_ID` | Variable | The ₱99/month PayMongo test plan ID |
| `GUMROAD_PRODUCT_ID` | Variable | Existing Handy Gumroad API product ID for entitlement reconciliation |
| `BILLING_SITE_URL` | Variable | HTTPS origin of the Handy site, without a path |

The existing Supabase variables are also required: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Never paste secrets into chat or commit them to the repository. Redeploy Pages after setting the variables.

## 4. Configure the test webhook

In PayMongo test mode, register this endpoint:

`https://<your-Handy-domain>/api/billing/paymongo-webhook`

Subscribe it to `payment.paid`, `payment.failed`, `subscription.created`, `subscription.updated`, and `subscription.cancelled`. Copy that endpoint's test signing secret into `PAYMONGO_WEBHOOK_SECRET`. The webhook verifies PayMongo's signature, retrieves the payment or subscription from PayMongo, rejects live-mode events, and updates Premium only from verified provider state.

## 5. Verify before enabling any live checkout

- Confirm `/api/billing/paymongo-status` reports `available: true`, and only exposes the test public key.
- Test monthly Card and Maya subscription activation and cancellation/status updates in PayMongo test mode.
- Test GCash using PayMongo's test redirect page. A successful GCash event grants 30 days; a redirect or browser response alone never grants Premium.
- Test duplicate webhook delivery, failed payments, expired one-time access, and existing Gumroad entitlements.
- For cards, use only PayMongo's documented test card numbers. For example, `4120000000000007` exercises 3-D Secure in test mode. See [PayMongo Testing](https://docs.paymongo.com/docs/payment-acceptance-testing.md).
- Keep using Gumroad if PayMongo test configuration is incomplete. Do not replace test keys with live keys or deploy a live-payment configuration until live-mode support, merchant approval, cancellation/refund handling, and end-to-end verification are explicitly completed.
