# Xorbix Visual Databricks App Builder (VDAB)

VDAB is a Databricks App for visually designing, previewing, and deploying Python/Streamlit applications directly inside a Databricks workspace. Builder projects, collaborator ACLs, deployment snapshots, and audit history persist in a customer-owned **Lakebase Autoscaling** database.

> **Marketplace Readiness Status:** VDAB is preparing for **Public Databricks Marketplace** publication under a **`Consumers must request access` (`By request`)** commercial model. Review [Marketplace and Well-Architected readiness](docs/marketplace-readiness.md) for current gaps and the pre-submission action plan before publishing.

## Architecture and IP Boundary

- **Builder App (Closed-Source Marketplace Container):** When distributed through Databricks Marketplace, VDAB executes on serverless compute inside the consumer's workspace as a closed-source container—customer data never leaves the workspace and consumers cannot view builder source code.
- **Generated Child Apps (Customer-Owned Python/Streamlit):** VDAB generates deterministic, inspectable Python/Streamlit source for child Apps deployed into the customer's workspace under each child App's own Databricks identity and resource bindings.

## Choose Your Guide

### Databricks Marketplace Consumers (Target Public Listing)

- [Marketplace Consumer Installation & Usage Guide](docs/marketplace-consumer-install.md) — `By request` commercial access, Lakebase `postgres` binding and schema grants, OAuth scopes, Serverless Egress Gateway (SEG) domains, compute sizing, and child-App deployment.
- [Marketplace Listing Template](docs/marketplace-listing-template.md) — Draft Provider Console listing copy, `readme.md`, and reviewer walkthrough checklist.

### Marketplace Readiness & Engineering Governance

- [Marketplace & Well-Architected Readiness Assessment](docs/marketplace-readiness.md) — Public Marketplace packaging, authentication, anti-redistribution controls, 7-pillar Databricks Well-Architected Framework gap analysis, and phased remediation plan.
- [Identity & Security](docs/identity-and-security.md) — Trust boundaries, dual OAuth separation, consumer secrets, and SEG safety.

### Internal / Pre-Marketplace Development & Workspace Deployment

- [Internal Pre-Marketplace Install & Build Guide](docs/install.md) — Provider/maintainer instructions for building `src/databricks-app/.build/`, syncing to an internal sandbox workspace, verifying OAuth consent, and using the builder today. *(Do not share repo-clone/sync steps with commercial Marketplace consumers.)*
- [Local Development & Verification](docs/development.md) — Prerequisites, `npm run build`, `npm run smoke`, and `local-test` mode.
- [Deployment & Operations](docs/deployment-and-operations.md) and [Databricks App Package](docs/app-package.md).

### Full Documentation Index

- [VDAB Documentation Index](docs/README.md) — Product overview, architecture, API reference, Lakebase data model, generated applications, and repository standards ([AGENTS.md](AGENTS.md)).

## Licensing Status

Third-party package inventories and notices are tracked in [Dependency License Inventory](docs/DEPENDENCY_LICENSE_INVENTORY.md) and [Third-Party Notices](docs/THIRD_PARTY_NOTICES.md). An approved commercial product `LICENSE` file is a pending release gate prior to Public Marketplace publication (see [Marketplace readiness](docs/marketplace-readiness.md)).
