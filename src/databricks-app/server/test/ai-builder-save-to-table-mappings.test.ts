import assert from "node:assert/strict";
import test from "node:test";
import {
  autoMapFormFieldsToColumns,
  normalizeMappingIdentity,
} from "../src/ai-builder-save-to-table-mappings.ts";
import { validateAiBuilderRunnableWorkflows } from "../src/ai-builder-runnable-workflow-validation.ts";
import { DEFAULT_CUSTOM_MODULES_SOURCE } from "../src/generation/custom-modules-template.ts";
import { ApplicationError } from "../src/application-error.ts";

test("normalizeMappingIdentity_CollapsesCamelCaseLabelsAndFieldSuffixes", () => {
  assert.equal(normalizeMappingIdentity("orderIdField"), "order_id");
  assert.equal(normalizeMappingIdentity("Quantity Expected"), "quantity_expected");
  assert.equal(normalizeMappingIdentity("Weight Expected (lbs)"), "weight_expected_lbs");
  assert.equal(normalizeMappingIdentity("weight_expected_lbs"), "weight_expected_lbs");
});

test("autoMapFormFieldsToColumns_MatchesExactNormalizedNamesOnly", () => {
  const mappings = autoMapFormFieldsToColumns(
    [
      { key: "orderIdField", codeName: "orderIdField", type: "TextInput", label: "Order ID" },
      { key: "weightExpectedField", codeName: "weightExpectedField", type: "TextInput", label: "Weight Expected (lbs)" },
      { key: "notes", codeName: "notes", type: "TextInput", label: "Notes" },
      { key: "title", codeName: "title", type: "Label", label: "Title" },
    ],
    ["order_id", "weight_expected_lbs", "sku"],
  );

  assert.deepEqual(mappings, [
    { formChildComponentKey: "orderIdField", targetColumnName: "order_id" },
    { formChildComponentKey: "weightExpectedField", targetColumnName: "weight_expected_lbs" },
  ]);
});

test("autoMapFormFieldsToColumns_DoesNotInventLbsSuffixFromCodeNameAlone", () => {
  const mappings = autoMapFormFieldsToColumns(
    [{ key: "weightExpectedField", codeName: "weightExpectedField", type: "TextInput", label: "Weight Expected" }],
    ["weight_expected_lbs"],
  );
  assert.deepEqual(mappings, []);
});

test("validateAiBuilderRunnableWorkflows_RejectsEmptySaveToTableMappings", () => {
  assert.throws(
    () => validateAiBuilderRunnableWorkflows({
      components: [],
      workflow: {
        version: 1,
        workflows: [{
          codeName: "submit",
          trigger: { componentKey: "form", eventKey: "onSubmit" },
          nodes: [{
            id: "save",
            actionType: "saveToTable",
            schemaVersion: 1,
            params: {
              sourceFormComponentKey: "form",
              targetTable: {
                tableType: "unityCatalogTable",
                resourceKey: "table_1",
                catalog: "main",
                schema: "default",
                table: "orders",
              },
              excludedColumns: [],
              columnMappings: [],
            },
          }],
          edges: [],
        }],
      },
      customModulesSource: DEFAULT_CUSTOM_MODULES_SOURCE,
    }),
    (error: unknown) =>
      error instanceof ApplicationError &&
      /requires at least one explicit column mapping/i.test(error.message),
  );
});
