import { parseLayoutConfigFile, type LayoutConfigFile } from "../schema/layoutConfig";
import { saveLinkedWorkspaceDocument } from "./linkedDocument";
import type { WorkspaceFolder } from "./types";
export async function saveWorkspaceLayout(
  workspace: WorkspaceFolder,
  graphPath: string,
  config: LayoutConfigFile,
  isCurrent = () => true,
) {
  const document = parseLayoutConfigFile(config);
  return saveLinkedWorkspaceDocument(workspace, graphPath, { kind: "layout", document }, isCurrent);
}
