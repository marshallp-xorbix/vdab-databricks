# Databricks Marketplace and Well-Architected Readiness

**Assessment date:** 2026-12-03  
**Target distribution:** Public Databricks Marketplace listing with **`Consumers must request access` (`By request`)** commercial gating  
**Scope:** Current codebase and documentation review only; no application source or manifest changes have been made as part of this assessment.

This document summarizes how Databricks handles third-party applications on Databricks Marketplace, maps VDAB's current implementation against those rules and the seven pillars of the **Databricks Well-Architected Framework**, and sets out a phased course of action for production readiness.

---

## 1. How Databricks Marketplace Handles Apps (and IP Protection)

### Runtime and distribution model

- **In-workspace execution:** Third-party Marketplace Apps deploy onto serverless compute inside the **consumer's** Databricks workspace (`MEDIUM`, `LARGE`, or `XLARGE` compute, or horizontally scaled `1–5` instances). Customer data stays in the consumer's workspace, and the consumer pays DBU compute.
- **Consumer install flow:** When a consumer installs a Marketplace App, Databricks redirects to Databricks Apps so a workspace administrator can bind required resources (for example, Lakebase, SQL warehouses, or secrets), review and authorize `user_api_scopes`, and allowlist any declared outbound domains against Serverless Egress Gateway (SEG) policies.
- **Provider validation (three tracks):** Every public Marketplace App clears three per-app review tracks before publication and on ongoing updates:
  1. **Business quality:** Production-complete app solving a real customer problem, runs locally via `databricks apps run-local`, and passes a live ~30-minute **Partner Well-Architected + Business Value** walkthrough (with guest credentials supplied to reviewers if any external API or license key is needed).
  2. **Security:** Automated Databricks security scan covering static code analysis (SAST), software composition analysis (CVEs in npm/Python lockfiles), secret scanning, custom Databricks rules (OBO abuse, over-permissive Unity Catalog grants), LLM-assisted manifest audits, and domain/IP reputation checks on every version update.
  3. **Legal and partnership compliance:** Enrollment in the **Databricks Data Partner Program** (Data Provider / ISV track), signed **Data Partner Agreement**, and the **Apps-specific amendment** (vulnerability remediation SLAs, incident notifications, code/IP ownership, and data-handling obligations).

### Commercial gating and preventing image or source redistribution

- **Use `Consumers must request access` (`By request`):** This listing setting is immutable after draft/publish. With `By request`, customers discover the public listing and submit an access request, complete purchase and licensing agreements off-platform (or through eligible Universal Commit Drawdown), and only gain install access after provider fulfillment in the Provider Console. *(Note: Databricks announced in-platform native App monetization as an upcoming capability building on its monetization pilot; off-platform commercial agreements remain standard in the interim.)*
- **Closed-source container delivery:** Apps distributed through Databricks Marketplace execute in the consumer workspace as **closed-source containers**. Consumers run the app and grant permissions without access to provider source files or container filesystems.
- **Readable Git submission (no obfuscation):** Databricks requires Marketplace providers to submit **readable, un-obfuscated source code** from a provider-controlled **private Git repository** pinned to a specific release tag or commit (not opaque binaries or obfuscated bundles) so Databricks' security scan can audit the code before building and serving the closed-source container to consumers.
- **Close the current source-distribution leak in docs:** Previously, [the setup guide](install.md) described VDAB as a Marketplace App while telling installers to clone the repository, run `npm run build`, and `databricks sync` `src/databricks-app/.build/` into a workspace folder. Workspace-folder deployment places application files directly inside the customer workspace. Consumer-facing documentation is now separated into [the Marketplace consumer install guide](marketplace-consumer-install.md), while [the internal setup guide](install.md) is restricted to pre-Marketplace internal/sandbox workflows.
- **Builder IP vs. customer-owned generated child Apps:** While the VDAB builder container stays closed-source IP, VDAB intentionally generates and uploads readable Python/Streamlit source (`src/databricks-app/server/src/generation/`) into the consumer's workspace so generated child Apps remain transparent, auditable, and customer-owned.
- **Optional runtime entitlement / seat enforcement:** If commercial licensing requires runtime validation beyond Marketplace install gating:
  - **Pattern A (Offline / Secret-Scope License Key):** Declare a consumer-owned Databricks secret (`valueFrom`) in `app.yaml` holding a signed license payload issued per `DATABRICKS_WORKSPACE_ID` (already required and validated in `src/databricks-app/server/src/main.ts`), verified locally without external network egress.
  - **Pattern B (Provider Entitlement API):** Call a provider licensing service using a consumer-bound secret key (`valueFrom`), with that exact licensing hostname declared in Marketplace egress metadata so consumer admins can allowlist it in SEG.

---

## 2. Authentication, Scopes, and Install Boundaries

Databricks Apps enforces two complementary OAuth 2.0 identities, both already separated in VDAB's server architecture:

- **App Service Principal (M2M OAuth):** Databricks provisions a unique per-app service principal (`DATABRICKS_CLIENT_ID` and `DATABRICKS_CLIENT_SECRET`). VDAB uses this identity strictly for builder-owned Lakebase access in `src/databricks-app/server/src/db/lakebase-credentials.ts` (exchanging client credentials at `/oidc/v1/token` for short-lived Lakebase tokens via `/api/2.0/postgres/credentials`).
- **On-Behalf-Of-User (OBO / U2M OAuth):** Databricks forwards `x-forwarded-access-token` and `x-forwarded-user` after ingress authentication. `src/databricks-app/server/src/identity.ts` enforces these headers when `VDAB_AUTH_MODE=databricks`, blocks `local-test` mode in `NODE_ENV=production`, pins `DATABRICKS_HOST` via `workspace-host.ts`, and never retries a denied user action as the App service principal.
- **Child Apps:** Generated child Streamlit Apps receive their own Databricks App identity and resource bindings (`src/databricks-app/server/src/generated-app-manifest.ts`) and never inherit VDAB tokens, Lakebase credentials, or builder secrets.

### Auth and install gaps identified

- **No `databricks.yml` (DABs) or declarative scope/resource manifest:** `src/databricks-app/app.yaml` defines only `command` and `env` (`NODE_ENV`, `VDAB_AUTH_MODE`, `LAKEBASE_ENDPOINT` via `valueFrom: postgres`, and optional `DATABRICKS_SQL_WAREHOUSE_ID` via `scripts/builder-app-manifest.ts`). There is no Declarative Automation Bundle (`databricks.yml`) specifying `git_source`, `user_api_scopes`, or `compute_size`.
- **Broad user scope footprint:** Full builder features touch `apps`, `workspace.workspace`, `sql`, `postgres`, `model-serving`, `genie`, `files`, and catalog read scopes (`catalog.catalogs:read`, `catalog.schemas:read`, `catalog.tables:read`). Marketplace security reviews and consumer install conversion penalize wide scopes; core vs. optional feature scopes and App Spaces policy compatibility must be clearly documented and minimized where possible.
- **Lakebase `public` schema grant friction:** Binding a Lakebase database with `Can connect and create` creates the role and grants database `CONNECT` and `CREATE`, which does not automatically grant `USAGE, CREATE` on schema `public`. Today a DBA must run manual SQL before first startup (`docs/install.md`). A Marketplace listing should either supply an attachable setup notebook or manage a dedicated application schema/role setup cleanly.
- **Collaborator grant stub:** `PUT /api/v1/projects/{projectId}/collaborators` returns `501 collaborator_identity_directory_unavailable` in `databricks` mode (`docs/api-reference.md`) because Databricks Apps does not yet expose a documented caller-authorized directory selection scope for VDAB to validate user IDs.

---

## 3. Databricks Well-Architected Framework (7-Pillar) Gap Analysis

### Pillar 1: Operational Excellence

- **Already in place:** Self-contained `.build/` packaging (`scripts/package-app.ts`), pinned runtime `package-lock.json` (`pg@8.23.1`), automated smoke tests (`scripts/smoke-*.ts`), unauthenticated `/api/health/live` liveness route, JSON stdout lifecycle/request logs, and `vdab_audit_events` PostgreSQL table.
- **Gaps:**
  - **No OpenTelemetry (`otel.js`) or Unity Catalog telemetry export:** Marketplace Partner guidance expects `otel.js` auto-instrumentation plus custom spans/metrics (activation funnel, feature invocations, errors) exported via OTLP gRPC to the consumer's `otel_logs`, `otel_spans`, and `otel_metrics` tables with `OTEL_TRACES_SAMPLER=always_on` for Marketplace shareback analytics. Note: adding `@opentelemetry/*` packages requires the dependency evaluation and user approval workflow in [AGENTS.md](../AGENTS.md).
  - **No Git-based deployment / `databricks.yml` (DABs) / CI gates:** Current deployment uses manual workspace sync (`databricks sync .build/`). Marketplace requires Git-tag/commit-pinned deployment, two-person review, and automated CI SAST/lint/CVE checks.
  - **No readiness probe:** `GET /api/health/live` checks process responsiveness only (`src/databricks-app/server/src/http-app.ts`); there is no `/api/health/ready` verifying Lakebase connectivity and migration completion.
  - **Unused upstream request correlation:** `vdab_audit_events.databricks_request_id` exists in `001_initial_schema.sql` but is not populated by repositories, and outbound workspace clients do not log call durations or Databricks request IDs.
  - **Missing Marketplace artifacts:** Root `SECURITY.md` (vulnerability disclosure/SLAs) and the published Marketplace listing `readme.md` are still open ahead of Marketplace submission (a draft listing template is provided in [the Marketplace listing template](marketplace-listing-template.md)).

### Pillar 2: Security, Privacy, and Compliance

- **Already in place:** Trusted ingress headers only in `databricks` mode, strict `local-test` production lock-out, host pinning with `redirect: "error"`, 1 MiB body limit, parameterized SQL across all repositories, project ACLs (`404` on unrelated projects), generated-source secret scanning (`deployment-source-validation.ts`), `valueFrom` resource bindings, and generated `DEPENDENCY_LICENSE_INVENTORY.md` / `THIRD_PARTY_NOTICES.md`.
- **Gaps:**
  - **Incomplete HTTP security headers:** `http-app.ts` sets `x-request-id`, `x-content-type-options: nosniff`, and `referrer-policy: same-origin`, but omits `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options` (or CSP `frame-ancestors`), and `Permissions-Policy`. Note that `src/client/src/root.tsx` contains an inline `<script dangerouslySetInnerHTML>` for pre-paint theme resolution that must be hashed, nonced, or externalized before enabling strict `script-src` CSP.
  - **No inbound rate limiting:** Expensive endpoints (`/api/v1/projects/:id/ai-builder`, `/preview`, `/deployments`) lack per-user or per-instance rate/concurrency throttling.
  - **No Serverless Egress Gateway (SEG) manifest or blocked-egress UX:** Marketplace listings must declare every required outbound domain upfront (for example `*.databricksapps.com`, `registry.npmjs.org` if installing during deploy, and `pypi.org` / `files.pythonhosted.org` for child Streamlit deployments) and surface actionable admin guidance if SEG denies a connection.
  - **No approved product license:** `docs/DEPENDENCY_LICENSE_INVENTORY.md` explicitly records that the repository has no approved commercial/product `LICENSE` file yet (a pre-publication release gate).
  - **Node runtime `--experimental-strip-types` verification:** `runtime/package.json` runs TypeScript directly under Node `>=22.16` (`node --experimental-strip-types server/src/main.ts`). Verify Marketplace security scanning and Databricks Apps runtime behavior cleanly support this startup pattern vs. emitting compiled `.js` in `.build/`.

### Pillar 3: Reliability

- **Already in place:** Single-flight Lakebase OAuth token refresh with 5-minute skew (`lakebase-credentials.ts`), advisory-locked checksummed append-only migrations with startup transient retries (`migrations.ts`), optimistic version checks (`version`), immutable deployment snapshots, deployment recovery markers (`VDAB:<projectId>:<uuid>`), `SIGTERM` graceful shutdown (`SHUTDOWN_TIMEOUT_MS = 10_000` within Databricks' 15s `SIGKILL` budget), and fail-fast `429` handling on deployment writes.
- **Gaps:**
  - **Builder Lakebase pool hardening:** `createLakebasePool` (`src/databricks-app/server/src/db/lakebase-pool.ts`) lacks `pool.on("error", ...)` (risking unhandled EventEmitter errors on idle clients) and lacks `query_timeout` / `statement_timeout` (already present on workspace Lakebase discovery pools).
  - **No runtime DB retries:** Only startup migrations retry transient SQLSTATE/network errors (`08*`, `57P01`, `57P03`, `53300`). Runtime repository reads/writes do not retry brief Lakebase scale-to-zero wakeups.
  - **No transient retry/backoff on outbound idempotent `GET` calls:** `workspace-resource-api.ts`, `workspace-apps-client.ts`, `workspace-lakebase-api-client.ts`, `workspace-setup-diagnostics-client.ts`, and `lakebase-credentials.ts` fail immediately on `502`/`503`/`504` or `429` instead of backing off or honoring `Retry-After` on safe `GET` discovery requests (`workspace-resource-api.ts` also collapses `429` into generic `502 databricks_request_failed`).
  - **HTTP server timeouts & unhandled error hooks:** `http-app.ts` does not explicitly tune `server.requestTimeout`, `server.headersTimeout`, or `server.keepAliveTimeout`; `main.ts` lacks `process.on("unhandledRejection")` / `uncaughtException` handlers; request-abort `AbortSignal` is wired only on AI Builder SSE (`ai-builder-http-route.ts`), not project/workspace routes.
  - **Horizontal scaling pool multiplier:** Enabling 2–5 Databricks App instances multiplies `max: 5` pool connections per instance and requires verifying Lakebase connection limits.

### Pillar 4: Performance Efficiency

- **Already in place:** Analytical queries and AI inference offload to consumer SQL Warehouses and Model Serving endpoints rather than running inside App compute; static client assets under `/assets/*` serve with `immutable` long-lived cache headers; bounded stream readers cap memory per upstream response.
- **Gaps:**
  - **No `compute_size` benchmark or sizing guidance:** Default App compute is `MEDIUM` (2 vCPU / 6 GB / 0.5 DBU/hr); VDAB lacks load testing comparing `MEDIUM` vs. `LARGE`/`XLARGE` under concurrent preview/AI streaming/deployment workloads.
  - **Cold-start budget:** `main.ts` runs synchronous Lakebase migrations before binding the HTTP port. If Lakebase is scaled to zero, startup migration retries (`1s + 2s + 4s`) can push cold start past the Partner WAF `<10s` first-request target.

### Pillar 5: Cost Optimization

- **Already in place:** Scales down to zero external vendor infrastructure by running in the consumer's serverless compute, and avoids bundling unnecessary runtime npm dependencies (`pg` only).
- **Gaps:**
  - **No consumer cost and telemetry billing documentation:** Consumer admins need clear guidance on App compute DBU pricing (`0.5` / `1` / `3` DBU/hr per instance), avoiding over-provisioned `LARGE`/`XLARGE` or multi-instance settings unless concurrency warrants them, and understanding that Unity Catalog App telemetry (`otel_*`) incurs separate **Lakeflow Connect / Zerobus Ingest** ("Jobs Serverless" SKU) charges billed to `system.billing.usage`.

### Pillar 6: Data and AI Governance

- **Already in place:** OBO identity enforces Unity Catalog RBAC, row-level filters, and column masks; AI Builder endpoints require caller `CAN_QUERY` and validate endpoint task metadata (`422 ai_endpoint_chat_required`); exports strip workspace hosts, resource IDs, and credentials.
- **Gaps:**
  - **Telemetry PII/token hygiene policy:** Before enabling OpenTelemetry shareback (`otel_*` tables), telemetry attributes must be strictly constrained to opaque `install.id`, `app.version`, step names, durations, and error codes—never tokens, SQL values, prompt payloads, user emails, or workspace data.
  - **Unverified workspace scope matrix:** Several capabilities documented in [the API reference](api-reference.md) still require live-workspace validation: direct Unity Catalog REST vs. SDK `catalog.*:read` scopes, Volumes API scopes, Jobs listing under App Spaces, DashboardEmbed iframe behavior, and child-App Lakebase Provisioned execution.

### Pillar 7: Interoperability and Usability

- **Already in place:** Consistent same-origin `/api/v1` + RFC 9457 Problem Details contract, portable `standalone-project-v1.schema.json` export/import, React 19 + shadcn/ui WCAG 2.2 AA focus, and deterministic `local-test` dev mode.
- **Gaps:**
  - **Consumer vs. provider documentation conflation:** Fixed structurally by separating [the Marketplace consumer install guide](marketplace-consumer-install.md) from [the internal setup guide](install.md).
  - **Missing Marketplace QA test flows:** Documentation and QA lack validated runbooks for `databricks apps run-local`, clean-workspace installation by a low-privilege non-admin user, and SEG-restricted workspace verification (`system.access.outbound_network` denial inspection).
  - **Legacy Lakebase Provisioned references:** Databricks deprecated creating new Lakebase Provisioned databases after March 12, 2026 (supporting existing instances only); docs must prioritize Lakebase Autoscaling while marking Provisioned as legacy/existing-only.

---

## 4. Recommended Course of Action

### Phase A: Documentation & Governance Prep (This Docs Pass)

1. Publish this assessment (`marketplace-readiness.md`), [the Marketplace consumer install guide](marketplace-consumer-install.md), and [the Marketplace listing template](marketplace-listing-template.md).
2. Expand [the repository root README](../readme.md) and [the docs index](README.md) with clear separation between Consumer Marketplace setup, Internal/Provider workspace deployment, and Readiness gaps.
3. Align existing architecture, security, API, data-model, and operations docs with verified current runtime state.

### Phase B: Pre-Submission Code & Manifest Blockers (Before Partner Onboarding)

1. **Legal & licensing gate:** Adopt an approved commercial product `LICENSE`, finalize support/security contact addresses and SLA numbers, and publish a public vulnerability disclosure policy (or `SECURITY.md` if needed for the listing repo) aligned with the Partner Apps amendment.
2. **DABs & Git-based deployment:** Add `databricks.yml` defining `dev`/`staging`/`prod` targets, `git_source` (pinned tag/commit), `compute_size`, minimal `user_api_scopes`, and CI static analysis + CVE checks (`npm audit` / lockfile verification); verify `--experimental-strip-types` vs. compiled JS under Databricks Marketplace security scan.
3. **OpenTelemetry (`otel.js`):** After completing the `AGENTS.md` dependency review and approval for `@opentelemetry/*` packages, add `otel.js`, `OTEL_TRACES_SAMPLER=always_on`, and custom spans/counters (setup funnel, feature invocations, errors) with opaque non-PII `install.id`.
4. **Readiness probe & SEG error surfacing:** Add `GET /api/health/ready` probing Lakebase connectivity/migrations, finalize exact SEG egress domain lists (confirming whether runtime `registry.npmjs.org` is avoided when `node_modules` or build artifacts are handled), and map blocked-egress failures to actionable admin messages.
5. **Pre-install Lakebase automation & scope verification:** Author a Marketplace setup notebook (or automated non-`public` schema grant strategy) for `GRANT USAGE, CREATE`, and execute a live-workspace verification sweep clearing the unverified UC/Volumes/Jobs/App Spaces items in [the API reference](api-reference.md).
6. **Optional licensing enforcement:** Decide whether `By request` commercial gating + closed-source container protection is sufficient at launch or whether to add consumer-secret-scope (`valueFrom`) / provider-API license-key validation pinned to `DATABRICKS_WORKSPACE_ID`.

### Phase C: Well-Architected Production Hardening

1. **Security headers & throttling:** Refactor the inline theme script in `src/client/src/root.tsx` (externalize or hash/nonce), add `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options` / `frame-ancestors`, and `Permissions-Policy` in `http-app.ts`, and enforce per-user rate limiting on AI Builder, preview, and deploy routes.
2. **Database & outbound resilience:** Add `pool.on("error")`, `query_timeout`, `statement_timeout`, and transient scale-to-zero retries to `createLakebasePool`; add bounded exponential backoff + `Retry-After` on idempotent `GET` workspace discovery calls; configure Node HTTP `requestTimeout`/`headersTimeout`/`keepAliveTimeout`, `unhandledRejection` handling, and request `AbortSignal` propagation across routes.
3. **Audit & cost instrumentation:** Populate `vdab_audit_events.databricks_request_id` on Databricks mutations, benchmark `MEDIUM` vs. `LARGE` cold starts and concurrent loads, and document `system.billing.usage` / `Zerobus Ingest` telemetry cost baselines.

### Phase D: Marketplace Onboarding & Submission

1. Apply to the **Databricks Data Partner Program** (Data Provider / ISV) and execute the Data Partner Agreement + Apps-specific amendment.
2. Validate end-to-end with `databricks apps run-local`, a fresh clean workspace using a non-admin user, and a SEG-restricted workspace checking `system.access.outbound_network`.
3. Create the draft Public Marketplace listing (`By request`) in Provider Console with listing `readme.md`, screenshots, setup notebook, guest reviewer credentials, and declared egress domains; clear the automated security scan and ~30-minute Partner Well-Architected + Business Value demo before publishing.
