# My BJJ Academy

My BJJ Academy is a Brazilian jiu-jitsu academy management platform. This pnpm and Turbo workspace includes a public site, a web portal, a native mobile app and their shared backend.

| Workspace | Purpose |
| --- | --- |
| [apps/landing](apps/landing/README.md) | Next.js marketing site with feature and plan information, legal pages and opt-in analytics. |
| [apps/admin](apps/admin/README.md) | Next.js portal for academy staff, students and guardians, with browser subscription and privacy workflows. |
| [apps/mobile](apps/mobile/README.md) | Expo and React Native clients for iOS and Android. |
| [packages/backend](packages/backend/README.md) | Convex schema, functions, file storage, jobs and Clerk, Stripe and Resend integrations. |

## Get started

Use Node.js 22 and the pinned pnpm version. Run `pnpm install --frozen-lockfile`, then `pnpm dev:backend` to initialize a Convex development deployment. Configure app env files for that deployment and run `pnpm dev:admin`, `pnpm dev:landing` or `pnpm dev:mobile` for the client you are working on. See [DEVELOPMENT.md](docs/DEVELOPMENT.md) for prerequisites, configuration, device builds, tests and development seed.

## Documentation

- [Documentation index](docs/README.md) for product, engineering and operational references.
- [Project context](docs/PROJECT_CONTEXT.md) for a shareable product brief.
- [Deployment](docs/DEPLOYMENT.md) for providers, migrations, security controls and hosting.
- [AGENTS.md](AGENTS.md) for coding and documentation maintenance expectations.
- [AI context export](docs/AI_CONTEXT.md) for consolidated context. Regenerate it with `pnpm docs:context`.
