import { randomUUID } from "node:crypto";
import type { ProjectAuditEvent } from "./project-repository.ts";
import type { SqlPool } from "./sql.ts";

/** Appends a parameterized install-local audit event on the supplied connection. */
export async function insertAuditEvent(
  client: Pick<SqlPool, "query">,
  event: ProjectAuditEvent,
): Promise<void> {
  const databricksRequestId = event.databricksRequestId?.trim() || null;
  const includeDatabricksRequestId = databricksRequestId !== null;
  const values: unknown[] = [
    randomUUID(),
    event.workspaceId,
    event.projectId,
    event.actorId,
    event.action,
  ];
  if (event.parameterizeOutcome) {
    values.push("success");
  }

  values.push(event.requestId);
  if (includeDatabricksRequestId) {
    values.push(databricksRequestId);
  }
  if (event.metadata) {
    values.push(JSON.stringify(event.metadata));
  }

  const placeholders = values.map((_, index) => `$${index + 1}`);
  const databricksColumn = includeDatabricksRequestId
    ? ", databricks_request_id"
    : "";
  const metadataColumn = event.metadata ? ", metadata" : "";

  if (event.parameterizeOutcome) {
    await client.query(
      `INSERT INTO vdab_audit_events
        (id, workspace_id, project_id, actor_id, action, outcome, source_request_id${databricksColumn}${metadataColumn})
       VALUES (${placeholders.join(", ")})`,
      values,
    );
    return;
  }

  const requestIdPlaceholder = placeholders[5];
  let nextPlaceholderIndex = 6;
  const databricksPlaceholder = includeDatabricksRequestId
    ? `, ${placeholders[nextPlaceholderIndex++]}`
    : "";
  const metadataPlaceholder = event.metadata
    ? `, ${placeholders[nextPlaceholderIndex]}`
    : "";

  await client.query(
    `INSERT INTO vdab_audit_events
      (id, workspace_id, project_id, actor_id, action, source_request_id${databricksColumn}, outcome${metadataColumn})
     VALUES (${placeholders.slice(0, 5).join(", ")}, ${requestIdPlaceholder}${databricksPlaceholder}, 'success'${metadataPlaceholder})`,
    values,
  );
}
