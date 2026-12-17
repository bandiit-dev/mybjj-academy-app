# Development

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

## Prerequisites and setup

Use Node.js 22 and pnpm 9.12.0. The package manager version is pinned in the [root manifest](../package.json). Native iOS development needs macOS, Xcode, CocoaPods and a development team for real devices. Android builds need the Android SDK and device or emulator.

1. Run `pnpm install --frozen-lockfile` at the workspace root.
2. Run `pnpm dev:backend` and select or create an isolated Convex development deployment. This initializes the CLI deployment config and pushes functions/schema to development.
3. Copy each frontend's `.env.example` to its own `.env.local`. Match the development Convex URL and Clerk instance across clients. Set runtime variables on the Convex deployment. Enable Clerk's Convex integration or configure a Clerk token template named `convex` for the fallback path. The JWT issuer and audience must match the backend configuration.
4. Start the portal with `pnpm dev:admin`. Start the landing with `pnpm dev:landing`. If the portal already uses port 3000, run `pnpm --filter @mybjj/landing dev --port 3001`. Add the separate mobile configuration before running a native build.

## Environment variables

Only variable names and scopes are recorded here. Preview, development and production should each resolve to their intended provider instances.

| Scope | Variables and purpose |
| --- | --- |
| Convex CLI development | `CONVEX_DEPLOYMENT` and `CONVEX_URL` select/identify the development deployment locally. CLI invocation and Convex environment are separate settings. |
| Convex auth and invitations | `CLERK_ISSUER_URL` for JWT issuer (JWKS derived from the issuer), `CLERK_SECRET_KEY` for verified account lookup and invitations, `APP_URL` for the web portal origin. The example's `CLERK_JWKS_URL` is unused by the current auth implementation. |
| Convex Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MONTHLY_PRICE_ID`, optional `STRIPE_FULL_PRODUCT_ID`, and the same `APP_URL` for checkout return. |
| Convex reminders and privacy | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, optional `PRIVACY_OPERATOR_CLERK_USER_IDS` comma-separated allowlist. |
| Convex seeding | `SEED_SECRET` for explicit seed operations. Use a development-only value. |
| Admin | `NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, server-only `CLERK_SECRET_KEY`. Keep Clerk auth URLs at `/` as in the example. Optional server-only `CONVEX_SITE_URL` overrides the photo proxy's derived URL. `NEXT_PUBLIC_CLERK_JS_URL` can supply a Clerk script origin for CSP. `NEXT_DIST_DIR` overrides Next build output. |
| Landing | Optional `NEXT_PUBLIC_GTM_ID`. In development an unset ID disables analytics. Vercel settings distinguish production and preview. |
| Mobile | `EXPO_PUBLIC_CONVEX_URL`, `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`. These values are embedded in the bundle and must be from matching environments. |

[Backend example](../packages/backend/.env.example) · [Admin example](../apps/admin/.env.example) · [Landing example](../apps/landing/.env.example) · [Mobile example](../apps/mobile/.env.example)

## Database and synthetic data

Convex definitions live in `packages/backend/convex`. Update the schema and validators together and run `pnpm --filter @mybjj/backend codegen` after changes that affect typed APIs. Use `pnpm dev:backend` to exercise code and indexes against a development deployment.

Set `SEED_SECRET` on that deployment and run `pnpm --filter @mybjj/backend seed:dev`. The script checks that the backend and web app use the same development URL and that Clerk test keys are configured. It seeds an administrator, a guardian with dependents and a standalone student in addition to operational example data. Seed credentials are privately written to an ignored env file at `packages/backend/.env.seed.local`. The `--reset-password` argument rotates the development passwords. Keep this file and any test log output with identity data out of committed documentation. The legacy `seed:demo` passes arguments through to `seeds:seedDemoData`. Supply an object with `secret` and optional `adminClerkUserId`, `teacherClerkUserId` and `studentClerkUserId` for that development deployment. [Seed script](../packages/backend/scripts/seed-dev.mjs) · [Seed checks](../packages/backend/convex/seeds.ts)

The App Store review fixture creates isolated admin, teacher, student, guardian and disposable deletion logins. Run `node packages/backend/scripts/seed-app-review.mjs --dev` after publishing the backend locally. An optional dataset name creates a separate academy for permission tests. Credentials are kept in the Mac user’s Application Support directory.

## Commands and verification

| Task | Command or process |
| --- | --- |
| Typecheck workspace | `pnpm typecheck` |
| Workspace build and lint | `pnpm build` and `pnpm lint`. Backend build is a placeholder for Convex deploy-time bundling. The admin, mobile and backend lint scripts currently echo placeholders. |
| Landing lint and format | `pnpm --filter @mybjj/landing lint`, `pnpm --filter @mybjj/landing format:check` and `pnpm --filter @mybjj/landing format`. |
| Backend regression tests | `pnpm --filter @mybjj/backend test`. Node test runner and local TypeScript loader, including portal billing, student account/access, roster data, finance, privacy, media and teams. Tests isolate provider interactions. |
| Portal auth and headers | In one terminal `pnpm --filter @mybjj/admin exec next dev --port 3010`, then `pnpm --filter @mybjj/admin test:auth`. `AUTH_TEST_BASE_URL` overrides the target. |
| Native smoke test | Use a native build and a development account. Verify first sign-in, reopening, sign-out/in, academy/profile switches, student attendance and camera/library access on supported devices. |
| Inventory and docs | `pnpm audit:inventory` writes dependency reports in `build/dependency-audit/`. `pnpm docs:context` refreshes the [shareable AI context](AI_CONTEXT.md). |

## Native build and troubleshooting

For the App Version screens, push the matching Convex functions to the configured development deployment before testing the native bundle. These screens use class summaries, a next-class query, scoped tuition and unit fields, and session header and roster fields. For family verification, use a guardian with at least two profiles, including a dependent, and confirm the selected view opens with the correct role.

Use a native development or Release build for Clerk's native AuthView. From the repository root, `pnpm --filter @mybjj/mobile ios --device` can select a connected iPhone. For explicit native generation, run Expo Prebuild for iOS and `pod install` within its generated `ios` directory, then open the generated Xcode workspace or use the package script. Configure Xcode signing, trust and Developer Mode for a physical device. Use the development build with Metro, or set `--configuration Release --no-bundler` for an embedded bundle. For Android, use `pnpm --filter @mybjj/mobile android --device` with the Android SDK. [Mobile quickstart](../apps/mobile/README.md)

- **Sessão indisponível.** Check the Convex URL, Clerk publishable key, configured issuer and token audience for the same deployment. Check a fresh sign-in as well as an existing cached session. The root provider remounts on session or token-mode changes.
- **Não foi possível iniciar o app.** After 12 seconds waiting for startup, the app offers a reload. If the production Clerk Frontend API responds with `native_api_disabled`, enable Native API on the production instance and verify the iOS registration matches the signed app's App ID Prefix and Bundle ID. [Clerk Expo production setup](https://clerk.com/docs/guides/development/deployment/expo)
- **iOS native setup.** Verify `pod --version`, the selected Xcode toolchain and the correct signing team. Build as the signed-in Mac user. The generated Xcode app target should use `com.bandiitdev.mybjjacademy-mobile` in Debug and Release. Inspect local native edits before regenerating the project with Expo Prebuild.
- **Android build cannot find `drawable/splashscreen_logo`.** The pinned Expo splash plugin needs an Android image to generate the drawable referenced by the launch theme. The transparent image in [app.json](../apps/mobile/app.json) preserves the white native background until the React Native launch screen appears.
- **Outdated iPhone app name.** The Expo name is set in [app.json](../apps/mobile/app.json). If a previously generated iOS project still uses an older name, check `CFBundleDisplayName` in its `Info.plist` before rebuilding. Install the rebuilt app over the existing installation using the same bundle identifier.
- **Stripe unavailable or wrong return origin.** Check the Convex secrets, price and webhook pairing for test/live mode. `APP_URL` should be your admin portal origin. Refer to [deployment](DEPLOYMENT.md).
- **Payments no longer loading after backend deploy.** Confirm the academy-student link backfill completed before deploying clients that need the index.

## Working agreement

Trace the actual route, access gate and Convex handler. Verify both success and out-of-scope behavior with synthetic records, preserve old stored forms or migrate them explicitly, and update the [documentation required by AGENTS.md](../AGENTS.md) in the same change.
