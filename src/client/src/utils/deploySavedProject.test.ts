import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startProjectDeployment } from "../api/projectDeploymentsApi";
import { getWorkspaceSession } from "../api/workspaceSessionApi";
import {
  buildDatabricksAppDetailsUrl,
  deploySavedProjectAndOpen,
} from "./deploySavedProject";

vi.mock("../api/projectDeploymentsApi", () => ({
  startProjectDeployment: vi.fn(),
}));
vi.mock("../api/workspaceSessionApi", () => ({
  getWorkspaceSession: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(startProjectDeployment).mockResolvedValue({
    id: "deployment-1",
  } as never);
  vi.mocked(getWorkspaceSession).mockResolvedValue({
    workspace: {
      host: "https://workspace.example.com",
      id: "8498204313176880",
    },
  } as never);
  vi.stubGlobal("open", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("DeploySavedProject_OpensDatabricksAppDetailsPageAfterDeployStarts", async () => {
  const result = await deploySavedProjectAndOpen({
    projectId: "project-one",
    mode: "createNew",
    appName: "parity-demo",
    secretResources: [{ name: "api", scope: "scope", key: "key" }],
  });

  expect(startProjectDeployment).toHaveBeenCalledWith({
    projectId: "project-one",
    mode: "createNew",
    appName: "parity-demo",
    confirmOverwrite: true,
    secretResources: [{ name: "api", scope: "scope", key: "key" }],
  });
  expect(result).toEqual({
    status: "opened",
    url: "https://workspace.example.com/apps/parity-demo?o=8498204313176880",
  });
  expect(window.open).toHaveBeenCalledWith(
    "https://workspace.example.com/apps/parity-demo?o=8498204313176880",
    "_blank",
    "noopener,noreferrer",
  );
});

it("DeploySavedProject_StaysInBuilderWhenWorkspaceHostMissing", async () => {
  vi.mocked(getWorkspaceSession).mockResolvedValue({
    workspace: { host: null, id: null },
  } as never);

  await expect(
    deploySavedProjectAndOpen({
      projectId: "project-one",
      mode: "createNew",
      appName: "parity-demo",
    }),
  ).resolves.toEqual({ status: "started_without_url" });
  expect(window.open).not.toHaveBeenCalled();
});

it("BuildDatabricksAppDetailsUrl_NormalizesHostAndEncodesAppName", () => {
  expect(
    buildDatabricksAppDetailsUrl("workspace.example.com", "parity-demo", null),
  ).toBe("https://workspace.example.com/apps/parity-demo");
  expect(
    buildDatabricksAppDetailsUrl(
      "https://workspace.example.com/",
      "team app",
      "123",
    ),
  ).toBe("https://workspace.example.com/apps/team%20app?o=123");
});
