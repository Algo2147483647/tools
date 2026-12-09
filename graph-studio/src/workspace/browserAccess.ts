import type { WorkspaceFile } from "./types";

/** Read dropped files and files resolved by the local service. */
export async function readWorkspaceFile(entry: WorkspaceFile): Promise<File> {
  if (entry.file) return entry.file;
  if (entry.loadFile) return entry.loadFile();
  throw new Error(`File unavailable: ${entry.path}`);
}
