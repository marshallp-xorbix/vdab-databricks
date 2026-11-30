import type { ComponentDefinition } from "./component-registry/contracts.ts";
import {
  PROJECT_WORKFLOW_ACTION_TYPES,
  PROJECT_WORKFLOW_ROUTES,
  type ProjectWorkflowActionType,
} from "./db/project-workflow-contract.ts";
import { PREBUILT_MODULES_LIBRARY_SOURCE } from "./generation/prebuilt-modules-library.ts";

const AI_STORY_COMPONENT_TYPES = [
  "AmoebaStory",
  "FlowFieldStory",
  "HeatMapStory",
  "HoneycombStory",
  "NetworkWebStory",
  "PulseWaveStory",
  "SpiralStory",
  "TerrainStory",
] as const;

const AI_WORKFLOW_ACTION_GUIDANCE: Record<ProjectWorkflowActionType, string> = {
  triggerToast: 'use addTriggerToastAction; duration short|long|infinite.',
  showModal: 'use addShowModalAction with an existing Modal codeName.',
  saveToTable: 'use addSaveToTableAction / Lakebase variants with Form codeName, table identity, and columnMappingsJson (array of {formChildComponentCodeName, targetColumnName}). Mappings are required for a runnable save; the server may auto-map only when Form field names exactly match table columns.',
  buildSql: 'use addBuildSqlAction with sqlTemplate and placeholdersJson. Every {token} in the template must resolve to a component codeName (prefer matching token to codeName).',
  runSql: 'use addRunSqlAction referencing a prior buildSql node id.',
  setBinding: 'use addSetBindingAction targeting a table/chart codeName from runSql rows.',
  startDatabricksJob: 'use addStartDatabricksJobAction with a listed job id/name.',
  callCustomModule: 'use addCallCustomModuleAction with a top-level custom function name.',
  callPrebuiltModule: 'use addCallPrebuiltModuleAction with exact namedArgumentsJson.',
};

/** Builds exact workflow, event, story, and prebuilt-module guidance from active contracts. */
export function buildAiBuilderContractGuidance(
  componentDefinitions: ComponentDefinition[],
): string {
  const eventMap = componentDefinitions
    .filter((definition) => definition.supportedEvents && definition.supportedEvents.length > 0)
    .map((definition) => `${definition.type}: ${definition.supportedEvents?.join(", ")}`)
    .join("; ");
  const actionGuidance = PROJECT_WORKFLOW_ACTION_TYPES
    .map((actionType) => `- ${actionType}: ${AI_WORKFLOW_ACTION_GUIDANCE[actionType]}`)
    .join("\n");
  const prebuiltSignatures = PREBUILT_MODULES_LIBRARY_SOURCE
    .split("\n")
    .filter((line) => /^def [A-Za-z_][A-Za-z0-9_]*\(/.test(line))
    .join("\n");
  const stories = AI_STORY_COMPONENT_TYPES.filter((type) =>
    componentDefinitions.some((definition) => definition.type === type))
    .join(", ");

  return [
    "Workflow contract:",
    `- Action types: ${PROJECT_WORKFLOW_ACTION_TYPES.join(", ")}.`,
    actionGuidance,
    `- Workflow routes are exactly: ${PROJECT_WORKFLOW_ROUTES.join(", ")}.`,
    `- Trigger event map from the active component registry: ${eventMap}.`,
    "- Create workflows with createWorkflow(workflowCodeName, triggerComponentCodeName, triggerEventKey), then add actions. Single-action workflows need no edges.",
    "- Button interactivity example: addModal(codeName=workflowModal) → createWorkflow(openWorkflowModal, modalButton, onClick) → addShowModalAction(..., workflowModal); createWorkflow(toastTriggered, toastButton, onClick) → addTriggerToastAction(..., \"Toast Triggered!\"). Complete every requested step in the same turn.",
    "- Inspection-style example: addForm(inspectionForm) + field children → addFileUpload sibling + setStaticVolumeBinding → addButton + addModal(recentModal) + addDataWindow(parentId=recentModal) + setStaticUnityCatalogBinding → createWorkflow(Form.onSubmit)+addSaveToTableAction(..., columnMappingsJson with each form field→column) → createWorkflow(Button.onClick)+addShowModalAction. Never nest FileUpload or Button inside Form.",
    `- Prebuilt module signatures from the active library:\n${prebuiltSignatures || "(none)"}`,
    `Story visualizations: ${stories}. Choose only a story the user requested. Prefer setStaticXxxBinding after adding a story. If required field roles are unclear, ask before inventing column names.`,
    "Resource authority: project sharing does not grant Databricks resource access. Prefer listed inventory or references already in the project. When the user explicitly names a catalog.schema.table or catalog.schema.volume in the prompt, bind that exact name. Otherwise never invent catalog, schema, table, Volume, warehouse, Lakebase, endpoint, Genie space, or Job IDs/names — ask NEEDS_CLARIFICATION or ask the user to select the resource in VDAB first.",
  ].join("\n");
}
