# Data attribution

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

Changes: extracted 16 records with Wikidata Q17427 or Q148, grouped them under one editorial polity, replaced source record properties with the application's minimal schema, converted inclusive annual end dates to exclusive next-year boundaries, and assigned a display color and an unspecified control category. The separate Xinjiang polygon (188 coordinate positions) was removed from the 1938–1939 record at the user's request; the remaining polygon and all other geometry coordinates are retained. Existence metadata is an editorial addition. There is no affiliation or endorsement implied. See README for uncertainties and coverage limits.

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
