# VDAB Marketplace Consumer Installation and Usage Guide

> **Status note:** This guide describes the **target consumer installation flow** for **Xorbix Visual Databricks App Builder (VDAB)** once published as a commercial **Public Databricks Marketplace** App (`By request`). While VDAB is in pre-Marketplace preparation, use [the internal workspace-source deployment guide](install.md) and review open readiness items in [Marketplace and Well-Architected readiness](marketplace-readiness.md).

VDAB installs directly into your Unity Catalog-enabled Databricks workspace as a **closed-source Databricks App** running on serverless compute in your account. Your data, Unity Catalog permissions, SQL warehouses, Lakebase databases, and serving endpoints stay inside your workspace.

---

## 1. Prerequisites

- **Databricks account:** Premium or Enterprise tier with **Unity Catalog** enabled and `USE MARKETPLACE ASSETS` privilege on the attached metastore (or `CREATE CATALOG` + `USE PROVIDER` / metastore admin).
- **Platform features enabled:** **Databricks Apps** and **Lakebase Autoscaling** available in your workspace region.
- **Roles required during setup:**
  - A workspace user/admin permitted to install Marketplace Apps, bind App resources, configure `CAN_USE` / `CAN_MANAGE` App permissions, and approve OAuth user scopes (within `allowedAppsUserApiScopes` or App Spaces policy).
  - A **Lakebase / PostgreSQL owner** able to grant `USAGE, CREATE` on schema `public` to the installed App's service principal role.
  - *(Enterprise workspaces with Serverless Egress Gateway / Network Policies)* An account admin able to allowlist required egress domains.

---

## 2. Purchase and Request Access (`By request`)

VDAB is listed on the Public Databricks Marketplace with **provider-approved access (`Consumers must request access`)**:

1. In your Databricks workspace sidebar, open **Marketplace** and filter by **Apps** to locate **Xorbix Visual Databricks App Builder (VDAB)**.
2. Click **Request access**, enter your organization details and intended use case, accept terms, and submit the request.
3. Complete the commercial purchase and licensing agreement directly with Xorbix (including eligible Databricks Universal Commit Drawdown workflows where applicable).
4. After Xorbix marks your request fulfilled, return to the listing (or **Marketplace -> My requests**) and click **Install**.

No repository cloning, source sync, or local Node build is required—or permitted—for Marketplace consumers.

---

## 3. Bind Resources and Grant Lakebase Schema Access

During the Marketplace installation wizard in **Databricks Apps**:

1. **Create or select a Lakebase Autoscaling database:** Provision a dedicated customer-owned Lakebase Autoscaling project, branch, and database for VDAB builder projects, collaborator ACLs, deployment snapshots, and audit events.
2. **Bind the `postgres` App resource:** Under **App resources**, attach the database using resource key `postgres` with permission **Can connect and create**. Never copy database credentials into environment values.
3. **Optional default SQL warehouse:** If your workspace uses a default SQL warehouse binding (`DATABRICKS_SQL_WAREHOUSE_ID`) for Unity Catalog-backed generated Apps, bind that SQL warehouse resource with `CAN_USE`.
4. **Configure compute size and permissions:**
   - Start with the default **`Medium`** compute size (up to 2 vCPU, 6 GB RAM, 0.5 DBU/hr) unless concurrency requires **`Large`** (1 DBU/hr) or **`XLarge`** (3 DBU/hr).
   - Grant **`CAN_MANAGE`** only to trusted workspace maintainers and **`CAN_USE`** to authorized App builders.

### Grant PostgreSQL schema privileges before first startup

Binding `postgres` with **Can connect and create** provisions the App's dedicated service principal role and grants database-level `CONNECT` and `CREATE`, which does not automatically grant schema-level `CREATE` on `public`. Before opening VDAB (or using the setup notebook attached to the Marketplace listing when provided):

1. Inspect the installed App's `service_principal_client_id` in **Databricks Apps -> Authorization** (or `databricks apps get <app-name>`). Do not use the OAuth integration ID or a user email.
2. Open the **Lakebase PostgreSQL SQL Editor** on the exact bound project, branch, and database and run:

```sql
SELECT current_database(), current_user;
SELECT rolname FROM pg_roles WHERE rolname = 'APP_SERVICE_PRINCIPAL_CLIENT_ID';
GRANT USAGE, CREATE ON SCHEMA public TO "APP_SERVICE_PRINCIPAL_CLIENT_ID";
SELECT
  has_schema_privilege('APP_SERVICE_PRINCIPAL_CLIENT_ID', 'public', 'USAGE') AS can_use_schema,
  has_schema_privilege('APP_SERVICE_PRINCIPAL_CLIENT_ID', 'public', 'CREATE') AS can_create_tables;
```

Confirm the role lookup returns a row and both privilege checks return `true`. VDAB automatically applies its reviewed, append-only migrations on startup; do not pre-create VDAB tables manually.

---

## 4. User Authorization Scopes and Consent

VDAB separates **App Authorization** (its dedicated service principal used only for builder Lakebase persistence) from **User Authorization (On-Behalf-Of-User / OBO)** for every workspace discovery, AI Builder, and child-App deployment action. A denied user action is never retried as the VDAB service principal.

### Feature-to-scope guide

Approve only the scopes allowed by your organization's `allowedAppsUserApiScopes` or App Space policy for the capabilities your users need:

- **Core builder & child-App deployment:** `apps`, `workspace.workspace`
- **Unity Catalog table pickers & SQL data sources:** `sql`, and supported catalog-read SDK scopes (`catalog.catalogs:read`, `catalog.schemas:read`, `catalog.tables:read` as permitted by workspace policy)
- **Lakebase child-App discovery:** `postgres`
- **AI Builder & Model Chat:** `model-serving`
- **Genie Chat:** `genie`
- **Unity Catalog Volume uploads (`FileUpload`):** `files`
- **Job triggers (`Start Databricks Job`):** Jobs API user authorization permitted by your workspace Apps/Space policy

### Verifying user consent

Each user consents once per App and effective scope set on first visit:

- If a workspace picker returns empty or `403`, confirm the scope is both **effective** on the App (`effective_user_api_scopes`) and present in the user's `user_consented_scopes`.
- If a scope was newly added, close existing VDAB browser tabs and sign in via a **fresh private/incognito browser session** to refresh the forwarded OAuth token, or verify inside the running App at:
  - `/api/v1/session`
  - `/api/v1/setup/diagnostics`
  - `/api/v1/workspace/apps?pageSize=1`
- Never share cookies, authorization headers, tokens, or unredacted HAR captures in support tickets.

---

## 5. Networking and Serverless Egress Gateway (SEG)

VDAB keeps builder metadata in your bound Lakebase instance and executes AI and analytics against your workspace endpoints—it does **not** send workspace data to external vendor SaaS servers.

If your workspace enforces a **Serverless Egress Gateway (SEG) / Network Policy**, verify the account admin allowlists the standard Databricks Apps runtime domains needed for app serving and package installation:

- `*.databricksapps.com` (or `*.databricksapps.us` / `*.databricksapps.mil` for GovCloud / DoD)
- `registry.npmjs.org` (if Databricks Apps builds/installs Node dependencies during deployment)
- `pypi.org` and `files.pythonhosted.org` (for generated Python/Streamlit child App builds)
- Cloud provider storage/STS endpoints required by your Databricks region's serverless compute build pipeline (such as `*.amazonaws.com` on AWS)

*(Note: Any external runtime license verification endpoint, if introduced in a future release, will be explicitly declared in the Marketplace listing metadata.)*

---

## 6. Monitoring, Cost, and Observability

- **Health checks:** Monitor Databricks Apps `app_status.state` and `compute_status.state` via the Databricks Apps UI/REST API, process liveness via `GET /api/health/live`, and Lakebase readiness via `GET /api/health/ready`. *(Native OpenTelemetry UC export still requires dependency approval before enablement; see [Marketplace readiness](marketplace-readiness.md).)*
- **Lakebase schema grant:** Use the companion SQL in [marketplace-setup.sql](marketplace-setup.sql) (or the listing setup notebook) to grant `USAGE, CREATE ON SCHEMA public` to the App service principal before first startup.
- **Compute costs:** Databricks Apps bills per provisioned compute hour while running (`0.5` DBU/hr for `Medium`, `1` DBU/hr for `Large`, `3` DBU/hr for `XLarge`, scaling linearly across `1–5` instances if horizontal scaling is enabled). Stop idle non-production instances or size to `Medium` when concurrency is light.
- **Telemetry costs (optional):** When Databricks Apps Telemetry to Unity Catalog (`otel_logs`, `otel_spans`, `otel_metrics`) is enabled on the App, ingestion is billed separately under Lakeflow Connect / Zerobus Ingest ("Jobs Serverless" SKU). Track both compute and telemetry spend in `system.billing.usage`.

---

## 7. Building, Deploying Child Apps, Backups, and Uninstall

### Designing and deploying child Apps

1. Select **Apps -> Create New App** in VDAB, choose **Create a new App** (or **Link an existing App** only when replacing an existing target), and enter a project name and child App name (`2–30` lowercase letters, numbers, or hyphens).
2. Compose pages in **Canvas**, configure logic in **Workflow**, optionally iterate using **AI Builder** against a chat serving endpoint you have `CAN_QUERY` on, and bind child resources under **Settings -> Resources**.
3. Click **Deploy** to save the project version, generate deterministic Python/Streamlit source under `<workspacePath>/.vdab/deployments/<projectId>/<deploymentId>`, and submit the child App deployment.
   - **Important boundary:** While the VDAB builder runs as a closed-source Marketplace container, generated child Apps are **customer-owned, inspectable Python/Streamlit source** in your workspace with their own per-App service principal, `user_api_scopes`, and resource bindings.

### Updates, backup, and uninstall

- **Builder updates:** Apply available Marketplace version updates directly from the **Databricks Apps** page. Preserve your bound `postgres` Lakebase resource; never delete the Lakebase database during routine updates.
- **Backup & portability:** Use **Lakebase backups / Point-in-Time Recovery (PITR)** for installation-state disaster recovery. Use **Export (`*.vdab.json`)** for cross-workspace project portability (exports exclude credentials and require resource re-binding on import).
- **Uninstall:** Deleting the VDAB builder App removes its dedicated service principal, but does **not** automatically delete your Lakebase database, generated child Apps, or workspace deployment folders. Back up or decommission each resource according to your organization's retention policy.
