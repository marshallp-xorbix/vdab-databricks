# Architecture

## Runtime

```text
React browser app
        │ same-origin /api/v1
        ▼
Node HTTP boundary → application services → repositories → Lakebase PostgreSQL
                         ├→ Databricks workspace adapters
                         ├→ configured AI endpoints
                         └→ Streamlit source generator and child-App deployment
```

The builder is a Node.js Databricks App. Its React client is built into static files served by the Node process. Generated child apps are Python/Streamlit applications and have their own App identity, permissions, resources, and lifecycle.

## Responsibilities

- `server/src/http-app.ts`, route modules, and request validators own HTTP parsing, trusted identity context, boundary validation, and response mapping.
- Services orchestrate project, workspace, AI, preview, and deployment behavior. They do not construct SQL or depend on request objects.
- Repositories own parameterized PostgreSQL operations and transactions.
- Workspace adapters call Databricks APIs with the installed workspace host and the acting user's forwarded authorization for user-triggered actions.
- `component-registry/` defines available component types and binding schemas.
- `generation/` renders deterministic preview and deployable Python/Streamlit output.
- The React client owns presentation and client/UI state. TanStack Query owns fetched server state.

Keep each dependency moving toward the persistence or integration boundary. A handler must not access SQL; a service must not access a database driver; a generated app must not inherit the builder's credentials.

## Persistence, composition, and runtime configuration

`server/src/main.ts` is the composition root. Production startup uses Databricks App runtime identity/configuration and the customer-owned **Lakebase Autoscaling** `postgres` App resource (Databricks deprecated creating new Lakebase Provisioned databases after March 12, 2026; Provisioned discovery routes remain solely for linking existing legacy databases). The process binds to `0.0.0.0` on `DATABRICKS_APP_PORT` when present and implements `SIGTERM`/`SIGINT` shutdown (`10s` drain timeout within Databricks' `15s` `SIGKILL` budget). Local development uses the explicit `VDAB_AUTH_MODE=local-test` adapter and fails closed in `NODE_ENV=production`.

Process liveness is exposed at `GET /api/health/live`, and Lakebase readiness at `GET /api/health/ready`. The HTTP boundary sets CSP/HSTS/frame/permissions headers, Node socket timeouts, and per-user rate limits on expensive preview/AI/deploy routes. Lakebase pools register idle-client error handlers and query/statement timeouts; idempotent workspace `GET` calls retry transient `429`/`5xx` responses with `Retry-After` support. OpenTelemetry Unity Catalog export (`otel.js`) still requires dependency approval before Marketplace shareback instrumentation.

## Package and Marketplace distribution boundary

- **Current internal/pre-Marketplace package:** `npm run build` assembles `.build/`, containing the runtime manifest and lockfile, `app.yaml`, server source, generated license/notice markdown, and compiled browser assets while excluding repository tests, local settings, and secrets.
- **Target Marketplace distribution:** Production Marketplace publication will deploy readable, un-obfuscated source from a tagged private Git repository via Declarative Automation Bundles (`databricks.yml`) so Databricks can execute its automated security scan and serve VDAB to consumers as a closed-source container.
- **Child Apps:** Generated child-App source is produced deterministically from project state at deployment time into the consumer's workspace and is separate from the builder package.
