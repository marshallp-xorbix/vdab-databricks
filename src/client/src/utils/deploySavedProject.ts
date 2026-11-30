import { startProjectDeployment } from "../api/projectDeploymentsApi";
import { getWorkspaceSession } from "../api/workspaceSessionApi";
import type {
  IWorkspaceSecretResourceSelection,
  ProjectChildAppMode,
} from "../models/ProjectDeployments";

export type DeploySavedProjectResult =
  | { status: "opened"; url: string }
  | { status: "started_without_url" };

/** Uploads the saved snapshot and opens the Databricks Apps details page. */
export async function deploySavedProjectAndOpen(input: {
  projectId: string;
  mode: ProjectChildAppMode;
  appName: string;
  secretResources?: IWorkspaceSecretResourceSelection[];
}): Promise<DeploySavedProjectResult> {
  await startProjectDeployment({
    projectId: input.projectId,
    mode: input.mode,
    appName: input.appName,
    // Toolbar and Apps-list Deploy are explicit redeploy actions.
    confirmOverwrite: true,
    secretResources: input.secretResources ?? [],
  });
  const url = await resolveDatabricksAppDetailsUrl(input.appName);
  if (!url) return { status: "started_without_url" };
  window.open(url, "_blank", "noopener,noreferrer");
  return { status: "opened", url };
}

/** Builds the workspace UI URL for a Databricks App details page. */
export function buildDatabricksAppDetailsUrl(
  workspaceHost: string,
  appName: string,
  workspaceId?: string | null,
): string {
  const page = new URL(
    `/apps/${encodeURIComponent(appName)}`,
    normalizeWorkspaceHost(workspaceHost),
  );
  if (workspaceId) {
    page.searchParams.set("o", workspaceId);
  }
  return page.href;
}

async function resolveDatabricksAppDetailsUrl(
  appName: string,
): Promise<string | null> {
  const session = await getWorkspaceSession();
  const host = session.workspace.host?.trim();
  if (!host) return null;
  return buildDatabricksAppDetailsUrl(host, appName, session.workspace.id);
}

function normalizeWorkspaceHost(workspaceHost: string): string {
  const trimmed = workspaceHost.trim();
  return trimmed.includes("://") ? trimmed : `https://${trimmed}`;
}
