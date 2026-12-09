import { diagnoseCompoundLayout, inspectCompoundLayout } from "../../layout/compound/inspection";
import { getGraphTypeOptions, type TypeFilter } from "../../graph/typeFilter";
import type { GraphChartType } from "../../graph/types";
import { useRef, type Dispatch } from "react";
import type { GraphAppState } from "../document/initialState";
import type { GraphAction } from "../document/graphActions";
import type { GraphViewportController } from "../viewport/useGraphViewport";
import type { ChartStyle } from "../../schema/appearance/types";
import type { SpaceView } from "../../graph/space";
import { validateRuntimeInstruction, type ConsoleEnvironment } from "../../console/runtime";
import { domainAvailability, getDomainCommand, type DomainInstruction } from "../../console/domainRegistry";

export function useConsoleRuntime(
  state: GraphAppState,
  dispatch: Dispatch<GraphAction>,
  style: ChartStyle,
  viewport: GraphViewportController,
) {
  const current = useRef({ state, viewport, style });
  current.current = { state, viewport, style };
  const getEnvironment = (): ConsoleEnvironment => {
    const { state: s, viewport: v, style } = current.current;
    return {
      inspectLayout: (scope, diagnose) => {
        const problem = s.chartType === "compound" ? v.compoundLayout.problem : null;
        if (problem)
          return diagnose
            ? diagnoseCompoundLayout(problem)
            : inspectCompoundLayout(problem, scope === "root" ? null : (scope ?? problem.projection.focusGroupId));
        return { chart: s.chartType, nodes: v.stage?.nodes.length, warnings: v.stage?.warnings };
      },
      layout: { ready: Boolean(v.stage), busy: s.chartType === "compound" && v.compoundLayout.loading },
      style: { ...style, ...(s.chartType === "timeline" ? { timeline: s.timelineSettings } : {}) },
      view: {
        selection: s.selection,
        focusedKey: v.focusedKey,
        activeType: v.activeType,
        typeFilter: v.typeFilter,
        typeOptions: s.dag ? getGraphTypeOptions(s.dag) : [],
        zoomPercent: v.zoomPercent,
        canBack: v.canBack,
        canUp: v.canUp,
        canUndo: s.editHistory.undoStack.length > 0,
        canRedo: s.editHistory.redoStack.length > 0,
        timelineRange: v.activeTimelineRange,
        compound: v.compound.view,
        spatial: v.spatialView.view,
      },
    };
  };
  const run = async (instruction: DomainInstruction): Promise<{ ok: boolean; message: string }> => {
    const { state: s, viewport: v } = current.current;
    const unavailable = domainAvailability(getDomainCommand(instruction.family, instruction.action), {
      dag: s.dag,
      chartType: s.chartType,
    });
    if (unavailable) throw new Error(unavailable);
    validateRuntimeInstruction(instruction, s.chartType, getEnvironment());
    const { action, args } = instruction;
    if (instruction.family === "history") {
      dispatch({ type: action === "undo" ? "undoRequested" : "redoRequested" });
      return { ok: true, message: `${action} completed.` };
    }
    if (instruction.family === "view") {
      if (action === "types") v.changeTypeFilter(args as unknown as TypeFilter);
      if (action === "navigate") {
        if (args.destination === "back") v.back();
        else if (args.destination === "up") v.up();
        else v.showAll();
      }
      if (action === "zoom") {
        if (args.fit) v.zoom.zoomFit();
        else v.zoom.setZoomPercent(args.percent as number);
      }
      if (action === "chart") dispatch({ type: "chartTypeChanged", chartType: args.chart as GraphChartType });
      if (action === "select") {
        const ids = args.ids as string[];
        dispatch({
          type: "selectionChanged",
          selection:
            ids.length === 0
              ? { type: "full" }
              : ids.length === 1
                ? { type: "node", key: ids[0] }
                : { type: "forest", keys: ids, label: "AI selection" },
          pushHistory: true,
        });
      }
      if (action === "set") v.spatialView.change(args.patch as Partial<SpaceView>);
      if (action === "group") {
        const id = args.id as string | null;
        v.compound.setView({
          ...v.compound.view,
          ...(args.focus !== undefined ? { focusGroupId: args.focus ? id : null } : {}),
          ...(id && args.collapsed !== undefined
            ? {
                collapsedGroupIds: args.collapsed
                  ? [...new Set([...v.compound.view.collapsedGroupIds, id])]
                  : v.compound.view.collapsedGroupIds.filter((key) => key !== id),
              }
            : {}),
        });
      }
      if (action === "timeline") {
        if (args.range !== undefined) v.changeTimelineRange(args.range as { start: number; end: number } | null);
      }
      return { ok: true, message: "View updated. Document coordinates and times are unchanged." };
    }
    return { ok: false, message: "Unsupported runtime action." };
  };
  return { getEnvironment, run };
}
