# Nested Node-link

Nested node-link uses chart ID `compound`. It combines ordinary relationships with independent containment over the same node collection. A group is an ordinary node that has children; it can also participate in relationships.

Use this chart for architecture diagrams, nested systems, teams, or any graph where containment and connectivity carry different meanings.

## Data protocol

Use the [shared v3 envelope](../chart-types.md) and add `hierarchy_edges`:

```json
{
  "format": "graph-studio",
  "version": 3,
  "nodes": {
    "platform": { "title": "Platform", "type": "System" },
    "api": { "title": "API", "type": "Service" },
    "worker": { "title": "Worker", "type": "Service" },
    "database": { "title": "Database", "type": "Storage" }
  },
  "hierarchy_edges": [
    { "id": "platform-api", "source": "platform", "target": "api" },
    { "id": "platform-worker", "source": "platform", "target": "worker" }
  ],
  "edges": [
    { "id": "api-worker", "source": "api", "target": "worker", "value": "dispatches" },
    { "id": "worker-database", "source": "worker", "target": "database", "value": "writes" },
    { "id": "platform-database", "source": "platform", "target": "database", "value": "owns access" }
  ]
}
```

| Membership field        | Rule                                                      |
| ----------------------- | --------------------------------------------------------- |
| `hierarchy_edges[].id`  | Required string, unique within the membership collection. |
| `source`                | Existing parent node ID.                                  |
| `target`                | Existing direct child node ID.                            |
| Other membership fields | Not accepted.                                             |

Each child has at most one parent. Missing endpoints, self-containment, duplicate membership IDs, multiple parents, and containment cycles are rejected. Nodes without parents belong to an implicit root. The old `hierarchy` object is rejected.

Ordinary edges can cross group boundaries or connect a group to its descendant. Ordinary cycles remain valid. Membership is not an ordinary incoming/outgoing relationship and does not imply a dependency.

## Expanded, collapsed, and focused views

An expanded group draws a container around its visible descendants. A collapsed group draws a card representing the group and its hidden descendants. Edges are projected onto visible representatives and aggregated by directed endpoint pair while retaining their underlying edge IDs and values. Internal relationships remain in the document and can contribute to group statistics.

Entering a group shows only its descendants and relationships between them. Outside nodes, boundary relationships and relationships attached to the focused container itself are hidden. Type filtering retains ancestor containers needed to represent visible members. Collapse and focus are view preferences, not membership edits.

Hover the four-point star in the upper-right corner to expand the icon-only **Workspace files**, **Console** and **Settings** controls in place (click or press Enter on touch/keyboard). Right-click once on the canvas or a node to open Console. Back, Up, All and zoom controls appear only inside the **Workbench** tab. Its **Workbench** tab shows view counts, graph-specific actions and shared Type filters in borderless responsive sections. Save, Undo and Redo live in the Settings header; the folder icon in the same upper-right capsule toggles the explorer. In Nested mode, it opens a hierarchy tree with inline expand/collapse controls and a separate enter button. **Expand all** and **Collapse all** affect the current scope; breadcrumbs return directly to any ancestor. Membership editing is available through **Edit membership**. Algorithms and layout settings are available only in **Settings → Layout**.

All chart workbenches provide searchable Type filters, **Single** / **Multiple** selection, **Include selected** / **Exclude selected**, and (in multiple mode) select all, clear and invert actions. Multiple inclusion matches any selected type. Exclusion keeps untyped nodes. **Show all types** disables filtering; clearing an active inclusion shows no nodes. Filters do not edit source data. Timeline and Spatial add their time and camera controls respectively.

Expansion and focus are saved in browser local storage for each document, independently of opening sessions. Reopening through a stable file/workspace identity restores them; file-input imports without a handle match by original filename and content fingerprint. Identical imports share this view preference; changed import contents start a new cache entry. Deleted groups are discarded when restoring. Returning to a parent preserves current expansion choices. Clearing browser site data resets these preferences; if storage is blocked, the view remains usable for the current session.

## Layout and routing

Layout proceeds from inner scopes outward. Each scope arranges its immediate children using their actual rectangles, then supplies its size to the containing scope. Cross-boundary relationships contribute ordering at their common scope. Cycles are handled without reversing the source document's edges.

Routing occurs after node and container placement. Orthogonal routes avoid cards and unrelated containers; labels may require additional routing space. A parent can be a real edge endpoint, so container boundaries and ordinary card geometry must remain distinct.

## Independent Layout protocol

Settings files use `graph-studio-layout-settings` version 1. The association is the graph's `metadata.layout` string, for example `"layout": "layouts/process.layout.json"`. Paths resolve relative to the graph, inside the opened workspace. An absent association uses built-in defaults and does not search neighboring files. A missing or invalid referenced file shows a notice and uses defaults. Open the containing workspace to resolve files; standalone browser file access cannot read siblings.

```json
{
  "format": "graph-studio-layout-settings",
  "version": 1,
  "chartType": "compound",
  "settings": {
    "method": "automatic",
    "direction": "DOWN",
    "portMode": "distributed"
  }
}
```

`method` is `automatic`, and direction is `AUTO`, `RIGHT` or `DOWN`. At most 500 declarative constraints are supported: `direction` with nullable `scopeId`; `flow-order` with `scopeId` and at least two sibling `nodeIds`; `prefer-outer-route` with `edgeId`; and `port-side` with `edgeId`, `end` and `side`. All use `strength: "soft"`. Flow order adds precedence between the named siblings and may leave other siblings unlisted. Real relationships remain part of placement and routing, including branches and feedback. Outer routing prefers a nearby corridor only when its detour is bounded; it does not force a canvas-wide loop.

Chart configuration is independent of graph data. `metadata.layout` links a chart-specific settings JSON. **Update current layout**, beside the title, saves only method, direction and port mode. No positions, routing plans or geometry are persisted. Retired file formats are rejected. A new association is saved through normal graph Save.

The automatic layout reuses a matching cached result or computes the current visible layout. Distributed ports allow boundary positions to reduce overlap; midpoint mode restricts attachments to four side centers.

See [Layout protocols](../layout-schema.md) for the configuration file and current layout.

## Editing semantics

- Grouping creates a parent node and membership edges.
- Moving a member updates containment without changing ordinary relationships.
- Renaming a node updates references in both edge collections.
- Ungrouping promotes direct children to the former parent's parent; the former parent node and its ordinary relationships remain.
- Deleting a node removes its incident ordinary and membership edges. Its children survive as roots.
- Expanding, collapsing, entering, and switching chart type do not modify containment.

Structural edits use graph undo/redo. Appearance changes have their own history.

## Appearance and export

Ordinary cards, collapsed cards, expanded frames, and group titles are distinct visual elements. `nodeCornerRadius` applies to cards; it is not a general expanded-frame radius. Group borders and statistics have dedicated display flags. See [Nested node-link appearance](../appearance/compound.md).

Graph JSON preserves all members and original relationships. SVG and interactive HTML capture the visible projection. Expand groups before exporting if their individual members must be included; the offline HTML snapshot cannot expand a collapsed group.

Implementation: [containment projection](../../src/graph/compound/projection.ts), [Layout protocol](../../src/schema/layoutResult.ts), [graph types](../../src/graph/types.ts), [stage rendering](../../src/components/canvas/GraphStage.tsx).
