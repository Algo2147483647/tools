import { nodeMatchesType, type TypeSelection } from "../typeFilter";
import { getNodeTitle } from "../accessors";
import { edgePairKey, getEdgeKey } from "../edgeKeys";
import type { CompoundView, GraphEdge, NormalizedDag } from "../types";
import { indexHierarchy, isHierarchyDescendant } from "./hierarchy";

export interface CompoundItem {
  id: string;
  kind: "node" | "group";
  title: string;
  titleMetrics?: import("../../layout/shared/group-title").GroupTitleMetrics;
  parentId: string | null;
  collapsed: boolean;
  external: boolean;
  depth: number;
  leafCount: number;
  internalEdgeCount: number;
}

export interface CompoundEdge {
  id: string;
  source: string;
  target: string;
  originalEdges: Pick<GraphEdge, "source" | "target" | "value">[];
  label: string;
}

export interface CompoundProjection {
  items: CompoundItem[];
  edges: CompoundEdge[];
  representative: Map<string, string>;
  focusGroupId: string | null;
}

/** Builds a disposable scene without introducing nodes or edges into G. */
export function projectCompoundGraph(
  doc: NormalizedDag,
  view: CompoundView,
  selectedType: TypeSelection = "",
): CompoundProjection {
  const index = indexHierarchy(doc);
  const groups = index.groups;
  const focus = view.focusGroupId && groups.has(view.focusGroupId) ? view.focusGroupId : null;
  const collapsed = new Set(view.collapsedGroupIds.filter((id) => id !== focus));
  const items = new Map<string, CompoundItem>();
  const representative = new Map<string, string>();
  const activeNodes = new Set<string>();
  const inside = (id: string) => !focus || (id !== focus && isHierarchyDescendant(index, id, focus));
  const add = (id: string, external = false): CompoundItem => {
    let item = items.get(id);
    if (item) return item;
    const isGroup = groups.has(id);
    const parent = index.parent.get(id) ?? null;
    item = {
      id,
      kind: isGroup ? "group" : "node",
      title: getNodeTitle(doc.nodes[id]) || id,
      parentId: external || parent === focus ? null : parent,
      collapsed: isGroup && (external || collapsed.has(id)),
      external,
      depth: external ? 0 : (index.depth.get(id) ?? 0) - (focus ? index.depth.get(focus)! + 1 : 0),
      leafCount: index.leafCount.get(id) ?? 1,
      internalEdgeCount: 0,
    };
    items.set(id, item);
    return item;
  };
  // A top-down traversal makes an outer collapsed ancestor win over inner ones.
  const hiddenBy = new Map<string, string>();
  for (const id of index.order) {
    if (!inside(id) || id === focus) continue;
    const parent = index.parent.get(id);
    const hidden = parent && parent !== focus ? hiddenBy.get(parent) : undefined;
    const proxy = hidden ?? (groups.has(id) && collapsed.has(id) ? id : undefined);
    if (proxy) hiddenBy.set(id, proxy);
    if (nodeMatchesType(doc, id, selectedType)) {
      activeNodes.add(id);
      const rep = proxy ?? id;
      representative.set(id, rep);
      add(rep);
      let ancestor = index.parent.get(rep);
      while (ancestor && ancestor !== focus && !items.has(ancestor)) {
        add(ancestor);
        ancestor = index.parent.get(ancestor);
      }
    }
  }
  const aggregates = new Map<string, { source: string; target: string; edges: GraphEdge[] }>();
  for (const edge of doc.edges) {
    const sourceActive = activeNodes.has(edge.source);
    const targetActive = activeNodes.has(edge.target);
    // Focus is an induced view of descendants: no external summaries or boundary edges.
    if (!sourceActive || !targetActive) continue;
    const source = representative.get(edge.source)!;
    const target = representative.get(edge.target)!;
    if (source === target) {
      items.get(source)!.internalEdgeCount++;
      continue;
    }
    // Summarize each visible direction once while retaining its underlying relationships.
    const key = edgePairKey({ source, target });
    const aggregate = aggregates.get(key) ?? { source, target, edges: [] };
    aggregate.edges.push(edge);
    aggregates.set(key, aggregate);
  }
  const edges = [...aggregates.values()].map((bucket) => ({
    id: getEdgeKey(bucket.edges[0], bucket),
    source: bucket.source,
    target: bucket.target,
    originalEdges: bucket.edges.map(({ source, target, value }) => ({ source, target, value })),
    label: bucket.edges.length > 1 ? `${bucket.edges.length} edges` : String(bucket.edges[0].value ?? ""),
  }));
  return { items: [...items.values()].sort((a, b) => a.depth - b.depth), edges, representative, focusGroupId: focus };
}
