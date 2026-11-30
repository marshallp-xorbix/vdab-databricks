import assert from "node:assert/strict";
import test from "node:test";
import { AiBuilderCanvasSession } from "../src/ai-builder-canvas-session.ts";
import { enrichAiBuilderSaveToTableMappings } from "../src/ai-builder-save-to-table-enrichment.ts";
import { ComponentRegistryService } from "../src/component-registry/component-registry-service.ts";
import type { CallerIdentity, WorkspaceTablesPage } from "../src/contracts.ts";
import { DEFAULT_CUSTOM_MODULES_SOURCE } from "../src/generation/custom-modules-template.ts";
import type { WorkspaceResourcesService } from "../src/workspace-resources-service.ts";

const definitions = new ComponentRegistryService().getRegistry().components;
const CALLER: CallerIdentity = {
  userId: "editor",
  preferredUsername: "editor",
  email: "editor@example.com",
  workspaceId: "workspace-1",
  authenticationMode: "local-test",
  isInstallationAdmin: false,
  databricksAccessToken: null,
};

test("enrichAiBuilderSaveToTableMappings_FillsEmptyMappingsFromUnityCatalogColumns", async () => {
  const session = new AiBuilderCanvasSession({
    components: [],
    workflow: { version: 1, workflows: [] },
    customModulesSource: DEFAULT_CUSTOM_MODULES_SOURCE,
  }, definitions);
  assert.equal(session.executeTool("addForm", {
    codeName: "orderForm",
    submitButtonText: "Submit",
  }), "orderForm");
  assert.equal(session.executeTool("addTextInput", {
    codeName: "customerName",
    label: "Customer Name",
    parentId: "orderForm",
  }), "customerName");
  assert.equal(session.executeTool("createWorkflow", {
    workflowCodeName: "submitOrder",
    triggerComponentCodeName: "orderForm",
    triggerEventKey: "onSubmit",
  }), "submitOrder");
  assert.equal(session.executeTool("addSaveToTableAction", {
    workflowCodeName: "submitOrder",
    nodeId: "saveOrder",
    sourceFormComponentCodeName: "orderForm",
    catalog: "main",
    schema: "default",
    table: "customers",
  }), "saveOrder");
  assert.equal(session.listEmptySaveToTableTargets().length, 1);

  const workspaceResources = {
    listTables: async (): Promise<WorkspaceTablesPage> => ({
      items: [{
        name: "customers",
        dataSourceFormat: "DELTA",
        columns: [
          { name: "customer_id", type: "BIGINT", dataType: "LONG" },
          { name: "customer_name", type: "STRING", dataType: "STRING" },
        ],
      }],
      authenticationMode: "local-test",
    }),
  } as unknown as WorkspaceResourcesService;

  await enrichAiBuilderSaveToTableMappings(
    session,
    CALLER,
    new AbortController().signal,
    workspaceResources,
    undefined,
    undefined,
  );

  assert.equal(session.listEmptySaveToTableTargets().length, 0);
  const proposal = session.buildProposal(1, definitions);
  assert.deepEqual(
    proposal.workflow.workflows[0]?.nodes[0]?.params.columnMappings,
    [{ formChildComponentKey: "customerName", targetColumnName: "customer_name" }],
  );
});
