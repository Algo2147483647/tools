import assert from "node:assert/strict";
import { normalizeDagInput } from "../graph/normalize";
import { routingHotspots } from "../layout/compound/diagnostics";
import { layoutFixture } from "./compoundLayout.test";
import { defineSuite, defineTest } from "./harness";

export const layoutWorkflowSuite = defineSuite("Compound routing diagnostics", [
  defineTest("routing diagnostics identify original edges, crowded ports and unrelated containers", async () => {
    const dag = normalizeDagInput({
      format: "graph-studio",
      version: 3,
      nodes: { a: {}, b: {}, c: {}, d: {}, g: {}, x: {} },
      edges: [
        { id: "ab", source: "a", target: "b" },
        { id: "ac", source: "a", target: "c" },
        { id: "ad", source: "a", target: "d" },
      ],
      hierarchy_edges: [{ id: "gx", source: "g", target: "x" }],
    });
    const problem = (await layoutFixture(dag)).compoundLayout!;
    problem.baseline.boxes.g = { x: 40, y: 40, width: 100, height: 100 };
    const paths = [
      [
        { x: 0, y: 100 },
        { x: 200, y: 100 },
      ],
      [
        { x: 0, y: 100 },
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 200 },
      ],
      [
        { x: 0, y: 100 },
        { x: 180, y: 100 },
      ],
    ];
    problem.projection.edges.forEach((edge, i) => {
      problem.baseline.routes[edge.id] = { ...problem.baseline.routes[edge.id], points: paths[i] };
    });
    const issues = routingHotspots(problem);
    assert.ok(issues.crossings.some((issue) => issue.edgeIds.includes("ab") && issue.edgeIds.includes("ac")));
    assert.ok(issues.sharedRuns.some((issue) => issue.edgeIds.includes("ad")));
    assert.ok(issues.crowdedPorts.some((issue) => issue.nodeId === "a"));
    assert.ok(issues.containerPassages.some((issue) => issue.groupId === "g"));
  }),
]);
