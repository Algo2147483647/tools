import type { NormalizedDag } from "../types";

/** Timeline is a view over v3 graph data; it does not change edge semantics. */
export function isTimelineDocument(dag: Pick<NormalizedDag, "metadata">): boolean {
  const timeline = dag.metadata?.timeline;
  return Boolean(timeline && typeof timeline === "object" && !Array.isArray(timeline));
}
