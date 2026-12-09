import type { NodeKey } from "../../graph/types";
import type { StageNode } from "../shared/types";
import { placeTimelineEvents } from "./placement";
import { createTimelineNodeFactory } from "./nodes";
import type { PreparedTimeline } from "./prepare";

export function arrangeTimelineNodes(context: PreparedTimeline) {
  const {
    dag,
    appearance,
    settings,
    intervalWidth,
    selection,
    entries,
    sourceEdges,
    dated,
    undated,
    labelStep,
    top,
    axisMap,
  } = context;
  const nodeMap: Record<NodeKey, StageNode> = Object.create(null);
  const axisX = 160;
  const pointSize = settings.pointMarker.visible ? settings.pointMarker.size : 0;
  const minimumCross = axisX + Math.max(54, Math.max(intervalWidth, pointSize) / 2 + 24);
  const markerWidth = Math.max(0, ...entries.map((entry) => (entry.time.kind === "range" ? intervalWidth : pointSize)));
  const channelStep = Math.max(
    markerWidth,
    (55.2 + appearance.nodes.spacing.channel) * Math.max(0, appearance.nodes.spread),
  );
  const fixedPositions: Record<string, number> = Object.create(null);
  for (const entry of entries) {
    const space = dag.nodes[entry.key].space;
    if (typeof space === "number" && Number.isSafeInteger(space) && space >= 1)
      fixedPositions[entry.key] = minimumCross + (space - 1) * channelStep;
  }
  const createNode = createTimelineNodeFactory({
    ...context,
    fixedPositions,
    topLevel: new Set(selection.topLevelKeys),
    minimumCross,
  });
  function arrange(events: typeof entries) {
    const keys = new Set(events.map((entry) => entry.key));
    for (const entry of events)
      nodeMap[entry.key] = createNode(entry, minimumCross, minimumCross + 22, entry.startY + 3);
    return placeTimelineEvents({
      nodes: events.map((entry) => nodeMap[entry.key]),
      edges: sourceEdges.filter((edge) => keys.has(edge.source) && keys.has(edge.target)),
      minimumX: minimumCross,
      gap: appearance.nodes.spacing.channel,
      spread: appearance.nodes.spread,
      pins: settings.pins,
      packLabels: settings.orientation !== "horizontal",
    });
  }
  const positioned = arrange(dated);
  let width = positioned.width;
  let lastLabelBottom = Math.max(axisMap ? axisMap.originY + axisMap.height : top, positioned.bottom);
  const undatedY = undated.length ? lastLabelBottom + 96 : null;
  if (undatedY !== null) {
    undated.forEach((entry, index) => {
      entry.startY = undatedY + 48 + index * labelStep;
      entry.endY = entry.startY;
    });
    const positioned = arrange(undated);
    width = Math.max(width, positioned.width);
    lastLabelBottom = Math.max(lastLabelBottom, positioned.bottom);
  }
  return { nodeMap, axisX, lastLabelBottom, width, undatedY };
}
export type TimelineArrangement = ReturnType<typeof arrangeTimelineNodes>;
