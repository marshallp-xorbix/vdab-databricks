# VDAB Databricks App

VDAB is a Databricks App for designing, previewing, and deploying Python/Streamlit applications in the workspace where VDAB is installed. The builder uses a Node.js backend, a React UI, and customer-owned Lakebase Autoscaling for durable project state.

## Build and run locally

Requirements: Node.js 22.16 or later and npm. Use a POSIX shell; on Windows, use Git Bash or WSL.

```sh
cd src/databricks-app
npm run install:all
npm run build
npm run smoke
VDAB_AUTH_MODE=local-test VDAB_LOCAL_USER_ID=local-editor NODE_ENV=development npm run start:packaged
```

Open `http://localhost:8000/`. Local test identity is development-only and never calls Databricks. `npm run build` typechecks and tests the server, builds the client, and creates the internal deployment package at `.build/`. `npm run smoke` checks the assembled package and local-only request flows. See [the repository README](../readme.md) for top-level entrypoints and [the internal pre-Marketplace setup guide](install.md) for workspace deployment instructions.

## Deploy and update

- **Internal / pre-Marketplace sandbox:** Follow [the internal setup guide](install.md) for a new sandbox installation, updates, consent troubleshooting, and building/deploying child Apps.
- **Public Marketplace target:** Marketplace builds will deploy from a tagged private Git repository via Declarative Automation Bundles (`databricks.yml`) and run in consumer workspaces as closed-source containers; see [Marketplace and Well-Architected readiness](marketplace-readiness.md) and [the Marketplace consumer installation guide](marketplace-consumer-install.md).

The sandbox builder uses the same app and source folder for every update:

- Databricks App: `vdab-builder-sandbox`
- Workspace source: `/Workspace/Users/<your-email>/.vdab/builder/vdab-builder-sandbox`
- Local package: `src/databricks-app/.build/`

Build first, upload the contents of `.build/` to the same workspace source folder, and deploy the existing App with `--mode SNAPSHOT`. See [deployment and operations](deployment-and-operations.md) for the exact commands and recovery steps. Do not deploy the repository root or create a dated source folder for routine updates.

## Product documentation

Start at [VDAB documentation](README.md) for product, Marketplace readiness, architecture, browser UI, server, API, persistence, generated applications, security, operations, and development workflow. Use [the Marketplace consumer installation guide](marketplace-consumer-install.md) for the target consumer flow and [the internal setup guide](install.md) for pre-Marketplace internal builds.

## Package contents

`.build/` is self-contained and contains the production Node manifest/lockfile (`pg@8.23.1`), `app.yaml`, server TypeScript source (executed on Node `>=22.16` with `--experimental-strip-types`), generated license/notice markdown, and compiled client assets. It excludes source tests, local configuration, and secrets. The repository-root `package.json` is tooling metadata; it is not the Databricks App manifest. Note that `app.yaml` currently defines `command` and `env` (`LAKEBASE_ENDPOINT` via `valueFrom: postgres`) without a DABs `databricks.yml` file yet.
