import { chooseLocalPath, openLocalFile, readLocalFile, writeLocalFile, LocalApiError } from "../../workspace/localApi";
import { type Dispatch, useRef } from "react";
import { buildTimestampFileName } from "../../shared/browser/download";
import type { GraphAction } from "./graphActions";
import type { GraphAppState } from "./initialState";
export function useDocumentSave({
  state,
  currentJsonContent,
  dispatch,
}: {
  state: GraphAppState;
  currentJsonContent: string;
  dispatch: Dispatch<GraphAction>;
}) {
  const current = useRef(state);
  current.current = state;
  const saving = useRef(false);
  async function handleOverwriteJson() {
    if (state.source.localFile && state.dag) {
      if (saving.current) return;
      saving.current = true;
      const generation = state.document.generation;
      try {
        await writeLocalFile(state.source.localFile, currentJsonContent);
        if (current.current.document.generation === generation)
          dispatch({
            type: "saved",
            generation,
            revision: state.editHistory.revision,
            dag: state.dag,
            status: "Saved " + state.source.fileName + ".",
          });
      } catch (error) {
        if (current.current.document.generation === generation)
          dispatch({ type: "statusChanged", status: error instanceof Error ? error.message : "Unable to save." });
      } finally {
        saving.current = false;
      }
      return;
    }
    dispatch({ type: "statusChanged", status: "This graph has no local file to overwrite. Save a new copy." });
  }
  async function handleSaveJsonAsNew() {
    if (saving.current) return;
    saving.current = true;
    const generation = state.document.generation;
    try {
      const path = await chooseLocalPath("save", buildTimestampFileName(state.source.fileName || "graph.json"));
      if (!path) return;
      const { entry } = await openLocalFile(path, undefined, true);
      try {
        await readLocalFile(entry.local!);
      } catch (error) {
        if (!(error instanceof LocalApiError) || error.code !== "ENOENT") throw error;
        entry.local!.revision = null;
      }
      await writeLocalFile(entry.local!, currentJsonContent);
      if (current.current.document.generation === generation)
        dispatch({
          type: "savedAsCopy",
          status: "Saved JSON as " + path + ". Original file still has unsaved changes.",
        });
    } catch (error) {
      if (current.current.document.generation === generation)
        dispatch({ type: "statusChanged", status: error instanceof Error ? error.message : "Unable to save copy." });
    } finally {
      saving.current = false;
    }
  }
  return { handleOverwriteJson, handleSaveJsonAsNew };
}
