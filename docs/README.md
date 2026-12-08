# VDAB documentation

This is the maintained product, Marketplace readiness, and engineering guide for **Xorbix Visual Databricks App Builder (VDAB)**. Read [the repository README](../readme.md) or [the product overview](product-overview.md) first, then follow links by area.

## Databricks Marketplace readiness and consumer guides

- [Marketplace and Well-Architected readiness](marketplace-readiness.md) — Public Marketplace (`By request`) analysis, anti-redistribution controls, 7-pillar Well-Architected gaps, and phased action plan
- [Marketplace consumer installation guide](marketplace-consumer-install.md) — Target customer setup flow for Marketplace-installed workspaces (no repo clone/sync)
- [Marketplace listing template](marketplace-listing-template.md) — Draft Provider Console listing metadata, `readme.md`, and reviewer checklist
- [Marketplace Lakebase setup SQL](marketplace-setup.sql) — Companion `GRANT USAGE, CREATE ON SCHEMA public` verification SQL for consumer installs

## Product and implementation

- [Product overview and features](product-overview.md)
- [Architecture and code boundaries](architecture.md)
- [Browser application](browser-application.md)
- [Visual design system](design-system.md)
- [Node server and API](server-and-api.md)
- [HTTP API reference](api-reference.md)
- [Standalone project export schema](standalone-project-v1.schema.json)
- [Lakebase data model](data-model.md)
- [Generated Streamlit applications](generated-applications.md)
- [Identity and security](identity-and-security.md)

## Build, internal deployment, and operate

- [Internal pre-Marketplace build and setup guide](install.md) — Maintainer/sandbox build, workspace-source deployment, consent verification, and builder usage (pre-Marketplace)
- [Local development and verification](development.md)
- [Deployment and operations](deployment-and-operations.md)
- [Deployment overview](deployment.md)
- [Databricks App package](app-package.md)
- [React client development](client.md)
- [Node engineering standards](standards/node-databricks-app-architecture.md) and [frontend patterns](standards/frontend-patterns.md)
- [Dependency license inventory](DEPENDENCY_LICENSE_INVENTORY.md) and [third-party notices](THIRD_PARTY_NOTICES.md)

Each guide distinguishes currently implemented behavior from pending Marketplace/Well-Architected readiness items. The [API reference](api-reference.md) documents the `/api/v1` HTTP routes and authorization requirements.
