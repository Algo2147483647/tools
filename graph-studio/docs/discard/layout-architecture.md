# Layout architecture

Graph Studio separates projection and measurement, mode-specific solving, accepted geometry, scene painting, and camera state. Opening a console or changing a tab is not a layout input. Palette changes paint existing geometry. Spatial orientation updates projection without rebuilding its static coordinate model.

| Module                            | Ownership                                                                                          |
| --------------------------------- | -------------------------------------------------------------------------------------------------- |
| `layout/compound/prepare.ts`      | Visible hierarchy, measured cards, group titles, labels, semantic problem; no placement or routing |
| `layout/compound/solve.ts`        | Automatic placement and routing                             |
| `layout/compound/scene.ts`        | Accepted geometry and measured content to render data                                              |
| `layout/runtime/`                 | Bounded session cache and cancellable request identities                                           |
| `app/layout/useCompoundLayout.ts` | Committed result, pending job, scope isolation and restoration before solving                      |
| `layout/node-link/`               | Measurement, algorithm dispatch, positioning and scene assembly                                    |
| `layout/timeline/`                | Time-axis preparation, event arrangement, label/routing rules and filtered projection              |
| `layout/spatial/model.ts`         | Source coordinate conversion, selected axes, center and fixed bounds                               |
| `layout/spatial/project.ts`       | Camera projection, depth visibility, guides and labels                                             |
| `render/scene/paint.ts`           | Palette and paint-only Timeline settings without changing coordinates                              |
| `viewport/useGraphZoom.ts`        | One camera owner and one viewport size observer                                                    |
| `viewport/camera/`                | Quaternion/trackball mathematics and versioned browser camera storage                              |

## Execution and invalidation

Compound preparation is synchronous and has no baseline geometry. An automatic request sends only serializable measurements and the problem to one Worker. The existing hierarchy optimizer and routing search remain inside that explicit solve. A matching session cache entry bypasses the Worker. The result is installed atomically; pending work never clears a same-scope valid picture. Document or visible-scope changes cannot display the previous scope as current. Abort terminates the Worker; request identity also rejects late completion, including an A → B → A switch.


Flat charts cache their prepared input and measured geometry before algorithm execution. Node-link measurement owns a private appearance copy. Cached geometry refreshes fitted text when font metrics change without changing measured boxes. Sankey rejects invalid flow inputs explicitly instead of selecting another chart algorithm. Timeline retains its time-axis and readapt semantics; paint-only settings are excluded from its solver input.

The graph font subscription observes actual metrics of selected graph fonts. Unrelated font families do not invalidate measurement. Relevant events whose glyph metrics are unchanged do not publish an update. A palette never belongs in `StageAppearance` or a geometry cache key.

## Camera and persistence

The camera controller owns scale and translation. SVG data attributes mirror applied state for drawing and inspection; they are not read as camera state. The browser's scroll event is an input to the same controller. Scene replacement preserves the camera in the same scope. First opening fits when no saved camera exists; Fit is an explicit user action. Scope navigation restores a matching view. One stable ResizeObserver compares real viewport metrics before applying an update.

Spatial camera orientation is a normalized quaternion `[x,y,z,w]`. Pointer movement maps to a virtual trackball, including roll near the rim; there is no Euler conversion or pitch clamp. Source latitude validation is unchanged. Planar maps retain pan/zoom behavior. Coordinate conversion and fixed bounds are reused across rotation, labels, grid and projection changes.

Graph files contain only the `metadata.layout` association. `schema/layoutConfig.ts` accepts the current settings file format only. Retired layout versions and embedded geometry are rejected; no migration or fallback reader is shipped. `schema/layoutSession.ts` contains undoable configuration. Browser storage remembers Nested expansion, spatial view and scope cameras using versioned keys and durable file/import identities. Runtime caches and pending jobs are not persisted in graph files or undo history.

## Regression checks
