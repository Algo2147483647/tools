# Layout settings and current geometry

Save layout settings beside the graph and reference them through \`metadata.layout\`. Files use \`graph-studio-layout-settings\`, version 1, with a \`chartType\` and a \`settings\` object. Use **Update current layout** in Settings to save the active chart's configuration.

| Chart | Layout settings |
| --- | --- |
| Nested node-link | Direction and connection port mode |
| Node-link | Sugiyama, BFS or Dagre |
| Timeline | Orientation, axis, tick intervals, compactness and edge routing |
| Sankey and Spatial | No separate layout settings |

On open, the application calculates the arrangement from the graph and its settings. The Layout **Schema** tab shows the current canvas dimensions, visible node positions, connection routes and group bounds. Those coordinates are separate from the layout settings file.
