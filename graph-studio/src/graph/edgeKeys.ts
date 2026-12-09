import type { EdgeEndpoints } from "./types";

const keys = new WeakMap<EdgeEndpoints, { code: string; key: string }>();

/** Identifies an edge in memory without adding fields to the graph document. */
export function getEdgeKey(edge: EdgeEndpoints, visible: EdgeEndpoints = edge): string {
  let identity = keys.get(edge);
  if (identity === undefined) {
    const code = Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(36)).join("-");
    identity = { code, key: JSON.stringify([edge.source, edge.target, code]) };
    keys.set(edge, identity);
  }
  return visible.source === edge.source && visible.target === edge.target
    ? identity.key
    : JSON.stringify([visible.source, visible.target, identity.code]);
}

export function edgePairKey({ source, target }: EdgeEndpoints): string {
  return JSON.stringify([source, target]);
}
