# Deployment and operations

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

## Infrastructure and environments

| Surface | Repository configuration and operational checks |
| --- | --- |
| Landing | Vercel project with `apps/landing` root. [vercel.json](../apps/landing/vercel.json) pins the install command to workspace pnpm 9.12.0 and a frozen lockfile. Check the project has access to the workspace root. Verify canonical host, robots/sitemap, social card and analytics consent on production. |
| Admin | Separate Vercel project for `apps/admin`. Build with the workspace lockfile and matching Clerk and Convex env. Portal middleware supplies nonce CSP and Next config adds noindex and other browser headers. Check domain and Clerk configuration per environment. |
| Convex | Separate dev and production deployments, with schema, functions, storage and jobs. Publish working directory via the backend package. Set environment variables on the correct deployment and use the HTTP Actions host for webhooks. |
| Native | Expo config in [app.json](../apps/mobile/app.json), with generated native projects. iOS and Android signing/build/distribution require the provider environment. App Store, Play Store, automated native release and OTA rollout settings require verification. |
| GitHub Actions | [Dependency inventory](../.github/workflows/dependency-audit.yml) runs on dependency-related pushes/PRs, daily and manually. It uploads CSV and JSON for 30 days and annotates high/critical advisories. It fails when inventory generation fails. General build/test/deploy pipelines require separate verification. |

Development and preview should use isolated Clerk, Convex and Stripe resources for integration tests. Verify the current Vercel project settings, linked Git branches, domains, provider credentials, production versions and the advertised support coverage in the dashboards. [Variable inventory](DEVELOPMENT.md#environment-variables)

Use `com.bandiitdev.mybjjacademymobile` for the Play Console app and the production Clerk Android registration. The generated Android project reads its application ID from `expo.android.package` in [app.json](../apps/mobile/app.json). A previously generated Android project needs to be refreshed before it can produce a bundle with that identifier.

From `apps/mobile`, run `pnpm dlx eas-cli@latest build --platform android --profile production`. The [EAS configuration](../apps/mobile/eas.json) builds an Android App Bundle (`.aab`) for store distribution and manages the Android version code remotely. Set `EXPO_PUBLIC_CONVEX_URL` and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in the Expo project's `production` environment before building.

Use `com.bandiitdev.mybjjacademy-mobile` as the explicit iOS App ID in Apple Developer, the Bundle ID in App Store Connect, and the iOS bundle identifier in Clerk's production native app registration. Expo reads it from `expo.ios.bundleIdentifier` in [app.json](../apps/mobile/app.json). Verify those registrations and use the `production` build profile for TestFlight.

## Native App Store review

- From the repository root, run `node packages/backend/scripts/seed-app-review.mjs --prod` to prepare password-based Clerk review accounts and an isolated synthetic academy. The script saves the logins in a private file under the Mac user’s Application Support directory.
- Set `PRIVACY_ACCOUNT_DELETION_INBOX` to the monitored privacy inbox and `PRIVACY_OPERATOR_CLERK_USER_IDS` to the real platform privacy operators. Production needs Resend credentials to deliver receipts and decisions. Verify these settings before broad distribution.
- For a self-service deletion request, open the platform scope in **Privacidade**, locate the protocol, and verify the Clerk ID and requester. Review active Stripe subscriptions and any necessary transfer of academy management. Remove the Clerk account and erase or anonymize associated data as applicable, including links to dependent profiles and records across academies. Record any required retention and the outcome in the privacy case. Completing the request sends the decision to the verified email.
- Record the selected release build on a physical iPhone for App Review. A Simulator recording can be used to rehearse the flow.

## Publishing web and backend

1. Review schema compatibility, environment scope, the expected migrations and release ordering. Publish Convex with `pnpm --filter @mybjj/backend exec convex deploy` for production. Confirm the CLI targets the intended project first.
2. Run required backfills for the target environment. Use `--prod` for a production `convex run`. Check the completion logs before releasing clients that depend on new indexes or fields.
3. Deploy the two Vercel projects with the appropriate provider configuration. Verify signed-out and signed-in routing and the public site before widening rollout. Use native release builds only with the intended environment. Publish the matching Convex functions before distributing the App Version build so its class summaries, upcoming occurrence queries, profile unit labels and session record fields are available.
4. Check one end-to-end path each for newly changed business operations. For Stripe, verify test-mode return, webhook, expiry and renewal first. For Clerk, verify invitation return and profile routing. For analytics, validate with accepted and rejected consent and the intended GTM version. [GTM setup](../apps/landing/README.md#google-analytics-and-tag-manager)

## Stripe setup and webhook

Set `STRIPE_MONTHLY_PRICE_ID` to the Starter recurring BRL monthly price. Full uses the recurring default price of the configured product. Use `STRIPE_FULL_PRODUCT_ID` when the environment has a different product. Set the secret key and signing secret on Convex and use the admin origin as `APP_URL`. The webhook URL is `https://<deployment>.convex.site/stripe/webhook`. Match Stripe account and test/live mode for prices, promotion codes and webhook credentials.

Use the API version pinned in [stripeApi.ts](../packages/backend/convex/lib/stripeApi.ts). Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `invoice.payment_failed`, `invoice.payment_action_required`, and `customer.subscription.created`, `updated`, `deleted`, `paused`, `resumed`. The subscription event suffixes share the `customer.subscription.` prefix. Configure Stripe's portal for invoice history, payment method updates and end-of-period cancellation, and keep plan/quantity changes disabled per the current setup. The server constrains Checkout's payment method selection. [Detailed Stripe setup](../packages/backend/README.md#stripe-and-deployment-setup)

## Schema migrations and operational jobs

| Operation | When and behavior |
| --- | --- |
| `academyStudents:backfillLinks {}` | Populate indexed links for existing tuition records. Schedules subsequent batches and can be rerun. Confirm `security.academy_student_links_backfilled`. |
| `studentPlans:initializeExistingPlans {}` | Persist legacy default plans without creating payments. Idempotent. |
| `studentPhotos:migrateLegacyPhotos` | Convert verifiable legacy photos to the protected association, or follow documented handling of unresolvable sources. Inspect inputs and results and verify access after migration. |
| `teams:recoverUnlinkedTeam` | Manually recover a verified unlinked legacy team after reviewing ownership and affiliation. |
| Monthly reminder job | Daily at 12:15 UTC. Enqueue and send eligible reminders. Retries are scheduled per delivery. |
| Rate-limit prune | Hourly at minute 25 UTC. Removes expired buckets. |
| Class photo expiration | Daily at 06:25 UTC. Removes expired media with recorded upload timestamps and preserves audited session metadata. The read path also checks older logs by creation time. Review legacy rows without a timestamp before assuming physical purge. |
| Privacy retention review | Reminder cleanup preview is a dry run. The other retention rules are policy records and approval history. |

Use `pnpm --filter @mybjj/backend exec convex run <function> '<json>'` for an explicit administrative operation. Review the [backend runbook](../packages/backend/README.md) and the source for required arguments and environment scope. [Jobs](../packages/backend/convex/crons.ts) · [Link backfill](../packages/backend/convex/academyStudents.ts) · [Photo migration](../packages/backend/convex/studentPhotos.ts)

## Monitoring, backup and recovery

- Use Convex logs for job activity, `security.rate_limit`, `security.stripe_payload_limit`, `security.stripe_webhook_processing_failed` and `security.class_photo_retention`. The billing API logs provider error metadata. Confirm reminder completion in delivery records and provider status.
- Use Vercel logs for `security.csp_violation`. The report endpoint takes up to 16 KiB, samples 10% of reports with supported directives and logs those directives. It avoids report bodies and full URLs.
- Inspect Clerk sign-in diagnostics and Stripe deliveries in the relevant test/live dashboards. Confirm the deployed code matches the assumed provider configuration.
- Backup schedules, restore drills, alerts, owner escalation and service objectives require verification. The repository contains no general database backup/restore automation. Define a provider-backed procedure and test data and file recovery before relying on it.

[Convex deploy reference](https://docs.convex.dev/cli/reference/deploy) · [Convex run reference](https://docs.convex.dev/cli/reference/run)
