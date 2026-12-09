import { localJson, localEntry, readLocalFile } from "./localApi";
import type { WorkspaceFile, WorkspaceFolder } from "./types";
import { normalizeDagInput } from "../graph/normalize";
import type { NormalizedDag } from "../graph/types";
export type LinkedDocumentKind = "style" | "layout";
export interface SavedLinkedDocument {
  reference: string;
  entry: WorkspaceFile;
  graphEntry?: WorkspaceFile;
  persistedDag?: NormalizedDag;
}
interface WriteInput {
  kind: LinkedDocumentKind;
  document: object;
}
export async function saveLinkedWorkspaceDocument(
  workspace: WorkspaceFolder,
  graphPath: string,
  input: WriteInput,
  isCurrent = () => true,
): Promise<SavedLinkedDocument> {
  const { kind } = input;
  if (workspace.localId) {
    if (!isCurrent()) throw new Error("Document changed before saving.");
    const source = workspace.files.get(graphPath)?.local;
    if (!source?.revision) throw new Error("Read the graph before saving linked documents.");
    const result = await localJson<{ path: string; reference: string; persistedDag: NormalizedDag; revision: string }>(
      "/workspaces/" + workspace.localId + "/linked-document",
      "POST",
      { graphPath, kind, document: input.document, expectedRevision: source.revision },
    );
    const entry = localEntry(workspace.localId, result.path);
    await readLocalFile(entry.local!);
    const graphEntry = localEntry(workspace.localId, graphPath);
    graphEntry.local!.revision = result.revision;
    return { entry, graphEntry, reference: result.reference, persistedDag: normalizeDagInput(result.persistedDag) };
  }
  throw new Error("Open a local workspace to save linked documents.");
}
