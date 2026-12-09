# Sankey

Sankey displays quantities as bands between vertical bars. Band thickness uses one shared linear scale. Use it for flows whose numeric values have a consistent interpretation, such as energy, material throughput, or allocations.

## Data protocol

Sankey uses the [same graph document as Node-link](../chart-types.md). Choose Sankey in **Settings > Chart type**. A linked Sankey style can select it when the graph opens.

```json
{
  "metadata": { "style": "sankey.style.json" },
  "nodes": {
    "supply": { "title": "Supply" },
    "process": { "title": "Process" },
    "product": { "title": "Product" },
    "loss": { "title": "Loss" }
  },
  "edges": [
    { "source": "supply", "target": "process", "value": 100 },
    { "source": "process", "target": "product", "value": 80 },
    { "source": "process", "target": "loss", "value": 20 }
  ]
}
```

| Path                        | Type                | Meaning                                                |
| --------------------------- | ------------------- | ------------------------------------------------------ |
| `edges[].value`             | Finite number >= 0  | Quantity required by the Sankey view.                  |
| `edges[].metadata.label`    | String              | Optional label associated with the displayed quantity. |
| `edges[].metadata.feedback` | Boolean             | `true` explicitly requests return-flow routing.        |

Sankey is available when every edge has a finite, nonnegative numeric value and each node has finite incoming and outgoing totals. A graph with labels or missing values still opens in Node-link. If data edits make an active Sankey view unavailable, Graph Studio switches to Node-link.

## How to read quantities

Bar height uses the larger incoming or outgoing total. Unequal totals can produce a balance notice; Graph Studio does not silently normalize the numbers. Band width represents quantity, not a configurable decorative stroke width.

Zero-value edges remain in JSON but have no visible band. Nodes without positive flow appear with zero markers rather than invented minimum throughput. A filter or branch focus recalculates quantities and scale for the visible subgraph, so widths from different filtered views should not be compared as if their scales were identical.

## Cycles and returns

Feedback bands route in lanes below the main diagram and show their direction. Explicit `metadata.feedback: true` marks a recycling link; otherwise feedback detection identifies links that need return routing. All flows, including returns, contribute to totals and use the same quantity scale.

Return routing does not change endpoints, quantities, or edge direction. A cycle does not imply conservation: verify that units and balances match the intended model.

## Filtering and editing

Type filtering keeps original edges between visible endpoints. It does not invent replacement flow through hidden nodes. Numeric flow editing supports ordinary graph transactions and undo/redo. New Sankey relationships default to quantity `1`; invalid edits are rejected.

Set optional node colors in `style.sankey.nodes` in the style file linked by `metadata.style`. Each entry contains the node `id` and a six-digit hex `color` for the bar and its outgoing bands. Nodes without overrides use the category palette. See [Sankey appearance](../appearance/sankey.md).

## Persistence and limits

The graph stores quantities. The linked style stores node colors, bar width, and other appearance settings. SVG captures the current computed flow geometry; changing CSS stroke width in an exported SVG would break the quantitative representation.

Flow layout is automatic; BFS, Sugiyama, and Dagre are Node-link choices. Edges are aggregated quantities, so a single chart should use compatible units. Mixing units can produce a technically valid file with a misleading visual scale.

Implementation: [flow validation and feedback detection](../../src/graph/sankey.ts), [Sankey layout](../../src/layout/sankey/layout.ts), [edge renderer](../../src/components/canvas/GraphEdge.tsx).
