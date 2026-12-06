# Modern mainland geometry

The full corrected geometry is now loaded from `public/geometries/communist-party-of-china-cpc-mainland-1999-12-20-to-present-4w3lch.geojson`, referenced by the mainland interval starting 1999-12-20. Earlier historical intervals remain unchanged except for closing the preceding interval at that date. Hong Kong and Macao remain separate territory records. `archives/mainland-adm3.geojson` is retained as the original archive. The live file contains the same 384,308 coordinates, 316 polygon components and 87 holes; display simplification happens in a Worker and does not alter this file.

## Data and processing

- geoBoundaries CHN ADM3, full-resolution GeoJSON, source year 2017, sourced from Lee Beryman / OpenStreetMap contributors; ODbL 1.0. The pinned download contains 2,864 features, although API metadata reports 2,867. The audit uses the actual downloaded file, not that metadata count.
- Dissolve county boundaries, preserving islands and interior rings. No spatial simplification is applied.
- Subtract other countries' land polygons using Natural Earth default de facto Admin 0 boundaries. This corrects source coverage of foreign-controlled border regions, including Itanagar and Tawang. The corrected boundary segments inherit Natural Earth's resolution; the source coast is not clipped to Natural Earth's coarser China coastline.
- Exclude Hong Kong's official administrative footprint and the separately stored SAR polygons to avoid overlap.
- Normalize polygon winding and validate the resulting geometry.

## Completeness checks

All 31 mainland provincial-level capital sample points are covered. Taipei, Kinmen, Matsu, Penghu, Itanagar, Tawang, Ulaanbaatar, Hong Kong and Macao sample points are excluded from the mainland block. Offshore sample points are excluded. SAR polygons have no positive-area intersection with the result.

The raw dissolved source has 321 components, 87 interior rings and 431,155 coordinates. Its largest interior hole is about 3 square kilometres. A larger difference from Natural Earth around 132.563 E, 45.251 N lies inside a GSHHG Level 2 lake polygon; it is not evidence of a missing county. These checks establish usable map coverage, not survey-grade accuracy of every boundary segment or completeness of every small offshore island.

## Reproduction and license

Run `python scripts/import-mainland.py --cache PATH` to rebuild the archive only. Exact source URLs and SHA-256 hashes are in `scripts/mainland-sources.json`; audit results are in `scripts/mainland-audit.json`. The script does not replace the live polity JSON.

Attribution: geoBoundaries, Lee Beryman, OpenStreetMap contributors (ODbL); Natural Earth (public domain); Hong Kong SAR Government, Home Affairs Department and DATA.GOV.HK (boundary mask). The modern mainland derived geometry is distributed under ODbL. See THIRD_PARTY_NOTICES.md.
