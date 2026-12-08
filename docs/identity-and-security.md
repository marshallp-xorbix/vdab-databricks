# Identity and security

## Trust boundaries and dual OAuth model

- **Production caller identity (OBO / U2M):** Production caller identity comes from Databricks App proxy headers (`x-forwarded-access-token`, `x-forwarded-user`) at trusted ingress (`server/src/identity.ts`). `VDAB_AUTH_MODE=local-test` is strictly blocked in `NODE_ENV=production`, and arbitrary forwarded identity headers are ignored locally.
- **Workspace authority:** Workspace host and ID (`DATABRICKS_HOST`, `DATABRICKS_WORKSPACE_ID`) are derived strictly from trusted Databricks App runtime configuration. Browser input cannot select another host, token, or credential.
- **Project ACL isolation:** Project access is enforced by the builder's Lakebase ACL. Databricks App `CAN_USE` alone does not grant visibility into every project (`404` is returned for unrelated projects).
- **No service principal fallback on user actions:** User-triggered Databricks requests (workspace discovery, AI Builder, child-App deployment) use the acting user's forwarded token and required consent/permissions. A `401`/`403` denial must never fall back to the VDAB service principal.
- **App Service Principal (M2M):** The per-app service principal (`DATABRICKS_CLIENT_ID` / `DATABRICKS_CLIENT_SECRET`) is reserved for builder-owned operations—currently exchanging short-lived OAuth tokens for bound Lakebase Autoscaling credentials (`server/src/db/lakebase-credentials.ts`).

## IP protection and generated child Apps

- **Marketplace closed-source builder:** When published on Databricks Marketplace (`By request`), VDAB ships from a provider-controlled private Git tag and runs in the consumer's workspace as a closed-source container. Never distribute source-repo clone or `.build/` sync instructions to commercial customers.
- **Generated child Apps:** VDAB generates readable, deterministic Python/Streamlit source for child Apps in the consumer's workspace. Each child App has its own per-App service principal, resource grants, and user scopes, and never inherits VDAB builder credentials or forwarded builder tokens.

## Sensitive data and consumer-owned secrets

Never log, persist in project JSON, export, or return caller tokens, App secrets, Lakebase OAuth credentials, passwords, or generated credentials. Workspace resource references store only resource identifiers and display metadata needed to reselect/rebind a resource. Child-App secrets—and any future runtime licensing or entitlement keys—must bind via `app.yaml` `valueFrom` against consumer-owned Databricks secret scopes, never plaintext `value` entries.

## API, import, and egress safety

- Validate every request at the Node boundary, including nested component trees, workflows, module source, and imported project bundles (1 MiB JSON cap, 256 KB module source cap). Reject caller-supplied workspace hosts, credentials, and unknown authority-bearing fields. Use parameterized SQL and fixed/allowlisted identifiers.
- Declare all outbound domains precisely for consumer **Serverless Egress Gateway (SEG)** / Network Policy reviews (see [Marketplace consumer installation](marketplace-consumer-install.md#5-networking-and-serverless-egress-gateway-seg)).

## Authorization evidence and open hardening items

Databricks App scopes and resource grants are distinct. A scope permits an API operation; it does not grant access to every underlying resource. The [API reference](api-reference.md) documents each route's authorization requirements, including open live-workspace verification items and the `501` collaborator directory stub.

HTTP responses now include CSP (`script-src 'self'` via `/theme-init.js`), HSTS, frame denial, permissions policy, and expensive-route rate limits. Outbound clients surface `databricks_egress_blocked` for likely SEG failures. Remaining partner/onboarding items (public vulnerability disclosure policy, commercial licensing, OpenTelemetry package approval, and live SEG/OBO workspace verification) are tracked in [Marketplace and Well-Architected readiness](marketplace-readiness.md).
