# Modern mainland geometry

The live mainland interval starting 1999-12-20 uses `public/geometries/china-mainland-oj2vsr.json`. Its inland boundary comes from the detailed archive; coastal outlines and islands use the independent Natural Earth basemap. Hong Kong and Macao remain separate, excluded territory blocks. Earlier historical intervals retain their dates and inland control boundaries, with coastal normalization applied consistently.

The pre-migration full geometry (384,308 coordinates) was backed up outside the project. It is no longer a shipped runtime asset. The source checks below describe the imported inland data, before coastline normalization.

The mainland uses the same TerritoryGeometry contract, converter and Worker as every other territory. No mainland-specific browser branch remains. Source coastal components absent from the basemap are not copied back; Hong Kong and Macao remain separate blocks. See [the geometry contract](territory-geometry.md).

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

Run `python scripts/import-mainland.py --cache PATH` to rebuild and publish the mainland record through the generic territory converter. Exact source URLs and hashes are in `scripts/mainland-sources.json`; the audit is written to the supplied external cache directory.

Attribution: geoBoundaries, Lee Beryman, OpenStreetMap contributors (ODbL); Natural Earth (public domain); Hong Kong SAR Government, Home Affairs Department and DATA.GOV.HK (boundary mask). The modern mainland derived geometry is distributed under ODbL. See THIRD_PARTY_NOTICES.md.
