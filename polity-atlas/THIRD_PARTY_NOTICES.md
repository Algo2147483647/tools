# Data attribution

## Modern Chinese mainland territory

The mainland source geometry uses full-resolution geoBoundaries CHN ADM3 (2017), attributed to geoBoundaries, Lee Beryman and OpenStreetMap contributors, under ODbL 1.0. County geometries are dissolved, other countries' Natural Earth de facto land polygons are subtracted, and separate Hong Kong/Macao footprints are excluded. No spatial simplification is applied. The live geometry references baseline Natural Earth coastlines through `public/geometries/china-mainland-oj2vsr.json` for the mainland interval starting 1999-12-20; earlier intervals retain Cliopatria geometry. The pre-migration verification copy is stored outside the project. See [mainland sources and audit](docs/mainland-data.md).

## Hong Kong and Macao territory blocks

Hong Kong district boundaries: Hong Kong SAR Government, Home Affairs Department and DATA.GOV.HK, under [DATA.GOV.HK terms](https://data.gov.hk/en/terms-and-conditions). The 18 districts are dissolved and clipped to GSHHG 2.3.7 full-resolution land polygons (Paul Wessel and Walter H. F. Smith, LGPL).

Macao: geoBoundaries CHN ADM3, source year 2017, derived from OpenStreetMap contributors and Lee Beryman; four divisions dissolved without simplification. This OSM-derived geometry is distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Source downloads, processing and hashes are documented in [SAR data sources](docs/sar-data.md). The regional masks are also subtracted from the existing Cliopatria geometries to avoid duplicate coverage.

## Republic of China control areas

The mainland-era records in `public/data/republic-of-china.json` now derive from Cliopatria / Seshat (CC BY 4.0), replacing the previous US government single-day map digitizations. Adaptations: entity regrouping, annual interval conversion, removal of duplicate detached island components, winding normalization and geometry repair. See docs/republic-of-china.md.

The island geometry is derived from the Ministry of the Interior, National Land Surveying and Mapping Center, `COUNTY_MOI_1090820` (2020-08-20), under [Open Government Data License 1.0](https://data.gov.tw/license). Changes include coordinate conversion, island regrouping, 100-metre simplification, topology cleaning, rounding and exclusion of claimed Senkaku/Diaoyu components. The modern physical coastline is reused as a template, not represented as a surveyed historical coastline. Dates were compiled separately from institutional historical sources.

Source links, archive hashes, individual dates, geographical coverage and remaining gaps are documented in [docs/republic-of-china.md](docs/republic-of-china.md). No source text or map images are bundled into the application. Source references remain outside the entity JSON schema.

## Second World War point events

The date/place facts in `public/data/world-war-ii.json` were compiled from institutional historical resources. Event names are concise factual labels; there are no copied photographs, article excerpts or third-party map assets in this event dataset. Approximate representative coordinates and the choice of events are editorial additions. The source-by-event references and identity conventions for `wartime-polities.json` are in [docs/world-war-ii.md](docs/world-war-ii.md).

## Cliopatria

`public/data/iran.json` uses seven Islamic Republic of Iran source
geometries under CC BY 4.0. Adaptations: identity/color metadata, half-open
interval conversion, clipping to the proclamation date, and carrying the final
footprint forward. See [Iran data notes](docs/iran.md).

`public/data/israel.json` derives from 14 Q801 source geometries under CC BY 4.0.
Changes include metadata, interval conversion, carrying the final shape forward,
and extraction/removal of the Sinai component to correct chronology. Unresolved
withdrawal stages remain gaps. See [Israel data notes](docs/israel.md).

`public/data/united-states.json` adapts Cliopatria (CC BY 4.0) and Natural Earth country, administrative, map-unit and populated-place data (public domain). Changes include regional partitioning, control classification, dated transfers, exclusion of Confederate-held areas, coast normalization and deduplication. Two single-day Korean occupation observations are independently traced from US Military Academy Korea map 14, with source checksums, georeferencing and US-led UN Command attribution recorded separately. The separate Confederate dataset and registration remain unchanged (Cliopatria, CC BY 4.0). Historical coverage remains incomplete. See [American polity data](docs/american-polities.md).

The historical geometry in `public/data/communist-party-of-china.json` is adapted from **Cliopatria — A geospatial database of world-wide political entities from 3400 BCE to 2024 CE**, Seshat Global History Databank. Dataset editors include Ed Chalstrey, James Bennett and Erin Mutch.

- Repository: https://github.com/Seshat-Global-History-Databank/cliopatria
- Dataset and license record: https://doi.org/10.5281/zenodo.13363121
- Research article: https://doi.org/10.1038/s41597-025-04516-9
- License: **Creative Commons Attribution 4.0 International**, https://creativecommons.org/licenses/by/4.0/
- Downloaded from the repository's `main/cliopatria.geojson.zip` on 2026-12-06 (Asia/Shanghai).
- Downloaded archive SHA-256: `20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003`.

Changes: extracted 16 records with Wikidata Q17427 or Q148, grouped them under one editorial polity, replaced source record properties with the application's minimal schema, converted inclusive annual end dates to exclusive next-year boundaries, and assigned a display color and an unspecified control category. The separate Xinjiang polygon (188 coordinate positions) was removed from the 1938–1939 record at the user's request; the remaining polygon and other source records are retained before coastal normalization. At the user’s request, the last interval beginning in 2000 now has an open end, carrying the existing geometry forward; the source still ends in 2024 and no new boundary verification is implied. Existence metadata is an editorial addition. There is no affiliation or endorsement implied. See README for uncertainties and coverage limits.

## Natural Earth

`public/basemap/coastline.geojson` supplies both land fill and coastline strokes from Natural Earth 1:10m. Downloaded on 2026-12-06 from:

- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_coastline.geojson

Feature properties not used by the renderer have been removed; the original layer's geometry coordinates have been retained. The resolution label refers to cartographic scale (1:10,000,000), not distances in metres.

The six display levels are 10 km, 5 km, 2 km, 1 km, 0.5 km and original. Mapshaper simplifies the source coastline. The renderer joins its directed rings for land fill. `coast-index.json` records original source-line identities and retained-vertex mappings, independently of polity data. Original source coordinates are not rewritten. Reproduction: `npm run build:basemap`.

Natural Earth data is public domain: https://www.naturalearthdata.com/about/terms-of-use/

This is a present-day physical coastline basemap, not a reconstruction of historical coastlines. Historical polity polygons can differ from this generalized basemap. Coastline outlines do not represent modern country borders.

## Software dependencies

React, React DOM, Three.js, React Three Fiber, D3 Geo, Zod, TypeScript, Vite and Vitest retain their respective licenses, distributed with the npm packages. Exact dependency versions are recorded in `package-lock.json`.

[Mapshaper](https://mapshaper.org/docs/reference.html) (MPL-2.0) is a development-only dependency used to generate the fine basemap; it is not bundled in the browser application.

## Deutsches Reich geometry

The replacement German reconstruction does not derive from Cliopatria or CShapes. The former German-specific imports have been superseded; licenses applying to other datasets are unchanged.

- German History in Documents and Images, German Historical Institute: expansion and December 1941 cartography (credited Military History Research Institute, revisions Gabriel Moss); 1939 German–Soviet map image credited bpk. Copyright remains with the respective rightsholders; no blanket open-data license is asserted for the historical map-derived outlines.
- US War Department, *Atlas of the World Battle Fronts*, 1945, and US Military Academy campaign maps: US federal cartographic sources. Independent registration, boundary traces, colour extraction, temporal attribution and land clipping are new transformations.
- Greek Ministry of Reconstruction / Office of Town and Country Planning, 1946 atlas, plate 15. Image credit: David Rumsey Map Collection, David Rumsey Map Center, Stanford University Libraries. See https://www.davidrumsey.com/about/copyright-and-permissions ; do not assume the collection grants a general Creative Commons license.
- French occupation-zone map reproduced in the University of Lorraine thesis, annex 9, citing Bouton, Ferguson and Faure, *Vercors*, 1994. Original cartographic rights remain with their holders.
- Natural Earth, public domain, supplies freshly retrieved generic geographic masks, not historical polity outlines. geoBoundaries gbOpen GRC ADM3 is CC BY 4.0 and supplies Greek municipality/island masks.

Original scans are not redistributed in this repository. Detailed sources, changes and limitations: `docs/deutsches-reich.md` and `docs/germany-sources.json`.

## Soviet polity control atlas

`public/data/union-of-soviet-socialist-republics.json` and its referenced geometry documents combine
Cliopatria / Seshat (CC BY 4.0), CShapes 2.0 / ETH Zurich (CC BY-NC-SA 4.0),
and Natural Earth (public domain). The CShapes-derived adaptations are distributed
under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
Original source attribution and rights are retained; this dataset must not be
described as unrestricted commercial-use CC BY data.

Changes include historical feature selection, country-mask partitioning,
exclusion of unverified foreign components, control classification, conservative
date caps, limited documented post-campaign carryovers and coastline normalization.
No source scan is redistributed. Chronological references, known gaps and pinned
source checksums are in `docs/soviet-polity.md` and `scripts/soviet-provenance.json`.

## Runtime geometry engine

GEOS-WASM 3.1.1 (GEOS 3.13.0), LGPL-3.0-or-later. The unmodified package is bundled into the territory Worker. Source and build instructions: https://github.com/chrispahm/geos-wasm ; upstream GEOS: https://github.com/libgeos/geos . Exact package versions are recorded in package-lock.json. Geometry data retains its original license independently of runtime display simplification.

## Shared coastline normalization

All shipped territories now use TerritoryGeometry documents. Coast-aligned source edges are replaced with references to the independent Natural Earth coastline, and polygons are clipped to its land coverage. Inland boundaries and record dates retain their source semantics. Ambiguous nearby control edges remain local. Small components absent from the baseline may have no displayed polygon. This adaptation does not establish survey-grade accuracy or historical shoreline reconstruction. Source licenses above continue to apply to derived territory documents; Natural Earth remains public domain.


## Independent Israel reconstruction (2026-12-08)

New Israeli geometry uses Natural Earth (public domain), OCHA/Palestinian Ministry
of Planning COD-AB (CC BY 3.0 IGO), GeoMOLG jurisdiction geometry (Palestinian
Ministry of Local Government; service does not specify a redistribution license),
and independently georeferenced historical maps from the US Department of State,
West Point, UN treaty/peacekeeping publications, Sandia and Hicham el-Achkar's
cartography presented at JHU SAIS. Gaza military-presence geometry is derived from
OCHA's October 2025 PDF map. These sources are not all covered by Natural Earth's
public-domain designation. Source images/PDFs are not bundled. Full links, methods
and limitations: [Israel reconstruction](docs/israel.md).

## Independent British reconstruction (2026-12-08)

`britain-rebuilt-*` geometries use newly obtained Natural Earth geography (public
domain), Statistik Austria municipality data adapted by Florian Perlot (CC BY
4.0), City of Vienna OGD (CC BY 4.0), BEV Austrian cadastral data via geoBoundaries
(source metadata: CC BY-SA 2.0), Geoportal Berlin district and historical wall
data, and BKG/GeoRef Germany via Opendatasoft. Vienna adaptations containing
share-alike cadastral material are distributed under CC BY-SA 4.0.

Fort geometry and town coordinates used in the German annexation map registration
are © OpenStreetMap contributors, available under the Open Database License 1.0:
https://www.openstreetmap.org/copyright . OSM-derived facility geometry retains
ODbL attribution and share-alike terms; it is not public-domain Natural Earth data.

Historical control lines were independently digitized from maps published by
the University of Manchester, SIstory, IEG-MAPS/German Historical Institute,
Università della Terza Età di Trieste, Netherlands Ministry of Defence, and the
Elten border-history walking guide. Source scans are not bundled. Source-specific
rights remain applicable; these materials are not collectively relabeled as
public domain. Attribution, URLs, checksums, methods and limits are recorded in
[British sources](docs/britain-sources.json) and [British history](docs/britain.md).
