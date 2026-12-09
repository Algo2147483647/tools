import { getNodeTitle } from "../../graph/accessors";
import type { StudioViewProps } from "../studio/types";
import type { CompoundLayoutData } from "../../graph/compound/layoutData";
import type { LayoutDirection } from "../../layout/compound/layout-plan";
import LayoutRules from "../ui/LayoutRules";

export default function CompoundLayoutPanel({
  session: { state, dispatch },
  scope,
}: {
  session: StudioViewProps["session"];
  scope: string | null;
}) {
  const data = state.layoutSession.data;
  const settings = data.charts.compound;
  const { direction, portMode } = settings;
  function change(patch: Partial<CompoundLayoutData>) {
    dispatch({
      type: "layoutSessionChanged",
      generation: state.document.generation,
      data: { ...data, charts: { ...data.charts, compound: { ...settings, ...patch } } },
    });
  }
  return (
    <section className="chart-layout-controls nested-layout-controls" aria-label="Nested layout">
      <LayoutRules
        rows={[
          {
            label: "Scope",
            value: <strong>{scope ? getNodeTitle(state.dag?.nodes[scope] ?? {}) || scope : "Entire graph"}</strong>,
          },
          {
            label: "Connection ports",
            value: (
              <select
                className="studio-field"
                aria-label="Connection ports"
                value={portMode}
                onChange={(e) => change({ portMode: e.target.value as "distributed" | "midpoints" })}
              >
                <option value="distributed">Distributed (reduce overlap)</option>
                <option value="midpoints">Side midpoints</option>
              </select>
            ),
          },
          {
            label: "Direction",
            value: (
              <select
                className="studio-field"
                aria-label="Layout direction"
                value={direction}
                onChange={(e) =>
                  change({
                    direction: e.target.value as LayoutDirection,
                    constraints: settings.constraints.filter(
                      (constraint) => constraint.type !== "direction" || constraint.scopeId !== scope,
                    ),
                  })
                }
              >
                <option value="AUTO">Automatic</option>
                <option value="RIGHT">Left to right</option>
                <option value="DOWN">Top to bottom</option>
              </select>
            ),
          },
        ]}
      />
    </section>
  );
}
