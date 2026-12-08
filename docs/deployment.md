# Deployment

- **Marketplace consumers (target public release):** Start with [the Marketplace consumer installation guide](marketplace-consumer-install.md). Commercial customers install via Databricks Marketplace (`By request`) without cloning source or running `.build/` sync commands.
- **Internal / pre-Marketplace workspace deployment:** Start with [the internal pre-Marketplace setup guide](install.md) for machine prerequisites, workspace and Lakebase setup, schema grants, App scopes, per-user OAuth consent, Unix-style commands, and builder usage. Windows users can run its commands in Git Bash or WSL.

Use [deployment and operations](deployment-and-operations.md) for routine source updates, compute sizing, recovery, backups, and uninstall, and [Marketplace and Well-Architected readiness](marketplace-readiness.md) for the planned migration to Git-pinned Declarative Automation Bundles (`databricks.yml`).

For internal workspace-source updates today, deploy only the contents of `src/databricks-app/.build/` to the chosen stable workspace source folder. Reuse the same App and source folder for updates; preserve its Lakebase binding. Do not deploy the repository root or a new dated source folder for each update. See [the repository README](../readme.md) for overall navigation.
