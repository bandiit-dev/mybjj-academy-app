# Working on My BJJ Academy

Last updated **2026-12-08** · implementation reviewed at `f5e3ece681baca8f69224fd48763ec2a477ed8dc`.

My BJJ Academy manages Brazilian jiu-jitsu academies, classes, attendance, graduations and student tuition. Read the [documentation index](docs/README.md) before changing a domain.

- Use pnpm 9.12, Turbo and TypeScript. The Next.js web apps are `apps/admin` and `apps/landing`. The native Expo Router app is `apps/mobile`. Put shared business rules in Convex under `packages/backend/convex`.
- Keep file-based routes thin. Use kebab-case component filenames and PascalCase component names. Keep landing components under their existing atomic hierarchy, portal views in `src/components` and native views in `src/screens`. Reuse the [design system](docs/DESIGN_SYSTEM.md) and keep product UI in Brazilian Portuguese.
- Use Convex subscriptions for server state. Keep form state close to the respective view and derive access from the resolved academy and profile. Use generated Convex types and argument validators. Extend existing schemas with compatibility for stored data and define a backfill where needed.
- Treat Convex as the permission boundary. Check the caller, academy, target record, role and subscription where applicable. Preserve row projection and photo access controls. Keep secrets in the environment that consumes them. See [architecture](docs/ARCHITECTURE.md), [business rules](docs/BUSINESS_RULES.md) and the [API reference](docs/API_REFERENCE.md).
- Run affected typechecks, lint where configured and relevant regression tests. Exercise role changes against two synthetic academies for tenant-boundary changes. Use a development deployment and test accounts for verification. See [development](docs/DEVELOPMENT.md).

## Documentation and definition of done

Whenever a task introduces, modifies or removes functionality, review and update each affected document in the same task and commit or pull request. Check the result against the implementation before calling it done.

| Change | Update |
| --- | --- |
| Features | [FEATURES.md](docs/FEATURES.md) |
| Pages and views | [APPLICATION_VIEWS.md](docs/APPLICATION_VIEWS.md) |
| Components or visuals | [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) |
| Architecture | [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Database | [DATA_MODEL.md](docs/DATA_MODEL.md) |
| API | [API_REFERENCE.md](docs/API_REFERENCE.md) |
| Business logic | [BUSINESS_RULES.md](docs/BUSINESS_RULES.md) |
| Development configuration | [DEVELOPMENT.md](docs/DEVELOPMENT.md) |
| Infrastructure | [DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Product direction | [ROADMAP.md](docs/ROADMAP.md) |
| Significant changes | [CHANGELOG.md](docs/CHANGELOG.md) |
| Overall product context | [PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) |

Write documentation in English, preserve Portuguese UI labels, use relative links and mark claims that need verification. Update provenance when reviewing a document against a new revision. Regenerate [AI_CONTEXT.md](docs/AI_CONTEXT.md) with `pnpm docs:context` when its sources change.
