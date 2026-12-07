# Territory geometry contract

All 186 territory records reference 177 documents, shared where identical. Dataset dates, identifiers and control types are independent of geometry. Geometry files use meaningful names plus six random characters. The runtime accepts this single format; external source GeoJSON is converted offline.

## Document

The following illustrates a partial coast joined by a local inland path. Replace the illustrative line ID and version with values from the independent index.

```json
{
  "type": "TerritoryGeometry",
  "schemaVersion": 1,
  "basemap": {"file": "../basemap/coast-index.json", "version": "SOURCE_SHA256"},
  "polygons": [{
    "outer": [
      {"type": "coast", "lineId": "coast-278-0", "from": {"segment": 3, "fraction": 0.5}, "to": {"segment": 20, "fraction": 0}, "direction": "forward", "wrap": false},
      {"type": "boundary", "interiorCoordinates": [[115, 30], [116, 31]]}
    ],
    "holes": []
  }]
}
```

`segment: 3, fraction: 0.5` means halfway from original vertex 3 to vertex 4. Addresses refer to source vertex order, never a simplified level. `reverse` reverses traversal; `wrap` crosses the closure of a closed line. A complete baseline island can use `{type: "coast", lineId, whole: true, direction: "forward"}`. It forms its own polygon, not a polity-specific basemap feature.

A boundary between coast parts inherits the preceding end and following start. `interiorCoordinates: []` is a direct connection. A ring with no coast references uses one boundary with explicit closed `coordinates`. Multiple polygons and interior holes are supported. `polygons: []` means no drawable land exists in this basemap, not that the polity had no territory. Its temporal record remains present.

## Basemap ownership

The baseline knows no polity, date, ownership or territory junction. Its existing lines are not split for polity use. Every document pins the original source hash. The independent index maps original positions to retained vertices at six levels. Partial endpoints are interpolated on the displayed baseline segment; inland endpoints follow those anchors. Missing baseline islands are omitted, never substituted from another source.

## Conversion

`scripts/territory_format.py` matches consecutive source edges to baseline paths using sampled distance, direction, path length and Hausdorff distance checks. The default candidate tolerance is 0.12 degrees, reduced to 0.005 degrees for very small source polygons. This is a conservative migration heuristic, not an ownership inference or geodetic error guarantee. Isolated ambiguous matches stay local. Resulting polygons are intersected with baseline land; degenerate fragments are removed and topology validated. Changes can be substantial for tiny islands whose source and baseline outlines differ. Pratas has no drawable polygon at the original baseline resolution.

The modern mainland was initially migrated from its detailed inland source and is now served by the same format and runtime. Hong Kong and Macao remain separate, non-overlapping records. Dates and control metadata are not changed by conversion.

Source importers publish through `scripts/territory_export.py`. Identical content reuses filenames; changed content gets a new meaningful name and suffix. Only superseded files formerly used by that dataset and no longer referenced elsewhere may be deleted. Backup source data and audits belong in an external cache directory.

## Runtime

A module Worker owns territory source loading, hashing, source/index sharing, ring assembly, GEOS inland simplification, ring orientation, and IndexedDB reads/writes. All six display levels are requested asynchronously. The main thread receives transferable packed coordinate buffers and unpacks them for D3 drawing; it never calls the geometry preparation engine. Geometry lookup on the main thread only returns already prepared results.

The main thread retains the previous coherent basemap/territory pair during zoom preparation. Date transitions retain the old regions until the entire new selection is ready. Explicit hiding applies immediately. Obsolete queued jobs are removed; active synchronous work cannot be interrupted, but its result is ignored after cancellation. Worker failures reject outstanding requests and a subsequent request creates a new Worker.

Worker document caching has a 64 MiB estimated budget, shared coast paths 16 MiB, and packed prepared geometry 32 MiB. The main-thread ready cache has a 64 MiB estimated budget. Active displayed objects and shared baseline data are additional memory. IndexedDB stores disposable prepared results; clearing it only loses cached performance.

Preparation retains the existing geometry algorithm: inland simplification, coast assembly, and orientation. This change adds no new topology repair, spatial tiling, GPU polygon rendering, or playback prefetching.
