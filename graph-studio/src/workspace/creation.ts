import { localEntry, writeLocalFile, fetchWorkspace } from "./localApi";
import { createInitialCanvasDag } from "../graph/initialCanvas";
import { serializeDagToJson } from "../graph/serialize";
import { WORKSPACE_MANIFEST } from "./discovery";
import type { GraphWorkspace } from "./types";

export function graphFileName(input: string): string {
  const name = input.trim();
  if (
    !name ||
    /[<>:"/\\|?*\u0000-\u001f]/.test(name) ||
    /[. ]$/.test(name) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)
  )
    throw new Error("Enter a valid file name without folders or special characters.");
  const path = /\.json$/i.test(name) ? name : `${name}.json`;
  if (path.toLowerCase() === WORKSPACE_MANIFEST) throw new Error("This name is reserved for the workspace manifest.");
  return path;
}

export function workspaceFolderName(input: string): string {
  const name = input.trim();
  if (
    !name ||
    name.length > 255 ||
    /[<>:"/\\|?*\u0000-\u001f]/.test(name) ||
    /[. ]$/.test(name) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)
  )
    throw new Error("Enter a valid workspace name without folders or special characters.");
  return name;
}

export async function createWorkspaceGraph(workspace: GraphWorkspace, input: string) {
  const path = graphFileName(input);
  if (workspace.localId) {
    const entry = localEntry(workspace.localId, path);
    entry.local!.revision = null;
    const dag = createInitialCanvasDag();
    await writeLocalFile(entry.local!, serializeDagToJson(dag));
    return { dag, entry, workspace: { ...(await fetchWorkspace(workspace.localId)), activePath: path } };
  }
  throw new Error("Open a local workspace to create graph files.");
}
