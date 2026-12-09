# Chart Types and the Shared Data Protocol

Graph Studio provides five chart types over one graph document format. Choose a type in **Settings > Chart type**. A chart determines how data becomes geometry; the Node-link layout engine is a separate choice.

## Choosing a chart

| UI name          | Chart ID    | Positioning model                                              | Suitable data                                  | Guide                            |
| ---------------- | ----------- | -------------------------------------------------------------- | ---------------------------------------------- | -------------------------------- |
| Node-link        | `node-link` | Directed relationships arranged into layers                    | Dependencies, concepts, processes              | [Reference](charts/node-link.md) |
| Nested node-link | `compound`  | Relationships inside nested containment scopes                 | Systems, services, organizational structure    | [Reference](charts/compound.md)  |
| Sankey           | `sankey`    | Bars and bands scaled by numeric flow                          | Material, energy, traffic, allocation          | [Reference](charts/sankey.md)    |
| Timeline         | `timeline`  | Calendar or relative time with automatic event placement | Events, intervals, histories, schedules        | [Reference](charts/timeline.md)  |
| Spatial          | `spatial`   | Explicit coordinates projected onto the screen                 | Maps, point sets, multidimensional coordinates | [Reference](charts/spatial.md)   |

Switching chart type does not convert or rewrite the graph. Each type retains its own style profile. Selecting Sankey requires valid numeric flow values; labels are not converted into quantities. Node-link remembers its engine when switching away and back.

## Document envelope

The Schema panel under **Settings > Chart type** presents one continuous three-rule table. Parent fields precede their children, including Timeline clock, event-time, and relationship-anchor fields; there are no separate thematic tables. Requirement and description have independent columns, and cells remain on one line with horizontal scrolling when needed.

Its **Current JSON** view shows the current graph document, including unsaved edits, with Copy JSON and Download JSON actions. **Appearance > Schema > Current JSON** shows the current style configuration. Neither view substitutes a fixed example or stores rendered geometry.

The following is a complete graph file:

```json
{
  "id": "delivery",
  "title": "Delivery process",
  "nodes": {
    "request": { "title": "Request", "type": "Input" },
    "build": { "title": "Build", "type": "Process", "define": "Prepare the result." }
  },
  "edges": [{ "source": "request", "target": "build", "value": "starts" }]
}
```

| Path                       | Type                                    | Requirement and meaning                                                                |
| -------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------- |
| `id`, `title`              | String                                  | Optional document identity and title.                                                  |
| `metadata`                 | Object                                  | Optional document extensions, including chart hints and a style reference.             |
| `nodes`                    | Object keyed by node ID                 | Required. Empty objects are valid.                                                     |
| `nodes[id].title`          | String                                  | Optional visible title; ID remains the stable identifier.                              |
| `nodes[id].define`         | String                                  | Optional Markdown description.                                                         |
| `nodes[id].type`           | String                                  | Optional category for filtering and coloring.                                          |
| Other node fields          | JSON values                             | Preserved custom data, subject to reserved-field and chart-specific checks.            |
| `edges`                    | Array                                   | Required ordinary relationships; may be empty.                                         |
| `edges[].source`, `target` | Node IDs                                | Required, existing, distinct endpoints. Direction is significant.                      |
| `edges[].value`            | String, finite number, boolean, or null | Optional relation value.                                                                        |
| `edges[].metadata`         | Object                                  | Optional edge extensions.                                                              |
| `hierarchy_edges`          | Array of `{ source, target }`           | Optional parent-to-child membership; see [Compound](charts/compound.md).               |

Node IDs must be nonempty, have no surrounding whitespace, and contain no commas or line breaks. Use unique JSON object keys; duplicate keys may be overwritten by JSON parsing before validation can inspect them.

## Structural validation

- Unknown top-level and ordinary-edge fields are rejected. Put extensions in `metadata`.
- Relationship indexes are derived from `edges`. Node appearance overrides belong in the linked style file.
- Self-loops and duplicate directed endpoint pairs are rejected. Opposite directions are distinct pairs.
- Ordinary directed cycles are allowed. Containment cycles are not.
- Missing relation values display as `related_to`; this fallback is not written into the source file.
- Legacy node maps, array envelopes, field aliases, and the old `hierarchy` object are not accepted.
- Invalid graph structure does not replace the open document. Timeline has a deliberate exception for malformed event-time evidence: it can remain inspectable as undated data.

The [JSON Schema](../public/graph.schema.json) and runtime importer complement one another. Endpoint existence, unique pairs, containment consistency, and coordinate counts require runtime checks. Sankey checks numeric flow values and totals when the view is selected.

## Initial chart selection

On document load, linked layout settings take precedence over a linked style. When neither specifies the chart, Graph Studio uses these hints in order:

1. A `metadata.space` object selects Spatial.
2. A `metadata.timeline` object selects Timeline.
3. Nonempty `hierarchy_edges` selects Nested node-link.
4. Otherwise, Node-link is selected.

Sankey uses the same graph document as Node-link. Choose Sankey in **Settings > Chart type** or use a linked Sankey style to open directly in that view. Sankey requires a finite, nonnegative number on every edge and finite totals at every node.

## Data, styles, and view state

| Concern                                                 | Current location                                   |
| ------------------------------------------------------- | -------------------------------------------------- |
| Nodes, relationships, containment, times, coordinates   | Graph JSON                                         |
| Portable chart appearance and supported layout controls | Separate `graph-studio-style` file                 |
| Reference to a style file                               | Graph `metadata.style`, relative to the graph file |
| Appearance edits                                        | Session only; Update writes the linked style file  |
| Spatial camera and projection controls                  | Session view state                                 |
| Nested expansion and focus                              | Document-specific view preferences                 |
| Saved Arrange plans                                     | Independent JSON referenced by `metadata.layout`   |

Sankey node colors and Spatial appearance overrides belong in the style file linked by `metadata.style`.

A graph references a style through `metadata.style: "styles/delivery.style.json"`. Open the workspace folder to resolve it; opening a single file does not grant access to sibling files. See [Appearance](appearance.md) for a complete style example and failure behavior.

## Saving and export

Saving graph JSON preserves original data and metadata, not a filtered or collapsed screen projection. SVG exports the current rendered scene. Interactive HTML exports a read-only scene with pan, zoom, and node details; it does not reproduce every chart's editor, layout engine, or camera controls.

## Implementation references

[Types](../src/graph/types.ts), [normalization](../src/graph/normalize.ts), [serialization](../src/graph/serialize.ts), [chart schema shown in Settings](../src/schema/document/definition.ts), and [linked style resolution](../src/workspace/linkedStyle.ts).
