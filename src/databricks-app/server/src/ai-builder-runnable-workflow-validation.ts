import { ApplicationError } from "./application-error.ts";
import { findUncoveredBuildSqlTokens } from "./ai-builder-build-sql-placeholders.ts";
import type { AiBuilderProposal } from "./ai-builder-contract.ts";

/**
 * Extra AI-proposal checks that go beyond draft-safe project contracts.
 * Empty SaveToTable mappings and unsubstituted BuildSql tokens fail here so
 * proposals cannot ship as "successful" apps that break at runtime.
 */
export function validateAiBuilderRunnableWorkflows(proposal: AiBuilderProposal): void {
  for (const workflow of proposal.workflow.workflows) {
    for (const node of workflow.nodes) {
      if (node.actionType === "saveToTable") {
        const mappings = node.params.columnMappings;
        if (!Array.isArray(mappings) || mappings.length === 0) {
          throw invalidAiProposal(
            `SaveToTable action '${node.id}' requires at least one explicit column mapping. Pass columnMappingsJson or ensure Form field names match table columns.`,
          );
        }
      }
      if (node.actionType === "buildSql") {
        const sqlTemplate = typeof node.params.sqlTemplate === "string" ? node.params.sqlTemplate : "";
        const placeholders = Array.isArray(node.params.placeholders) ? node.params.placeholders : [];
        const uncovered = findUncoveredBuildSqlTokens(sqlTemplate, placeholders);
        if (uncovered.length > 0) {
          throw invalidAiProposal(
            `BuildSql action '${node.id}' is missing placeholders for template tokens: ${uncovered
              .map((token) => `{${token}}`)
              .join(", ")}.`,
          );
        }
      }
    }
  }
}

function invalidAiProposal(detail: string): ApplicationError {
  return new ApplicationError(
    422,
    "invalid_ai_builder_proposal",
    "Invalid AI Builder proposal",
    detail,
  );
}
