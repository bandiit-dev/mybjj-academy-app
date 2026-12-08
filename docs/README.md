# My BJJ Academy documentation

Last updated **2026-12-08** · implementation reviewed at `f5e3ece681baca8f69224fd48763ec2a477ed8dc`.

Start with [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the product or [DEVELOPMENT.md](DEVELOPMENT.md) to run the code. [AGENTS.md](../AGENTS.md) defines the repository conventions and the documentation update policy.

| Document | Consult or update when |
| --- | --- |
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) | Briefing a person or external assistant on the product, users or business model. This file can travel on its own. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Tracing system boundaries, runtime dependencies, auth or data flow. |
| [FEATURES.md](FEATURES.md) | Checking what ships, where it is available and where coverage is partial. |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Building or redesigning UI and reusing tokens or components. |
| [APPLICATION_VIEWS.md](APPLICATION_VIEWS.md) | Planning, redesigning or testing navigation, screens and dialogs. |
| [DATA_MODEL.md](DATA_MODEL.md) | Changing entities, indexes, lifecycle or tenant relationships. |
| [API_REFERENCE.md](API_REFERENCE.md) | Integrating a client or changing an HTTP or Convex contract. |
| [BUSINESS_RULES.md](BUSINESS_RULES.md) | Changing eligibility, validation, authorizations or money and date logic. |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Setting up the workspace, running tests or debugging locally. |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Configuring or releasing an environment and operating migrations and jobs. |
| [ROADMAP.md](ROADMAP.md) | Recording product direction or evaluating improvements. |
| [CHANGELOG.md](CHANGELOG.md) | Recording significant repository changes. |
| [AI_CONTEXT.md](AI_CONTEXT.md) | Sharing consolidated context with an assistant. Generated from selected sections of the source documents. |

Implementation claims describe the analyzed checkout. Verify production settings, data and rollout status in the provider dashboards before relying on them. Recommendations are identified in the roadmap.

From the repository root, run `pnpm docs:context` to regenerate the export. It includes the current HEAD and the generation date in São Paulo. Run the same command with an ISO date argument, for example `pnpm docs:context 2026-12-08`, to reproduce an export for unchanged source files and HEAD. Edit the source documents and regenerate. Keep private identifiers, credentials and real customer data out of both.
