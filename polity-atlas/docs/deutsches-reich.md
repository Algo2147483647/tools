# Deutsches Reich geometry

The runtime reads only `public/data/deutsches-reich.json`. Identity, periods and control types are independent of the renderer. All periods are half-open.

## Current source and interpretation

The primary geometry is Cliopatria / Seshat, CC BY 4.0: https://github.com/Seshat-Global-History-Databank/cliopatria . The exact archive SHA-256 and import policy are pinned in `scripts/germany-cliopatria.json`.

- The 1932–1935 Weimar polygon supplies the inherited territorial outline from 1933-01-30. Its source name does not change the application's polity identity.
- Nazi Germany's source records cover 1936–1937, then each year 1938 through 1944. These replace the earlier manually assembled geometry for those years, including the experimental French SVG extraction.
- Annual geometry is a generalized source reconstruction, not a verified January 1 situation or daily battlefront. The source combines annexed and occupied regions without classifying them. These mixed European records use `unknown`, not a fabricated uniform control classification. The UI still hides control types.
- Separate metropolitan Vichy geometry uses `indirect` under the atlas's requested dependency model, beginning 1940-07-11 and ending 1942-11-11. Existing German coverage is subtracted to prevent double filling. This does not assert German sovereignty. Vichy aggregate and French Africa records are NOT automatically included: their relationships and annual geometry do not establish German actual control.
- African components already present in the German source are retained as `military`. Natural Earth country masks (public domain) separate Africa and Libya. The Libyan footprint stops at 1943-01-23; remaining African coverage stops at 1943-05-13. No African record is backdated before German deployment in February 1941. These cutoffs prevent obvious continuations after withdrawal; they do not reconstruct retreat inside those intervals. Country-mask coastlines are modern and generalized.
- No German source record exists for 1945 in the inspected archive. The previously documented March 1 and May 1 military observations and Danish/Bornholm occupation records are retained only for 1945. Other dates remain gaps. They retain their existing CShapes CC BY-NC-SA 4.0 / US Army public-domain provenance.

Sources for temporal caps: [US National Park Service, Tunisia](https://www.nps.gov/places/tunisia.htm), [Australian War Memorial, Tunisian Campaign](https://www.awm.gov.au/collection/E84670). Annual data is not promoted to daily precision by changing a date field.

## Reproduction

Run `python scripts/import-germany-cliopatria.py --cache <external-cache>` with Shapely installed. The cache must contain the pinned Cliopatria ZIP, Natural Earth `ne-countries.geojson`, and the checked pre-import `germany-before-cliopatria.json` used for the limited 1945 fallback. SHA-256 checks reject changed sources. Identity/date/control policy is in the adjacent JSON configuration. No source scans or runtime network downloads are required.

The earlier `build-deutsches-reich.py` and its source configuration document how the retained 1945 observations were produced from the US Army *Atlas of the World Battle Fronts*, using CShapes land masks. They are not the current import command.

## Other existing polities

CPC geometry already derives from Cliopatria. Its user-requested removal of the 1938–1939 Xinjiang component and open final interval are preserved. ROC mainland-era geometry now also uses Cliopatria at the user’s request; its independently curated island records remain unchanged. See republic-of-china.md.
