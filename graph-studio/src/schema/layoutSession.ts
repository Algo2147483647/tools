import { parseLayoutConfigFile, type LayoutConfigFile } from "./layoutConfig";
import { resolveTimeline } from "./appearance/contract";
import { isRecord } from "../shared/json";
import { emptyLayoutData, parseCompoundLayout, type CompoundLayoutData } from "../graph/compound/layoutData";
import { edgePairKey } from "../graph/edgeKeys";
import type { GraphDocument, GraphLayoutMode, GraphChartType } from "../graph/types";

/** Internal session state. Persist only createLayoutConfigFile(). */
export interface LayoutSessionState {
  activeChart?: GraphChartType;
  timelineView?: import("./appearance/types").TimelineViewSettings;
  charts: {
    compound: CompoundLayoutData;
    "node-link": { method: GraphLayoutMode };
  };
}

export function defaultLayoutSession(): LayoutSessionState {
  return {
    charts: {
      compound: emptyLayoutData(),
      "node-link": { method: "sugiyama" },
    },
  };
}

function object(value: unknown, allowed: string[], label: string) {
  if (!isRecord(value)) throw new Error(`${label} must be an object.`);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new Error(`Unknown ${label} field: ${key}.`);
  return value;
}

export function parseLayoutSession(value: unknown): LayoutSessionState {
  const r = object(value, ["charts", "activeChart", "timelineView"], "Layout session");
  const charts = object(r.charts, ["compound", "node-link"], "layout charts");
  const result = defaultLayoutSession();
  if (r.timelineView !== undefined) result.timelineView = resolveTimeline(r.timelineView);
  if (charts.compound !== undefined) result.charts.compound = parseCompoundLayout(charts.compound);
  if (charts["node-link"] !== undefined) {
    const n = object(charts["node-link"], ["method"], "node-link layout");
    if (!["level", "sugiyama", "dagre"].includes(n.method as string))
      throw new Error("Invalid node-link layout method.");
    result.charts["node-link"] = { method: n.method as GraphLayoutMode };
  }
  const chartTypes = ["compound", "timeline", "node-link", "sankey", "spatial"];
  if (r.activeChart !== undefined) {
    if (!chartTypes.includes(r.activeChart as string)) throw new Error("Invalid active Layout chart.");
    result.activeChart = r.activeChart as GraphChartType;
  }
  return result;
}

/** IDs are repaired together with graph edits, without modifying graph metadata. */
export function repairLayoutSession(
  layout: LayoutSessionState,
  graph: GraphDocument,
  renames: { from: string; to: string }[] = [],
) {
  const data = structuredClone(layout);
  const remap = (id: string) => renames.reduce((key, r) => (key === r.from ? r.to : key), id);
  const edges = new Set(graph.edges.map(edgePairKey));
  const parent = new Map((graph.hierarchy_edges ?? []).map((e) => [e.target, e.source]));
  data.charts.compound.constraints = data.charts.compound.constraints.flatMap<
    CompoundLayoutData["constraints"][number]
  >((c) => {
    if (c.type === "direction" || c.type === "flow-order") {
      const scopeId = c.scopeId === null ? null : remap(c.scopeId);
      if (c.type === "flow-order") {
        const nodeIds = [...new Set(c.nodeIds.map(remap))].filter(
          (id) => Object.prototype.hasOwnProperty.call(graph.nodes, id) && (parent.get(id) ?? null) === scopeId,
        );
        return nodeIds.length >= 2 ? [{ ...c, scopeId, nodeIds }] : [];
      }
      return scopeId === null || Object.prototype.hasOwnProperty.call(graph.nodes, scopeId) ? [{ ...c, scopeId }] : [];
    }
    const edge = { ...c, source: remap(c.source), target: remap(c.target) };
    return edges.has(edgePairKey(edge)) ? [edge] : [];
  });
  return JSON.stringify(data) === JSON.stringify(layout) ? layout : data;
}

/** Configuration is the only external document accepted into a new session. */
export function layoutSessionFromConfig(value: LayoutConfigFile): LayoutSessionState {
  const file = parseLayoutConfigFile(value);
  const data = defaultLayoutSession();
  data.activeChart = file.chartType;
  if (file.chartType === "compound") data.charts.compound = parseCompoundLayout(file.settings);
  if (file.chartType === "timeline") {
    if (file.settings.view) data.timelineView = resolveTimeline(file.settings.view);
  }
  if (file.chartType === "node-link") data.charts["node-link"] = { method: file.settings.method as GraphLayoutMode };
  return data;
}
