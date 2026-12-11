# Graph

## Chart Types

| UI name            | Positioning model                                        | Suitable data                                  |
| ------------------ | -------------------------------------------------------- | ---------------------------------------------- |
| Nodes-Edges        | Directed relationships arranged into layers              | Dependencies, concepts, processes              |
| Nested Nodes-Edges | Relationships inside nested containment scopes           | Systems, services, organizational structure    |
| Timeline           | Calendar or relative time with automatic event placement | Events, intervals, histories, schedules        |
| Spatial            | Explicit coordinates projected onto the screen           | Maps, point sets, multidimensional coordinates |


## Data Protocol

### Graph Project

| Field                           | Type                               |
| :------------------------------ | :--------------------------------- |
| id                            | string                           |
| title                         | string                           |
| metadata                      | object                           |
| graphs | object |
| graphs[id] | object |
| graphs[id].graph | string |
| graphs[id].style | string |
| graphs[id].layout | string |


### Nodes-Edges

| Field                 | Type                               |
| :-------------------- | :--------------------------------- |
| nodes          | object                           |
| nodes[id]      | object                           |
| nodes[id].title     | string                           |
| nodes[id].define    | string                           |
| nodes[id].type      | string                           |
| edges          | array                            |
| edges[]        | object                           |
| edges[].source | string                           |
| edges[].target | string                           |
| edges[].value       | string \|number \| bool |

### Nested Nodes-Edges

| Field                           | Type                               |
| :------------------------------ | :--------------------------------- |
| nodes                    | object                           |
| nodes[id]                | object                           |
| nodes[id].title               | string                           |
| nodes[id].define              | string                           |
| nodes[id].type                | string                           |
| edges                    | array                            |
| edges[]                  | object                           |
| edges[].source           | string                           |
| edges[].target           | string                           |
| edges[].value                 | string \| number \| bool |
| hierarchy_edges               | array                            |
| hierarchy_edges[]        | object                           |
| hierarchy_edges[].source | string                           |
| hierarchy_edges[].target | string                           |

### Timeline

| Field | Type |
| :---- | :--- |
| nodes | object |
| nodes[id].title               | string                           |
| nodes[id].define              | string                           |
| nodes[id].type                | string                           |
| nodes[id].time | { at } \| { start, end } |
| nodes[id].time.at | string \| number |
| nodes[id].time.start | string \| number |
| nodes[id].time.end | string \| number \| null |
| nodes[id].space | integer ≥ 1 |
| edges                    | array                            |
| edges[]                  | object                           |
| edges[].source           | string                           |
| edges[].target           | string                           |
| edges[].value                 | string \| number \| bool |
| edges[].timeline | object |
| edges[].timeline.kind | sequence \| dependency \| reference \| rendezvous \| part-of |
| edges[].timeline.source_time | string \| number |
| edges[].timeline.target_time | string \| number |

### Spatial

| Field | Type |
| :---- | :--- |
| nodes | object |
| nodes[id] | object |
| nodes[id].title | string |
| nodes[id].define | string |
| nodes[id].type | string |
| nodes[id].space | object |
| edges | array |
| edges[] | object |
| edges[].source | string |
| edges[].target | string |
| edges[].value | string \| number \| boolean |

