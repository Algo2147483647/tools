# Data attribution

## Republic of China control areas

The three mainland observations in `public/data/republic-of-china.json` are digitized derivatives of US government **North China: Areas of Politico-Military Control** maps dated 1946-08-01 (10468), 1946-11-11 (10554), and 1947-08-15 (10742). Original maps credit the Department of State; scans are supplied by NARA through DPLA / Wikimedia Commons from the CIA cartographic collection. These maps are public domain in the United States. Changes include georeferencing, extracting solid green areas, excluding mixed-control and point-only evidence, simplifying and repairing polygons, and assigning dated observation intervals. These derivatives are partial, generalized historical assessments, not official or complete borders.

The island geometry is derived from the Ministry of the Interior, National Land Surveying and Mapping Center, `COUNTY_MOI_1090820` (2020-08-20), under [Open Government Data License 1.0](https://data.gov.tw/license). Changes include coordinate conversion, island regrouping, 100-metre simplification, topology cleaning, rounding and exclusion of claimed Senkaku/Diaoyu components. The modern physical coastline is reused as a template, not represented as a surveyed historical coastline. Dates were compiled separately from institutional historical sources.

Source links, archive hashes, individual dates, geographical coverage and remaining gaps are documented in [docs/republic-of-china.md](docs/republic-of-china.md). No source text or map images are bundled into the application. Source references remain outside the entity JSON schema.

## Second World War point events

The date/place facts in `public/data/world-war-ii.json` were compiled from institutional historical resources. Event names are concise factual labels; there are no copied photographs, article excerpts or third-party map assets in this event dataset. Approximate representative coordinates and the choice of events are editorial additions. The source-by-event references and identity conventions for `wartime-polities.json` are in [docs/world-war-ii.md](docs/world-war-ii.md).

## Cliopatria

The historical geometry in `public/data/chinese-communist-polity.json` is adapted from **Cliopatria — A geospatial database of world-wide political entities from 3400 BCE to 2024 CE**, Seshat Global History Databank. Dataset editors include Ed Chalstrey, James Bennett and Erin Mutch.

- Repository: https://github.com/Seshat-Global-History-Databank/cliopatria
- Dataset and license record: https://doi.org/10.5281/zenodo.13363121
- Research article: https://doi.org/10.1038/s41597-025-04516-9
- License: **Creative Commons Attribution 4.0 International**, https://creativecommons.org/licenses/by/4.0/
- Downloaded from the repository's `main/cliopatria.geojson.zip` on 2026-12-06 (Asia/Shanghai).
- Downloaded archive SHA-256: `20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003`.

Changes: extracted 16 records with Wikidata Q17427 or Q148, grouped them under one editorial polity, replaced source record properties with the application's minimal schema, converted inclusive annual end dates to exclusive next-year boundaries, and assigned a display color and an unspecified control category. The separate Xinjiang polygon (188 coordinate positions) was removed from the 1938–1939 record at the user's request; the remaining polygon and all other geometry coordinates are retained. At the user’s request, the last interval beginning in 2000 now has an open end, carrying the existing geometry forward; the source still ends in 2024 and no new boundary verification is implied. Existence metadata is an editorial addition. There is no affiliation or endorsement implied. See README for uncertainties and coverage limits.

## Natural Earth

`public/basemap/land.geojson` and `coastline.geojson` are the original Natural Earth 1:10m land and coastline datasets. Downloaded on 2026-12-06 from:

- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson
- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_coastline.geojson

Feature properties not used by the renderer have been removed; the original layer's geometry coordinates have been retained. The resolution label refers to cartographic scale (1:10,000,000), not distances in metres.

`land-medium.geojson`, `coastline-medium.geojson`, `land-fine.geojson` and `coastline-fine.geojson` are generated derivatives of these same original files. Mapshaper jointly simplifies their shared topology with spherical Douglas–Peucker (6,000 metre threshold for medium, 2,000 metres for fine), keeps island polygons, and cleans resulting intersections. Both levels are generated directly from the originals. Original source files are not rewritten. The older independent 1:50m preview layer has been removed. Reproduction: `npm run build:basemap`.

Natural Earth data is public domain: https://www.naturalearthdata.com/about/terms-of-use/

This is a present-day physical coastline basemap, not a reconstruction of historical coastlines. Historical polity polygons can differ from this generalized basemap. Coastline outlines do not represent modern country borders.

## Software dependencies

React, React DOM, Three.js, React Three Fiber, D3 Geo, Zod, TypeScript, Vite and Vitest retain their respective licenses, distributed with the npm packages. Exact dependency versions are recorded in `package-lock.json`.

[Mapshaper](https://mapshaper.org/docs/reference.html) (MPL-2.0) is a development-only dependency used to generate the fine basemap; it is not bundled in the browser application.

## Deutsches Reich geometry

CShapes 2.0, ETH Zurich International Conflict Research; Schvitz et al. (2022), Mapping the International System, 1886–2019: The CShapes 2.0 Dataset. Source: https://icr.ethz.ch/data/cshapes/. Licence: https://creativecommons.org/licenses/by-nc-sa/4.0/ (attribution, **noncommercial**, share-alike). The derived `public/data/deutsches-reich.json` is distributed under CC BY-NC-SA 4.0. Modified by selecting, intersecting and regrouping historical state polygons and combining them with digitized US Army observations.

US Army (1945), Atlas of the World Battle Fronts in Semimonthly Phases to August 15, 1945; US government work, public domain. The combined derived geometry retains the CShapes licence. Source scans, hashes, extraction details and coverage limitations: [docs/deutsches-reich.md](docs/deutsches-reich.md). These data licences do not change other datasets or application-code licences.
