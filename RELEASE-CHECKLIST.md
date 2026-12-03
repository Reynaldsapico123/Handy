# Handy release checklist

## GitHub Actions deployment

Add these repository secrets under GitHub **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Pushes to `main` automatically test, build, deploy to Cloudflare Pages, verify the primary alias, and upload deployment evidence.

Each deployment first creates a named preview branch and passes preview smoke, Lighthouse, interaction, visual, accessibility, and cross-browser checks. Only then is the verified bundle promoted to the production branch. If primary monitoring fails after promotion, the workflow redeploys the parent Git commit and records rollback evidence.

The quality gate runs axe-core on the homepage and all eight tool dialogs in desktop/mobile and light/dark themes, including both QR creation and scanner modes. It also checks calculator history, currency offline/refresh-error states, QR camera-permission denial, and a decoded scan result. Serious or critical findings fail the gate.

The visual regression gate captures the homepage and every tool dialog at desktop and mobile sizes in light and dark themes. Baseline images are committed under `tests/visual-baselines/`. Run `npm run audit:visual:update` after intentional UI changes, review every updated PNG, and commit the approved baselines. Visual mismatches upload actual and diff images as deployment evidence.

The privacy gate verifies that the app creates no cookies or unexpected third-party requests, exported backups exclude calculator history and QR text, and clear-data removes Handy storage without touching unrelated browser storage.

The resilience gate verifies that malformed local-storage preferences, rate-limited currency responses, oversized backups, unsupported backups, and failed restores fall back or roll back without corrupting saved settings.

The PWA UX gate verifies the manifest, app icons and shortcuts, install prompt acceptance/dismissal, standalone diagnostics mode, update deferral, and update activation controls.

The separate [production monitor](./.github/workflows/monitor-production.yml) runs daily at 08:17 UTC and after successful deployments; it can also be started manually. It checks the live app without Cloudflare credentials; run `npm run health:production` to check it locally.

The scheduled [deployment monitor](./.github/workflows/deployment-monitor.yml) discovers the live primary URL and build fingerprint independently of local release metadata. Each run creates or updates `deployment.json` as monitoring evidence, so it can run successfully after a clean checkout.

Deployment and monitoring workflows write privacy-friendly GitHub Actions summaries. Optionally add a `HANDY_ALERT_WEBHOOK_URL` Actions secret to receive minimal JSON status messages for workflow failures and successes. The app itself sends no analytics or tracking requests.

The deployment workflow runs a simulated mobile Lighthouse audit against the Cloudflare preview for the homepage, Calculator, Currency, and QR scanner. The release budget follows the Core Web Vitals "good" thresholds: LCP at or below 2.5 seconds and CLS at or below 0.10. Lighthouse's overall performance score is reported for context.

It also measures mobile tap-to-ready time for all eight lazy-loaded tools with a throttled 3G connection and 4× CPU slowdown. Each tool must become usable within 2 seconds; live currency rates are mocked so the budget measures local tool readiness rather than an external API.

Versioned JavaScript and CSS assets are cached for one year; HTML and `/sw.js` remain revalidated. The production health check verifies both policies.

## Latest release

Run `npm run deploy:cloudflare` to build, deploy to the `preview-local` Cloudflare Pages branch, and verify that preview URL. This local command never deploys to `main`; use `HANDY_DEPLOY_BRANCH` only for another non-production branch name.
Run `npm run smoke:cloudflare` to verify the recorded deployment.
Confirm the deployed smoke test reports no Content Security Policy violations.

Before deploying:

- Run the encrypted recovery drill as a browser test: enable encryption, confirm the phrase, sign out and back in, unlock with the account password, unlock with recovery, and verify ciphertext remains in the mock cloud row.
- The encrypted recovery drill also previews/restores an encrypted cloud-history snapshot and previews a legacy plaintext snapshot; encrypted history stays unavailable until sync is unlocked.
- Apply `migrations/011_encrypt_handy_state_history.sql` in Supabase to allow authenticated users to replace only their own history rows with version-1 encrypted envelopes. After deployment, unlock encrypted sync and use **Encrypt previous versions**; the browser drill verifies converted rows decrypt to the exact original backup data.
- Apply `migrations/010_handy_sync_encryption.sql` to add private password/recovery wraps for encrypted cloud sync. Existing plaintext cloud state remains readable after deployment until the account owner enables encryption and a successful sync migrates it.
- Apply `migrations/009_handy_device_sessions.sql` in Supabase to enable signed-in device activity. The table is account-private through RLS and stores only a device ID, browser label, and timestamps.
- Apply `migrations/008_enable_handy_state_realtime.sql` in Supabase when remote-change alerts are enabled. Realtime is an enhancement: if unavailable, the client polls every 30 seconds and still detects newer cloud versions.
- For the server-managed sync revision rollout, deploy the client first; it keeps the timestamp compare-and-swap fallback until the schema is ready. Then apply `migrations/007_handy_state_revision.sql` in Supabase. Afterward, reload the app to use database-generated revisions; older clients' writes will be rejected rather than overwrite newer cloud data.
- Run `npm run smoke`.
- Confirm the production build exists in `dist/`.
- Check desktop and mobile layouts at 1280px and 390px widths.
- Open, close, and trap keyboard focus in every tool modal.
- Test `/` and `Ctrl/Cmd+K`; confirm Enter opens the selected action.
- Test Calculator, Unit Converter, Bill Splitter (including tax/tip and leftover-cent rounding), Recipe Scaler, Timer, World Clock, Currency, and QR tools.
- Test QR image scanning and camera permission success/error states; confirm the deployed smoke check allows same-origin camera access.
- Run the Firefox/WebKit smoke check for core tools, QR decoding, scanner startup/fallback, and service-worker update/offline recovery; Chromium covers camera permission and offline behavior.
- Run the Chromium Pixel 7 and WebKit iPhone 13 emulated profiles in `npm run smoke:browsers`, then complete the [real-device checklist](./REAL-DEVICE-CHECKLIST.md) on available iOS and Android phones.
- Test currency online refresh, cached fallback, offline state, and timeout.
- Test backup download and restore; confirm calculator history and QR text remain unchanged.
- Test tool hiding/reordering/reset, theme, favorites, and recent tools.
- Test PWA install guidance, update notice, offline navigation, and the diagnostics panel; automated Chromium, Firefox, and WebKit checks verify successful and failed worker updates, cache cleanup, recovery, and offline tool use.
- Confirm privacy/clear-data action preserves unrelated browser storage.
- Deploy `dist/` to Cloudflare Pages.
- On the deployed URL, repeat the smoke checks once and verify asset URLs use local versioned files.

## Pending-change release scope

The current working tree contains several independent changes. Keep the candidate release focused on the shared UI/accessibility and existing-tool fixes plus their corresponding tests and reviewed visual baselines. Do not bundle unrelated standalone tools or travel-planning changes into that release; review those as separate feature changes with their own acceptance checks.

PayMongo is a separate billing release and is **not ready to ship** until all of these are complete:

- Apply `migrations/014_paymongo_billing.sql` in the intended Supabase project after reviewing it against the live schema.
- Configure the Cloudflare **Preview** environment with PayMongo test keys, test webhook secret, test plan ID, the required Supabase variables, and the existing `GUMROAD_PRODUCT_ID`. Do not copy test credentials into Production settings.
- Verify the preview reports PayMongo available and complete the test-mode checkout/webhook cases in `PAYMONGO_SETUP.md`.
- Only then decide whether PayMongo belongs in a later production release. Migration and Cloudflare configuration are external prerequisites and are not performed by the local preview deploy command.

The GitHub workflow still promotes a release to `main` automatically after its preview checks pass. The local `npm run deploy:cloudflare` path is preview-only; do not push a production release until the candidate scope, external prerequisites, and preview results have been reviewed.
