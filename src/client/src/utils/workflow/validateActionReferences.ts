import { isWorkflowActionNode } from "../../types/workflow";
import type { VdabComponent } from "../../types/components";
import type { Workflow, WorkflowNode } from "../../types/workflow";
import type { WorkflowSqlSourceKind } from "../../types/workflow";
import {
  getGraphReachablePriorNodeOptions,
  getModalOptions,
  getSaveToTableSourceComponentOptions,
  getSetBindingTargetComponentOptions,
  getSetBindingTargetTypeForComponent,
  getWorkflowTriggerComponent,
  isWorkflowTriggerForm,
} from "./actionReferenceOptions";
import { getInvalidBuildSqlTokens } from "./buildSqlTemplateUtils";

export const validateBuildSqlReferences = (
  node: WorkflowNode,
  components: VdabComponent[],
): string[] => {
  if (!isWorkflowActionNode(node, "BuildSql")) {
    return [];
  }

  const errors: string[] = [];
  const validSourceKinds = new Set<WorkflowSqlSourceKind>([
    "unityCatalogTable",
    "lakebaseProvisionedDatabase",
    "lakebaseAutoscaling",
  ]);

  if (!node.params.sqlSourceKind) {
    errors.push("Select whether this SQL targets Unity Catalog or Lakebase.");
  } else if (!validSourceKinds.has(node.params.sqlSourceKind)) {
    errors.push("The selected SQL source is not supported.");
  }

  if (node.params.sqlSourceKind === "lakebaseProvisionedDatabase") {
    if (!node.params.lakebaseAppResourceName?.trim()) {
      errors.push("Select a provisioned Lakebase app resource for this SQL.");
    }
    if (!node.params.lakebaseDatabaseName?.trim()) {
      errors.push(
        "The selected Lakebase resource must include a database name.",
      );
    }
    if (!node.params.lakebaseInstanceName?.trim()) {
      errors.push("Select a current-workspace Provisioned Lakebase instance.");
    }
  }

  if (node.params.sqlSourceKind === "lakebaseAutoscaling") {
    if (!node.params.lakebaseAppResourceName?.trim()) {
      errors.push(
        "Select a Lakebase Autoscaling app resource for this SQL.",
      );
    }
    if (!node.params.lakebaseDatabaseName?.trim()) {
      errors.push(
        "The selected Lakebase Autoscaling resource must include a database name.",
      );
    }
    for (const [label, value] of [
      ["project", node.params.lakebaseProjectId],
      ["branch", node.params.lakebaseBranchId],
      ["read-write endpoint", node.params.lakebaseEndpointId],
    ] as const) {
      if (!value || value.startsWith("unresolved_resource_")) {
        errors.push(`Select a current-workspace Lakebase ${label}.`);
      } else if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) {
        errors.push(`The selected Lakebase ${label} reference is invalid.`);
      }
    }
  }

  if (node.params.sqlSourceKind === "unityCatalogTable") {
    if (node.params.lakebaseAppResourceName?.trim()) {
      errors.push(
        "Remove the Lakebase app resource selection when using Unity Catalog as the SQL source.",
      );
    }
    if (node.params.lakebaseDatabaseName?.trim()) {
      errors.push(
        "Remove the Lakebase database name when using Unity Catalog as the SQL source.",
      );
    }
  }

  const invalidTokens = getInvalidBuildSqlTokens(
    node.params.sqlTemplate,
    components,
  );

  if (invalidTokens.length > 0) {
    errors.push(
      `Unknown SQL placeholder tokens: ${invalidTokens
        .map((token) => `{${token}}`)
        .join(", ")}.`,
    );
  }

  return errors;
};

export const validateRunSqlReferences = (
  workflow: Workflow,
  node: WorkflowNode,
): string[] => {
  if (!isWorkflowActionNode(node, "RunSql")) {
    return [];
  }

  const validNodeIds = new Set(
    getGraphReachablePriorNodeOptions(workflow, node.id, ["BuildSql"]).map(
      (option) => option.value,
    ),
  );

  if (!node.params.statement.nodeId) {
    return ["Select a prior BuildSql action to execute."];
  }

  return validNodeIds.has(node.params.statement.nodeId)
    ? []
    : [
        "The selected BuildSql action is not graph-reachable from this RunSql node.",
      ];
};

export const validateSetBindingReferences = (
  workflow: Workflow,
  node: WorkflowNode,
  components: VdabComponent[],
): string[] => {
  if (!isWorkflowActionNode(node, "SetBinding")) {
    return [];
  }

  const errors: string[] = [];
  const validSourceNodeIds = new Set(
    getGraphReachablePriorNodeOptions(workflow, node.id, ["RunSql"]).map(
      (option) => option.value,
    ),
  );
  const validTargetComponentCodes = new Set(
    getSetBindingTargetComponentOptions(components).map(
      (option) => option.value,
    ),
  );
  const targetComponent = components.find(
    (component) => component.codeName === node.params.target.componentCodeName,
  );
  const inferredBindingType =
    getSetBindingTargetTypeForComponent(targetComponent);

  if (!node.params.source.nodeId) {
    errors.push("Select a prior RunSql action as the binding source.");
  } else if (!validSourceNodeIds.has(node.params.source.nodeId)) {
    errors.push(
      "The selected RunSql action is not graph-reachable from this SetBinding node.",
    );
  }

  if (!node.params.target.componentCodeName) {
    errors.push("Select a target component for the workflow binding.");
  } else if (
    !validTargetComponentCodes.has(node.params.target.componentCodeName)
  ) {
    errors.push(
      "The selected target component does not support workflow SQL-statement bindings.",
    );
  }

  if (!inferredBindingType && node.params.target.componentCodeName) {
    errors.push(
      "The selected target component does not support workflow data bindings.",
    );
  }

  if (!node.params.target.bindingType) {
    errors.push(
      "The workflow binding target is missing its serialized binding type.",
    );
  } else if (
    inferredBindingType &&
    node.params.target.bindingType !== inferredBindingType
  ) {
    errors.push(
      "The serialized binding type does not match the workflow target expected for this component.",
    );
  }

  return errors;
};

export const validateShowModalReferences = (
  node: WorkflowNode,
  components: VdabComponent[],
): string[] => {
  if (!isWorkflowActionNode(node, "ShowModal")) {
    return [];
  }

  const validModalCodeNames = new Set(
    getModalOptions(components).map((option) => option.value),
  );

  if (!node.params.modalCodeName) {
    return ["Select a modal to show."];
  }

  return validModalCodeNames.has(node.params.modalCodeName)
    ? []
    : ["The selected modal no longer exists."];
};

export const validateSaveToTableReferences = (
  workflow: Workflow,
  node: WorkflowNode,
  components: VdabComponent[],
): string[] => {
  if (!isWorkflowActionNode(node, "SaveToTable")) {
    return [];
  }

  const errors: string[] = [];
  const triggerComponent = getWorkflowTriggerComponent(workflow, components);
  const validSourceComponentCodes = new Set(
    getSaveToTableSourceComponentOptions(workflow, components).map(
      (option) => option.value,
    ),
  );

  if (!isWorkflowTriggerForm(workflow, components)) {
    errors.push(
      "SaveToTable is only available when the workflow trigger component is a form.",
    );
  }

  if (
    triggerComponent?.codeName &&
    node.params.sourceFormComponentCodeName !== triggerComponent.codeName
  ) {
    errors.push(
      "SaveToTable must use the workflow trigger form as its source form.",
    );
  }

  if (node.params.targetTable.tableType === "unityCatalogTable") {
    if (
      !node.params.targetTable.catalog ||
      !node.params.targetTable.schema ||
      !node.params.targetTable.table
    ) {
      errors.push(
        "Select a Unity Catalog catalog, schema, and table for SaveToTable.",
      );
    }
  }

  if (node.params.targetTable.tableType === "lakebaseProvisionedDatabase") {
    if (
      !node.params.targetTable.instanceName ||
      !node.params.targetTable.database ||
      !node.params.targetTable.catalog ||
      !node.params.targetTable.schema ||
      !node.params.targetTable.table
    ) {
      errors.push(
        "Select a Lakebase instance, synced catalog, schema, and table for SaveToTable.",
      );
    }
  }

  if (node.params.targetTable.tableType === "lakebaseAutoscaling") {
    if (
      !node.params.targetTable.projectId ||
      node.params.targetTable.projectId.startsWith("unresolved_resource_") ||
      !node.params.targetTable.branchId ||
      node.params.targetTable.branchId.startsWith("unresolved_resource_") ||
      !node.params.targetTable.endpointId ||
      node.params.targetTable.endpointId.startsWith("unresolved_resource_") ||
      !node.params.targetTable.database ||
      !node.params.targetTable.schema ||
      !node.params.targetTable.table
    ) {
      errors.push(
        "Select a Lakebase Autoscaling project, branch, endpoint, database, schema, and table in this workspace for SaveToTable.",
      );
    }
  }

  if (node.params.columnMappings.length === 0) {
    errors.push(
      "Map at least one form field to a table column before saving with SaveToTable.",
    );
  }

  for (const mapping of node.params.columnMappings) {
    if (!validSourceComponentCodes.has(mapping.formChildComponentCodeName)) {
      errors.push(
        `Mapped source component '${mapping.formChildComponentCodeName}' is no longer a valid descendant form field.`,
      );
    }
  }

  return errors;
};

export const validateStartDatabricksJobReferences = (
  node: WorkflowNode,
): string[] => {
  if (!isWorkflowActionNode(node, "StartDatabricksJob")) {
    return [];
  }

  if (!node.params.job.jobId) {
    return ["Select a Databricks job to start."];
  }

  return [];
};
