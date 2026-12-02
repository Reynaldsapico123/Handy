# Legacy Handy Lemon Squeezy webhook

This webhook is retained for migration history and is not used by the current Gumroad checkout. Follow [GUMROAD_SETUP.md](./GUMROAD_SETUP.md) for the active billing flow.

The Cloudflare Pages Function at `functions/api/billing/webhook.js` accepts signed subscription lifecycle events. It reads the unmodified request bytes, verifies `X-Signature` with HMAC-SHA256, checks the event name, store, variant, mode, and Supabase user ID, then calls the restricted Supabase RPC.

The payload is not trusted until signature verification succeeds. The browser never receives the service-role key and never writes Premium entitlement fields.

## Idempotency and event ordering

The function hashes the exact signed request body to produce an idempotency key. Migration 004 records that key transactionally with the subscription update. Replayed deliveries are ignored. Subscription `updated_at` timestamps prevent stale events from replacing newer state.

Lemon Squeezy webhook failures return a non-2xx response so the provider can retry. Invalid signatures are rejected. Valid but unrelated event types receive `204` and do not change entitlements.

## Subscription access policy

Premium is enabled for `active`, `on_trial`, and `past_due` subscriptions, or for a cancelled subscription while its `ends_at` date is still in the future. `paused`, `unpaid`, and `expired` states do not grant access. The profile remains Premium if another subscription for that same account is still entitled.

Refund handling and customer self-service portal links are not wired yet. Do not treat this scaffold as production-ready until test-mode checkout, webhook retries, lifecycle transitions, and account matching have been verified.

See [LEMON_SQUEEZY_SETUP.md](./LEMON_SQUEEZY_SETUP.md) for deployment configuration.
