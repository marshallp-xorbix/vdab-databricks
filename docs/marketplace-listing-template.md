# Databricks Marketplace Listing Template (Provider Console)

Use this template when configuring the **Public Databricks Marketplace** draft listing in the Provider Console and preparing the listing `readme.md` attached for consumers and Databricks Partner Engineering review.

---

## 1. Provider Console Listing Fields

### Step 1: General

- **Listing name:** `Xorbix Visual Databricks App Builder (VDAB)`
- **Provider profile:** `Xorbix` *(created after Data Partner Program approval)*
- **Access model:** **`Consumers must request access`** *(immutable after draft save/publish; required for commercial purchase prior to fulfillment)*
- **Publish target:** **`Public Marketplace`** *(use a Private Exchange first during pilot/QA if validating before public launch)*

### Step 2: App & Companion Assets

- **Asset type:** **App** (Databricks Marketplace third-party application, backed by tagged private Git release)
- **Companion setup notebook (recommended):** Attach a setup notebook containing the Lakebase Autoscaling `public` schema `GRANT USAGE, CREATE` verification SQL and diagnostic checklist from [the consumer install guide](marketplace-consumer-install.md).

### Step 3: Attributes

- **Categories:** `Developer Tools`, `Business Intelligence & Analytics`, `AI & Agents` *(adjust to current Provider Console taxonomy)*
- **Update frequency:** `Monthly / As released` *(each release passes automated Databricks security scan before rollout)*

### Step 4: Details

- **Short description (<= 160 chars; target < 100 chars):**
  > Visually design, preview, and deploy governed Python/Streamlit Databricks Apps directly in your workspace.
- **Documentation URL:** `https://YOUR-PUBLIC-DOCS-HOST/docs/marketplace-consumer-install` *(public, no-login URL required at submission)*
- **Privacy policy URL:** `https://YOUR-PUBLIC-HOST/privacy` *(public, no-login URL)*
- **Terms of service URL:** `https://YOUR-PUBLIC-HOST/terms` *(public, no-login URL)*
- **License URL:** `https://YOUR-PUBLIC-HOST/license` *(must align with approved commercial product `LICENSE`)*
- **Support email:** `support@YOUR-DOMAIN` *(replace with monitored support alias)*

---

## 2. Listing `readme.md` Draft (Consumer-Facing Copy)

```markdown
# Xorbix Visual Databricks App Builder (VDAB)

Visually design, preview, and deploy governed Python/Streamlit applications directly inside your Databricks workspace—without moving data or credentials outside your account.

## What VDAB Does

- **Visual Canvas & Component Catalog:** Drag and drop 33 typed components—controls, layouts, data tables, charts, 8 interactive data stories, Dashboard Embed, Genie Chat, Model Chat, and UC Volume File Upload.
- **No-Code Workflows & Custom Python Modules:** Wire button, form, and input events to SQL queries, Lakebase writes, Databricks Jobs, modals, toasts, and custom Python modules.
- **AI Builder:** Accelerate app creation with multi-step AI proposals backed by your own Databricks Model Serving chat endpoint.
- **One-Click Child App Deployment:** Generate deterministic Python/Streamlit source and deploy governed child Databricks Apps directly into your workspace.

## Architecture & Security Highlights

- **Runs in your workspace:** Closed-source serverless Databricks App container; your customer data and model inference never leave your Databricks account.
- **Customer-owned state:** Projects, deployments, and audit history persist in your bound **Lakebase Autoscaling** database (`postgres` resource).
- **Least-privilege OAuth:** Uses the App service principal strictly for builder database state and **On-Behalf-Of-User (OBO)** tokens for every Unity Catalog, SQL, Job, Genie, Serving, and Apps action.
- **Transparent child output:** Deployed child Apps run with their own dedicated App identity and clean Python/Streamlit code inside your workspace.

## Prerequisites Before Clicking Install

1. A Unity Catalog-enabled Databricks workspace (Premium or Enterprise) with Databricks Apps and Lakebase Autoscaling enabled.
2. A dedicated Lakebase Autoscaling project, branch, and database bound under resource key `postgres` (`Can connect and create`).
3. A Lakebase/PostgreSQL owner to grant `USAGE, CREATE ON SCHEMA public` to the installed App's `service_principal_client_id`.
4. Workspace policy allowing required user scopes (`apps`, `workspace.workspace`, and feature scopes such as `sql`, `postgres`, `model-serving`, `genie`, `files`, and catalog read scopes).

## Declared Outbound Domains (Serverless Egress Gateway)

- `*.databricksapps.com` (or `.us` / `.mil` for GovCloud / DoD)
- `registry.npmjs.org` (if Node packages are fetched during deployment)
- `pypi.org`, `files.pythonhosted.org` (for generated Python/Streamlit child App builds)
- Regional cloud endpoints required by Databricks Apps runtime (e.g., `*.amazonaws.com` on AWS)

## Commercial Access & Support

This listing requires commercial purchase prior to installation. Click **Request access** to connect with Xorbix and receive fulfillment in your workspace.

- Support: `support@YOUR-DOMAIN`
- Security disclosures: `security@YOUR-DOMAIN` *(or link to your public security policy URL)*
```

---

## 3. Pre-Submission Reviewer Checklist (Partner Eng + Security Review)

- [ ] Commercial product `LICENSE` approved and linked in listing metadata.
- [ ] Release pinned to an immutable private Git tag/commit (no moving branch).
- [ ] `databricks apps run-local` validated end-to-end.
- [ ] Clean-workspace install tested with a **low-privilege non-admin user** for OBO behavior.
- [ ] SEG-restricted workspace tested cleanly with `system.access.outbound_network` audit check.
- [ ] Minimum 3–5 high-resolution screenshots of Canvas, Workflow, AI Builder, and a deployed child Streamlit App attached to the listing.
- [ ] **Guest reviewer credentials** prepared (if any external API or runtime license key is enabled at submission time) so Databricks reviewers can run the entire user journey.
- [ ] ~30-minute **Partner Well-Architected + Business Value** live demo script prepared covering use case, customer demand, declared resources/scopes/egress, and security scan results.
