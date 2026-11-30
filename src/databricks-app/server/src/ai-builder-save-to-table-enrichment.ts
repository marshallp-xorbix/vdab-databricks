import type { AiBuilderCanvasSession } from "./ai-builder-canvas-session.ts";
import { autoMapFormFieldsToColumns } from "./ai-builder-save-to-table-mappings.ts";
import type { CallerIdentity } from "./contracts.ts";
import type { WorkspaceLakebaseProvisionedResourcesService } from "./workspace-lakebase-provisioned-resources-service.ts";
import type { WorkspaceLakebaseResourcesService } from "./workspace-lakebase-resources-service.ts";
import type { WorkspaceResourcesService } from "./workspace-resources-service.ts";

/**
 * Fills empty SaveToTable columnMappings by exact normalized name match against
 * caller-visible table columns. Failures leave mappings empty for later validation.
 */
export async function enrichAiBuilderSaveToTableMappings(
  session: AiBuilderCanvasSession,
  caller: CallerIdentity,
  signal: AbortSignal,
  workspaceResources: WorkspaceResourcesService,
  lakebaseProvisionedResources: WorkspaceLakebaseProvisionedResourcesService | undefined,
  lakebaseResources: WorkspaceLakebaseResourcesService | undefined,
): Promise<void> {
  for (const target of session.listEmptySaveToTableTargets()) {
    signal.throwIfAborted();
    const columnNames = await loadTargetColumnNames(
      caller,
      signal,
      target.targetTable,
      workspaceResources,
      lakebaseProvisionedResources,
      lakebaseResources,
    );
    if (columnNames.length === 0) continue;
    const mappings = autoMapFormFieldsToColumns(
      target.formFields,
      columnNames,
      target.excludedColumns,
    );
    if (mappings.length === 0) continue;
    session.applySaveToTableColumnMappings(
      target.workflowCodeName,
      target.nodeId,
      mappings,
    );
  }
}

async function loadTargetColumnNames(
  caller: CallerIdentity,
  signal: AbortSignal,
  targetTable: Record<string, unknown>,
  workspaceResources: WorkspaceResourcesService,
  lakebaseProvisionedResources: WorkspaceLakebaseProvisionedResourcesService | undefined,
  lakebaseResources: WorkspaceLakebaseResourcesService | undefined,
): Promise<string[]> {
  const tableType = typeof targetTable.tableType === "string" ? targetTable.tableType : "";
  const catalog = typeof targetTable.catalog === "string" ? targetTable.catalog : "";
  const schema = typeof targetTable.schema === "string" ? targetTable.schema : "";
  const table = typeof targetTable.table === "string" ? targetTable.table : "";
  if (!schema || !table) return [];

  try {
    if (tableType === "unityCatalogTable") {
      if (!catalog) return [];
      const page = await workspaceResources.listTables(caller, catalog, schema);
      signal.throwIfAborted();
      const match = page.items.find((item) => item.name === table);
      return match?.columns.map((column) => column.name) ?? [];
    }

    if (tableType === "lakebaseProvisionedDatabase") {
      if (!lakebaseProvisionedResources) return [];
      const instanceName = typeof targetTable.instanceName === "string" ? targetTable.instanceName : "";
      const database = typeof targetTable.database === "string" ? targetTable.database : "";
      if (!instanceName || !database) return [];
      const page = await lakebaseProvisionedResources.listTables(
        caller,
        instanceName,
        database,
        schema,
        signal,
      );
      const match = page.items.find((item) => item.name === table);
      return match?.columns.map((column) => column.name) ?? [];
    }

    if (tableType === "lakebaseAutoscaling") {
      if (!lakebaseResources) return [];
      const projectId = typeof targetTable.projectId === "string" ? targetTable.projectId : "";
      const branchId = typeof targetTable.branchId === "string" ? targetTable.branchId : "";
      const endpointId = typeof targetTable.endpointId === "string" ? targetTable.endpointId : "";
      const database = typeof targetTable.database === "string" ? targetTable.database : "";
      if (!projectId || !branchId || !endpointId || !database) return [];
      const page = await lakebaseResources.listTables(
        caller,
        projectId,
        branchId,
        endpointId,
        database,
        schema,
      );
      signal.throwIfAborted();
      const match = page.items.find((item) => item.name === table);
      return match?.columns.map((column) => column.name) ?? [];
    }
  } catch {
    return [];
  }

  return [];
}
