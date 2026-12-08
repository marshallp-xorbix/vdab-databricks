import type { SqlPool } from "./sql.ts";
import { withTransientDatabaseRetry } from "./transient-database-error.ts";
import { LAKEBASE_MIGRATION_FILES } from "./migrations.ts";

/** Result of a Lakebase readiness probe for `/api/health/ready`. */
export interface LakebaseReadinessResult {
  ready: boolean;
  detail: string;
}

/** Checks Lakebase connectivity and that append-only migrations are applied. */
export async function checkLakebaseReadiness(
  pool: SqlPool,
): Promise<LakebaseReadinessResult> {
  try {
    return await withTransientDatabaseRetry(async () => {
      await pool.query("SELECT 1");
      const applied = await pool.query<{ migration_id: string }>(
        `SELECT migration_id
         FROM vdab_schema_migrations
         ORDER BY migration_id`,
      );
      const appliedIds = new Set(applied.rows.map((row) => row.migration_id));
      const missing = LAKEBASE_MIGRATION_FILES.map((fileName) =>
        fileName.replace(".sql", ""),
      ).filter((migrationId) => !appliedIds.has(migrationId));

      if (missing.length > 0) {
        return {
          ready: false,
          detail: "Lakebase migrations are incomplete.",
        };
      }

      return {
        ready: true,
        detail: "Lakebase is reachable and migrations are applied.",
      };
    });
  } catch {
    return {
      ready: false,
      detail: "Lakebase is unavailable.",
    };
  }
}
