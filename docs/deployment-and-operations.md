# Deployment and operations

## Existing workspace-source installation

Build the release package from the repository, then synchronize its contents to the same workspace source folder and redeploy the existing App:

```sh
cd src/databricks-app
npm run build
npm run smoke
cd ../..

APP_NAME="your-vdab-app"
WORKSPACE_USER="you@example.com"
PROFILE="your-databricks-profile"
WORKSPACE_SOURCE="/Workspace/Users/${WORKSPACE_USER}/.vdab/builder/${APP_NAME}"

databricks sync src/databricks-app/.build "$WORKSPACE_SOURCE" --profile "$PROFILE" --full \
  --include 'app.yaml' --include 'package*.json' --include '*.md' \
  --include 'public/**' --include 'server/**'
databricks apps deploy "$APP_NAME" --source-code-path "$WORKSPACE_SOURCE" --mode SNAPSHOT --profile "$PROFILE"
databricks apps get "$APP_NAME" --profile "$PROFILE"
```

The explicit include patterns are required because `.build/` is Git-ignored; otherwise the CLI can report a successful sync while skipping the package. Check the sync output for uploaded package files before deploying.

Use the same profile, App name, and source folder on every update. Do not make a new dated folder for each build. Databricks keeps deployment snapshots under its managed App deployment area; the workspace source folder should contain only the current package source. Never delete the `postgres` Lakebase resource, customer database, child Apps, or their data as part of a builder source update. See the [Databricks deployment guide](https://docs.databricks.com/aws/en/dev-tools/databricks-apps/deploy) for additional deployment options.

## First install

- **Marketplace consumers (target public release):** Follow [the Marketplace consumer installation guide](marketplace-consumer-install.md) (no repository clone or manual `.build/` sync).
- **Internal / pre-Marketplace setup:** Use [the internal pre-Marketplace setup guide](install.md) for machine prerequisites, Unix-style commands, PostgreSQL schema grants, App scopes, and per-user consent. The database resource must be bound and its schema permissions approved before first deployment.

For PostgreSQL 42501, follow the Lakebase schema access section in [the internal setup guide](install.md#3-first-time-builder-setup) (or [Marketplace consumer Lakebase setup](marketplace-consumer-install.md#3-bind-resources-and-grant-lakebase-schema-access)). For the Apps-list authorization error, compare effective scopes with the actual user's consent in [consent troubleshooting](install.md#5-fix-the-apps-list-authorization-error). A successful CLI list is not proof that an existing App browser session has the same authorization.

## Compute sizing, scaling, and observability

- **Compute size & horizontal scaling:** Databricks Apps defaults to `Medium` (up to 2 vCPU, 6 GB, 0.5 DBU/hr) and supports `Large` (1 DBU/hr), `XLarge` (3 DBU/hr), and horizontal scaling (`1–5` instances with best-effort sticky sessions). Because each instance opens its own Lakebase connection pool (`max: 5` in `server/src/db/lakebase-pool.ts`), factor instance count into PostgreSQL connection limits.
- **Health and telemetry status:** `GET /api/health/live` (liveness), `GET /api/health/ready` (Lakebase readiness), security headers, expensive-route rate limits, and Databricks request-ID logging/audit fields are implemented. Native OpenTelemetry export (`otel.js` to UC `otel_*` tables) remains gated on dependency approval.
- **Marketplace pre-submission QA:** Prior to Public Marketplace submission, validate end-to-end with `databricks apps run-local`, a clean-workspace install using a low-privilege non-admin caller, and a Serverless Egress Gateway (SEG)-restricted workspace verifying `system.access.outbound_network`. Use `src/databricks-app/databricks.yml` for Git-tag/target promotion and [marketplace-setup.sql](marketplace-setup.sql) for Lakebase grants.

## Health and troubleshooting

- **Deployment fails or App is unavailable:** inspect the active deployment status and App logs. Confirm `app.yaml`, Node command, package lockfile, `DATABRICKS_APP_PORT` binding, and resource configuration.
- **Lakebase is unavailable:** check the `postgres` App resource and its `Can connect and create` permission. Confirm migrations report success. Do not expose injected values or credentials in logs.
- **A workspace picker is empty or denied:** verify acting-user permission and OAuth consent for that resource/API. A denial must not retry as App identity.
- **Blocked external connection (SEG):** check workspace network policy / `system.access.outbound_network` denials against declared domains in [Marketplace consumer installation](marketplace-consumer-install.md#5-networking-and-serverless-egress-gateway-seg).
- **Generated App deploy fails:** check caller permission, target-space/resource match, child App's source-folder access, deployment status, and immutable snapshot. Verify the target before retry or rollback.
- **Rollback:** restore the previously built `.build/` package (or pinned Git tag once using DABs) and deploy again, or use the product's project deployment recovery flow for child Apps. Keep Lakebase backups as the data-recovery mechanism; a source deployment snapshot does not roll back database state.

## Data recovery and uninstall

Project export is for portability. Lakebase backup/PITR is for installation-state recovery. Preserve database snapshots and deployment records according to the data owner's retention policy. Removing the builder App does not automatically remove its bound Lakebase data, child Apps, or generated source folders; handle each resource separately after confirming backup and ownership. See [the repository README](../readme.md) for top-level navigation.
