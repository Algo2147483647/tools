import { type Dispatch, useCallback } from "react";
import { type CommandResult, type GraphCommand, applyGraphCommand } from "../../graph/commands";
import type { GraphSelection } from "../../graph/types";
import type { GraphAction } from "./graphActions";
import { prepareGraphTransaction, prepareCommandTransaction, prepareConsoleTransaction } from "./graphTransactions";
import type { GraphAppState } from "./initialState";

interface AppearanceUndo {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
}

export function useGraphTransactions({
  state,
  dispatch,
  appearanceHistory,
}: {
  state: GraphAppState;
  dispatch: Dispatch<GraphAction>;

  appearanceHistory: AppearanceUndo;
}) {
  const commitBatch = useCallback(
    (results: CommandResult[], label: string, selection?: GraphSelection | null): boolean => {
      const action = prepareGraphTransaction(state, results, label, selection);
      if (!action) return false;
      dispatch(action);
      return true;
    },
    [dispatch, state],
  );

  const commitPrepared = useCallback(
    (execution: Extract<import("../../console/execution/types").ConsoleRunResult, { ok: true }>, label: string) => {
      const action = prepareConsoleTransaction(state, execution, label);
      if (!action) return false;
      dispatch(action);
      return true;
    },
    [state, dispatch],
  );

  const commitCommand = useCallback(
    (command: GraphCommand, selection = state.selection): string | undefined => {
      if (!state.dag) return "No graph loaded.";
      try {
        const result = applyGraphCommand(state.dag, command, undefined, state.chartType);
        commitBatch([result], result.message || "Updated graph.", selection);
      } catch (error) {
        const message = error instanceof Error ? error.message : "The graph command failed.";
        dispatch({ type: "statusChanged", status: message });
        window.alert(message);
        return message;
      }
    },
    [commitBatch, dispatch, state.chartType, state.dag, state.selection],
  );

  const undo = useCallback(() => {
    if (state.editHistory.undoStack.length) dispatch({ type: "undoRequested" });
    else appearanceHistory.undo();
  }, [appearanceHistory.undo, dispatch, state.editHistory.undoStack.length]);

  const commitCommands = useCallback(
    (commands: GraphCommand[], label: string): string | undefined => {
      try {
        const action = prepareCommandTransaction(state, commands, label);
        if (action) dispatch(action);
      } catch (error) {
        return error instanceof Error ? error.message : "Unable to update the graph.";
      }
    },
    [state, dispatch],
  );

  const redo = useCallback(() => {
    if (state.editHistory.redoStack.length) dispatch({ type: "redoRequested" });
    else appearanceHistory.redo();
  }, [appearanceHistory.redo, dispatch, state.editHistory.redoStack.length]);

  return {
    commitPrepared,
    commitCommand,
    commitCommands,
    commitBatch,
    undo,
    redo,
    canUndo: state.editHistory.undoStack.length > 0 || appearanceHistory.canUndo,
    canRedo: state.editHistory.redoStack.length > 0 || appearanceHistory.canRedo,
  };
}

export type GraphTransactionsController = ReturnType<typeof useGraphTransactions>;
