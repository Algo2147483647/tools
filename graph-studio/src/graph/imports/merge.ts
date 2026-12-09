import { normalizeDagInput,validateNodeKey } from "../normalize";
import { serializeDag } from "../serialize";
import type { GraphEdge } from "../types";


import { createImportDecisions } from "./conflicts";
import { createFieldMerger } from "./fields";
import type { ImportAnalysis,ImportGraphDocument,ImportResolutions } from "./types";
import { equal,has,segment,set,unique } from "./values";
export type { ConflictStrategy,ImportGraphDocument,ImportResolutions } from "./types";
export function analyzeGraphImport(
  documents: ImportGraphDocument[],
  resolutions: ImportResolutions = {},
): ImportAnalysis {
  if (!documents.length) throw new Error("Select at least one graph document.");
  const parsed = documents.map((doc) => {
    try {
      return serializeDag(normalizeDagInput(doc.payload));
    } catch (error) {
      throw new Error(`${doc.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  const output = structuredClone(parsed[0]);
  if (parsed.some((doc) => (doc.diagram ?? "dag") !== (output.diagram ?? "dag"))) {
    throw new Error(
      "DAG and Sankey documents use different edge semantics. Open them separately or explicitly convert them to the same diagram type before merging.",
    );
  }
  const { conflicts, unresolved, decide } = createImportDecisions(documents, resolutions);
  const mergeObject = createFieldMerger(decide);
  for (let index = 1; index < parsed.length; index++) {
    const incoming = structuredClone(parsed[index]);
    const renameMap = new Map<string, string>();
    for (const [key, node] of Object.entries(incoming.nodes)) {
      if (!has(output.nodes, key)) {
        set(output.nodes, key, node);
        continue;
      }
      if (equal(output.nodes[key], node)) continue;
      const choice = decide(index, `/nodes/${segment(key)}`, "node", output.nodes[key], node, true, true);
      if (!choice || choice.strategy === "keep") continue;
      if (choice.strategy === "merge") mergeObject(output.nodes[key], node, index, `/nodes/${segment(key)}`);
      else {
        const name =
          choice.name?.trim() ||
          unique(`${key}__import_${index + 1}`, [...Object.keys(output.nodes), ...Object.keys(incoming.nodes)]);
        validateNodeKey(name);
        if (has(output.nodes, name) || has(incoming.nodes, name))
          throw new Error(`Node rename target "${name}" already exists.`);
        set(output.nodes, name, node);
        renameMap.set(key, name);
      }
    }
    if (incoming.hierarchy_edges !== undefined) {
      output.hierarchy_edges ??= [];
      for (const raw of incoming.hierarchy_edges) {
        const edge = {
          ...raw,
          source: renameMap.get(raw.source) ?? raw.source,
          target: renameMap.get(raw.target) ?? raw.target,
        };
        const existing = output.hierarchy_edges.findIndex((item) => item.target === edge.target);
        if (existing === -1) {
          output.hierarchy_edges.push(edge);
          continue;
        }
        const previous = output.hierarchy_edges[existing];
        if (previous.source === edge.source) continue;
        const choice = decide(
          index,
          `/hierarchy_edges/${segment(edge.target)}`,
          "edge",
          previous,
          edge,
          false,
          false,
          true,
        );
        if (choice?.strategy === "replace") output.hierarchy_edges[existing] = edge;
      }
    }
    for (const edge of incoming.edges) {
      edge.source = renameMap.get(edge.source) ?? edge.source;
      edge.target = renameMap.get(edge.target) ?? edge.target;
      const existing = output.edges.find((e) => e.source === edge.source && e.target === edge.target);
      if (!existing) {
        output.edges.push(edge);
        continue;
      }
      if (equal(existing, edge)) continue;
      const path = `/edges/${segment(edge.source)}/${segment(edge.target)}`;
      const choice = decide(index, path, "edge", existing, edge, true, false);
      if (choice?.strategy !== "merge") continue;

      const { source: _source, target: _target, ...payload } = edge;
      const attrs: Record<string, unknown> = {};
      if (existing.value !== undefined) attrs.value = existing.value;
      if (existing.metadata !== undefined) attrs.metadata = existing.metadata;
      mergeObject(attrs, payload, index, path);
      const extra = Object.fromEntries(Object.entries(attrs).filter(([k]) => k !== "value" && k !== "metadata"));
      existing.value = attrs.value as GraphEdge["value"];
      existing.metadata = attrs.metadata as GraphEdge["metadata"];
      if (Object.keys(extra).length) {
        existing.metadata ??= {};
        for (const [key, value] of Object.entries(extra))
          set(existing.metadata, unique(key, Object.keys(existing.metadata)), value);
      }
      if (existing.value === undefined) delete existing.value;
      if (existing.metadata === undefined) delete existing.metadata;
    }
    if (incoming.metadata) {
      output.metadata ??= {};
      mergeObject(output.metadata, incoming.metadata, index, "/metadata");
    }
    for (const key of ["id", "title"] as const) {
      if (incoming[key] === undefined) continue;
      if (output[key] === undefined) {
        output[key] = incoming[key];
        continue;
      }
      if (output[key] === incoming[key]) continue;
      const choice = decide(index, `/${key}`, "field", output[key], incoming[key], false, true);
      if (choice?.strategy === "rename") {
        output.metadata ??= {};
        const name = choice.name?.trim() || unique(`${key}__import_${index + 1}`, Object.keys(output.metadata));
        if (has(output.metadata, name)) throw new Error(`Metadata rename target "${name}" already exists.`);
        set(output.metadata, name, incoming[key]);
      }
    }
  }
  if (parsed.length > 1) {
    output.metadata ??= {};
    // Preserve all original document headers and metadata, even when a user chooses the existing merged value.
    const archiveKey = unique("importSources", Object.keys(output.metadata));
    set(
      output.metadata,
      archiveKey,
      parsed.map((doc, i) => ({
        file: documents[i].name,
        ...(doc.id !== undefined ? { id: doc.id } : {}),
        ...(doc.title !== undefined ? { title: doc.title } : {}),
        ...(doc.metadata !== undefined ? { metadata: doc.metadata } : {}),
        ...(doc.hierarchy_edges !== undefined ? { hierarchy_edges: doc.hierarchy_edges } : {}),
      })),
    );
  }
  return { dag: normalizeDagInput(output), conflicts, unresolved, documentCount: documents.length };
}
