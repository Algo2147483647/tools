import assert from "node:assert/strict";
import { normalizeDagInput } from "../graph/normalize";
import { projectCompoundGraph } from "../graph/compound/projection";
import { emptyRouting, validateRouting, type RoutingIntent } from "../layout/compound/routing/intent";
import { compileRoutingPlan } from "../layout/compound/routing/plan";
import { routeCompoundEdges } from "../layout/compound/routing/router";
import { verifyRoutingIntent } from "../layout/compound/routing/verify";
import { segmentCrossesBox } from "../layout/compound/layout-quality";
import { defineSuite, defineTest } from "./harness";

const view = { collapsedGroupIds: [], focusGroupId: null };
const nested = () =>
  normalizeDagInput({
    format: "graph-studio",
    version: 3,
    nodes: { ga: {}, gb: {}, a: {}, b: {} },
    edges: [{ id: "ab", source: "a", target: "b" }],
    hierarchy_edges: [
      { id: "ha", source: "ga", target: "a" },
      { id: "hb", source: "gb", target: "b" },
    ],
  });
const nestedBoxes = () =>
  new Map([
    ["ga", { x: 50, y: 50, width: 240, height: 300 }],
    ["gb", { x: 450, y: 50, width: 240, height: 300 }],
    ["a", { x: 100, y: 140, width: 100, height: 60 }],
    ["b", { x: 500, y: 210, width: 100, height: 60 }],
  ]);
const bounds = { x: 0, y: 0, width: 800, height: 450 };
const gates = (id: string): RoutingIntent => ({
  channels: [],
  ports: [],
  gateways: [
    { id: "out", regionId: "ga", side: "east", edgeIds: [id], order: "opposite-end", strength: "required" },
    { id: "in", regionId: "gb", side: "west", edgeIds: [id], order: "opposite-end", strength: "required" },
  ],
});

export const compoundRoutingIntentSuite = defineSuite("Compound routing intent", [
  defineTest("required gateways and channels are traversed in order without entering cards", () => {
    const projection = projectCompoundGraph(nested(), view),
      id = projection.edges[0].id,
      boxes = nestedBoxes(),
      intent = gates(id);
    intent.channels.push({
      id: "middle",
      scopeId: null,
      location: { type: "between", regions: ["ga", "gb"] },
      edgeIds: [id],
      strength: "required",
    });
    const before = structuredClone(boxes);
    const result = routeCompoundEdges(projection, boxes, bounds, false, { intent });
    assert.equal(result.routes.size, 1);
    assert.deepEqual(verifyRoutingIntent(projection, boxes, result.routes, bounds, intent, "distributed"), []);
    for (const route of result.routes.values())
      for (let i = 1; i < route.points.length; i++)
        for (const id of ["a", "b"])
          assert.ok(!segmentCrossesBox(route.points[i - 1], route.points[i], boxes.get(id)!));
    assert.deepEqual(boxes, before);
  }),
  defineTest("explicit north gateways cross the boundary without cutting through title text", () => {
    const projection = projectCompoundGraph(nested(), view),
      id = projection.edges[0].id,
      boxes = nestedBoxes(),
      intent = gates(id);
    intent.gateways[0].side = "north";
    const result = routeCompoundEdges(projection, boxes, bounds, false, { intent });
    assert.deepEqual(verifyRoutingIntent(projection, boxes, result.routes, bounds, intent, "distributed"), []);
  }),
  defineTest("insufficient required channel capacity and unrelated gateway references fail explicitly", () => {
    const projection = projectCompoundGraph(nested(), view),
      id = projection.edges[0].id,
      boxes = nestedBoxes(),
      intent = gates(id);
    boxes.get("gb")!.x = 300;
    intent.channels.push({
      id: "tight",
      scopeId: null,
      location: { type: "between", regions: ["ga", "gb"] },
      edgeIds: [id],
      strength: "required",
    });
    assert.throws(() => compileRoutingPlan(projection, boxes, bounds, intent), /channel-capacity/);
    intent.channels[0].strength = "preferred";
    assert.ok(compileRoutingPlan(projection, boxes, bounds, intent).issues.some((i) => i.kind === "channel-capacity"));
    intent.gateways[0].edgeIds = ["missing"];
    assert.throws(() => validateRouting(projection, intent), /boundary/);
  }),
  defineTest("required midpoint ports have no edge capacity limit", () => {
    const ids = Array.from({ length: 24 }, (_, i) => `n${i}`);
    const dag = normalizeDagInput({
      format: "graph-studio",
      version: 3,
      nodes: Object.fromEntries(["hub", ...ids].map((id) => [id, {}])),
      edges: ids.map((target) => ({ id: target, source: "hub", target })),
    });
    const projection = projectCompoundGraph(dag, view);
    const boxes = new Map(
      projection.items.map((item, i) => [item.id, { x: i ? 400 : 80, y: 80 + i * 120, width: 160, height: 100 }]),
    );
    const intent = emptyRouting();
    intent.ports = [
      {
        nodeId: "hub",
        side: "east",
        order: "opposite-end",
        strength: "required",
        ends: projection.edges.map((e) => ({ edgeId: e.id, end: "source" })),
      },
    ];
    const plan = compileRoutingPlan(projection, boxes, { x: 0, y: 0, width: 800, height: 3200 }, intent);
    assert.equal(plan.endpoints.size, 24);
    assert.equal(new Set([...plan.endpoints.values()].map((e) => JSON.stringify(e.source.point))).size, 1);
    assert.ok(!plan.issues.some((issue) => issue.kind === "port-congestion"));
  }),
  defineTest("joint midpoint allocation permits reuse and is independent of edge input order", () => {
    const dag = normalizeDagInput({
      format: "graph-studio",
      version: 3,
      nodes: { s: {}, a: {}, b: {}, c: {} },
      edges: ["a", "b", "c"].map((target) => ({ id: target, source: "s", target })),
    });
    const projection = projectCompoundGraph(dag, view),
      boxes = new Map([
        ["s", { x: 80, y: 200, width: 160, height: 100 }],
        ...["a", "b", "c"].map((id, i) => [id, { x: 500, y: 80 + i * 150, width: 160, height: 100 }] as const),
      ]);
    const plan = compileRoutingPlan(projection, boxes, { ...bounds, height: 600 });
    const reversed = compileRoutingPlan({ ...projection, edges: [...projection.edges].reverse() }, boxes, {
      ...bounds,
      height: 600,
    });
    const ys = projection.edges.map((e) => plan.endpoints.get(e.id)!.source.point.y);
    assert.equal(new Set(ys).size, 1);
    assert.deepEqual(
      ys,
      [...ys].sort((a, b) => a - b),
    );
    for (const e of projection.edges) assert.deepEqual(plan.endpoints.get(e.id), reversed.endpoints.get(e.id));
    const routes = routeCompoundEdges(projection, boxes, { ...bounds, height: 600 }, false, { intent: emptyRouting() });
    assert.equal(new Set([...routes.routes.values()].map((r) => JSON.stringify(r.points[0]))).size, 1);
  }),
]);
