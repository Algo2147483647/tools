import assert from "node:assert/strict";
import { createLayoutConfigFile, parseLayoutConfigFile } from "../schema/layoutConfig";
import { defaultLayoutSession, layoutSessionFromConfig } from "../schema/layoutSession";
import { defineSuite, defineTest } from "./harness";

export const layoutPersistenceSuite = defineSuite("Layout configuration", [
  defineTest("configuration projection excludes all session geometry and concrete arrangement data", () => {
    const document = defaultLayoutSession();
    const settings = { orientation: "horizontal" as const, pins: { b: 800 } };
    const file = createLayoutConfigFile(document, "timeline", settings);
    assert.deepEqual(Object.keys(file).sort(), ["chartType", "format", "settings", "version"]);
    for (const key of ["geometry", "position", "plan", "basis", "scope", "fingerprint", "pins", "eventOrder"])
      assert.ok(!JSON.stringify(file).includes(key), key);
    const loaded = layoutSessionFromConfig(file);
    assert.equal(loaded.timelineView?.orientation, "horizontal");
    document.charts.compound.constraints = [
      { type: "flow-order", scopeId: null, nodeIds: ["a", "b"], strength: "soft" },
    ];
    assert.ok(!JSON.stringify(createLayoutConfigFile(document, "compound")).includes("constraints"));
    assert.throws(() => parseLayoutConfigFile({ ...file, geometry: {} }));
    assert.throws(() => parseLayoutConfigFile({ ...file, settings: { view: { pins: {} } } }));
    assert.throws(() => parseLayoutConfigFile({ ...file, settings: { view: { compactness: 2 } } }));
  }),
  defineTest("old layout formats are rejected rather than migrated", () => {
    for (const version of [1, 2, 3])
      assert.throws(() => parseLayoutConfigFile({ format: "graph-studio-layout", version, charts: {} }));
  }),
]);
