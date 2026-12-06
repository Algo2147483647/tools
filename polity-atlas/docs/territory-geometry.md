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

The Worker owns source loading, hashing, source/index sharing, ring assembly and GEOS preparation. Four inland levels combine with six independent coastline levels. Coast paths are not independently simplified. Prepared output must be valid before it is sent to the renderer. Coarse chords can intersect local edges: GEOS nodes intersections and removes non-polygon remnants without altering the basemap.

The main thread retains the previous coherent layer pair during zoom preparation. Obsolete queued work is cancelled; old results cannot replace new selections. Source, coastal-path and derived caches are bounded. IndexedDB stores disposable packed display results with document, source, LOD, algorithm and selected-level identities. Clearing it loses only performance, not source data.

The migration does not guarantee fewer bytes: reference overhead and normalizing coarse historical coastlines to a richer baseline can increase document size. It establishes consistent coastal geometry and reusable computation. It does not add spatial tiling or GPU polygon rendering.
