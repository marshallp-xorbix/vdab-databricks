import { describe, expect, it } from "vitest";
import {
  ComponentCategory,
  ComponentType,
  type VdabComponent,
} from "../../../types/components";
import type { Workflow } from "../../../types/workflow";
import type { SaveToTableNode } from "../../../types/workflow/actionNode";
import { validateSaveToTableReferences } from "../validateActionReferences";

describe("validateSaveToTableReferences column mappings", () => {
  const components: VdabComponent[] = [
    {
      id: "inspectionForm",
      codeName: "inspectionForm",
      type: ComponentType.Form,
      category: ComponentCategory.Layout,
      props: { submitButtonText: "Submit" },
      children: ["orderIdField"],
      schemaVersion: 1,
      supportedEvents: ["onSubmit"],
    },
    {
      id: "orderIdField",
      codeName: "orderIdField",
      type: ComponentType.TextInput,
      category: ComponentCategory.Controls,
      props: { label: "Order ID" },
      children: [],
      schemaVersion: 1,
    },
  ];

  const workflow: Workflow = {
    codeName: "submitInspection",
    trigger: { componentCodeName: "inspectionForm", eventKey: "onSubmit" },
    nodes: [],
    edges: [],
  };

  it("requires at least one column mapping", () => {
    const node: SaveToTableNode = {
      id: "saveInspection",
      actionType: "SaveToTable",
      schemaVersion: 1,
      params: {
        sourceFormComponentCodeName: "inspectionForm",
        targetTable: {
          tableType: "unityCatalogTable",
          catalog: "dbdemos",
          schema: "vdab",
          table: "shipment_inspection",
        },
        excludedColumns: [],
        columnMappings: [],
      },
    };

    expect(validateSaveToTableReferences(workflow, node, components)).toContain(
      "Map at least one form field to a table column before saving with SaveToTable.",
    );
  });

  it("accepts a valid explicit mapping", () => {
    const node: SaveToTableNode = {
      id: "saveInspection",
      actionType: "SaveToTable",
      schemaVersion: 1,
      params: {
        sourceFormComponentCodeName: "inspectionForm",
        targetTable: {
          tableType: "unityCatalogTable",
          catalog: "dbdemos",
          schema: "vdab",
          table: "shipment_inspection",
        },
        excludedColumns: [],
        columnMappings: [
          {
            formChildComponentCodeName: "orderIdField",
            targetColumnName: "order_id",
          },
        ],
      },
    };

    expect(validateSaveToTableReferences(workflow, node, components)).toEqual([]);
  });
});
