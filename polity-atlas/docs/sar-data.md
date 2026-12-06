# Hong Kong and Macao territory blocks

Both records belong to the existing CPC polity, in its existing JSON. Hong Kong starts on 1997-07-01; Macao starts on 1999-12-20. Both have open ends. Other territory geometries exclude the SAR footprints. No additional polity or UI labels are introduced.

## Sources and processing

- Hong Kong: [Home Affairs Department district boundaries](https://www.had.gov.hk/psi/hong-kong-administrative-boundaries/hksar_18_district_boundary.json), all 18 districts dissolved. Source attribution: Hong Kong SAR Government, Home Affairs Department and DATA.GOV.HK. [Terms](https://data.gov.hk/en/terms-and-conditions).
- Hong Kong land mask: [GSHHG 2.3.7 full-resolution Level 1 polygons](https://github.com/GenericMappingTools/gshhg-gmt/releases/download/2.3.7/gshhg-shp-2.3.7.zip), LGPL. Used to exclude sea from the district boundaries.
- Macao: four OSM-derived divisions in [geoBoundaries CHN ADM3](https://www.geoboundaries.org/api/current/gbOpen/CHN/ADM3/), source year 2017, ODbL. The full-resolution polygons are dissolved without simplification. Attribution: geoBoundaries, Lee Beryman, OpenStreetMap contributors. [OSM license](https://www.openstreetmap.org/copyright).

The OSM-derived Macao geometry remains available in the distributed JSON under ODbL. Other source components retain their respective licenses.

Rebuild using `python scripts/import-sar.py --cache PATH`, with source files named `hk-districts.json`, `chn-adm3.geojson` and `gshhg.zip`. File hashes and resulting geodesic areas are in `scripts/sar-sources.json`. Geometry stays embedded in the polity JSON; source metadata stays outside the runtime schema.

The direct Overpass endpoint was unavailable during import; the released geoBoundaries OSM extract supplies Macao instead. The mainland uses restored Cliopatria data; the audited ADM3 geometry is kept separately as described in [mainland-data.md](mainland-data.md).
