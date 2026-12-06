# Deutsches Reich: documented control areas

`public/data/deutsches-reich.json` is independent of the renderer and contains inline GeoJSON. Its stable ID, `germany-nazi-government`, preserves the existing WWII event links. This iteration covers the **1933–1945 government**, not the entire 1871–1945 state history. Existence ends on 1945-05-23, when the Flensburg government was arrested; this is distinct from the military surrender and the end of individual occupation records.

This is **partial coverage**, not a complete daily reconstruction. An empty area or interval means missing evidence. There is no interpolation and no implication that omitted territory was independent or outside German control. Country-scale occupation records describe sustained occupation administration; they do not resolve every resistance enclave, raid or local combat action.

## Interval records

All end dates are exclusive. Dates marking the beginning or end of *coverage* are not invented takeover or liberation dates.

| Record | Start | End | Evidence / interpretation |
| --- | --- | --- | --- |
| German core after the Saar return | 1935-03-01 | 1939-09-07 | [Saarbrücken municipal chronology](https://kunstraum.saarbruecken.de/kultur/stadtgeschichte/chronik); CShapes pre-Sudeten geometry |
| German core after the Saar offensive | 1939-11-01 | 1944-06-06 | Coverage resumes after the French withdrawal; the intervening Saar-front geometry is unavailable |
| Austria | 1938-03-13 | 1944-06-06 | [USHMM, annexation of Austria](https://encyclopedia.ushmm.org/content/en/timeline-event/holocaust/1933-1938/german-annexation-of-austria) |
| Sudeten occupation completed | 1938-10-10 | 1944-06-06 | [USHMM chronology](https://www.ushmm.org/m/pdfs/20000321-holocaust-chronology.pdf), October 1–10 occupation; not backdated to the Munich signature |
| Bohemia and Moravia | 1939-03-16 | 1944-06-06 | [Contemporary US diplomatic record of the protectorate decree](https://history.state.gov/historicaldocuments/frus1939v01/d38); coverage begins after the March 15 occupation |
| Denmark, excluding Bornholm | 1940-04-09 | 1945-05-05 | [National Museum of Denmark](https://en.natmus.dk/historical-knowledge/denmark/german-occupation-1940-1945/) |
| Bornholm | 1940-04-10 | 1945-05-09 | [Bornholms Museum historian Jakob Seerup, Lex](https://lex.dk/Bornholms_bes%C3%A6ttelse_1940-1946); deliberately separate from the rest of Denmark |
| Luxembourg | 1940-05-10 | 1944-06-06 | [USHMM WWII chronology](https://encyclopedia.ushmm.org/content/en/article/world-war-ii-key-dates) |
| Netherlands, post-campaign coverage | 1940-06-22 | 1944-06-06 | [USHMM 1940 chronology](https://encyclopedia.ushmm.org/content/en/article/1940-key-dates); does not turn the May 14 surrender into immediate occupation of every Zeeland island |
| Belgium, post-campaign coverage | 1940-06-22 | 1944-06-06 | Same source; coverage starts after the campaign, not at the first invasion |
| Mainland Norway and coastal islands | 1940-06-10 | 1944-10-07 | [USHMM WWII chronology](https://encyclopedia.ushmm.org/content/en/article/world-war-ii-key-dates); the end is a conservative coverage cutoff before the late-1944 northern liberation campaign |

The shared 1944-06-06 cutoff is a **data-coverage decision** at the start of the western liberation campaign. It does not say that Austria, Germany or all the Low Countries were liberated on D-Day. Later coverage is supplied only by separately dated observations below. A precise date field does not make an incomplete reconstruction complete.

The pre-1935 geometry is omitted because the available German template does not isolate the League-administered Saar. The September–October 1939 core is omitted because French forces temporarily occupied parts of it: see the archival research in [*Au Contact*, War in History (2025)](https://orca.cardiff.ac.uk/id/eprint/176687/1/v4%20Au%20contact.pdf). Neither uncertainty is hidden by reusing a peacetime outline.

## Dated front observations

Four observations are digitized from the US Army's 1945 **Atlas of the World Battle Fronts in Semimonthly Phases to August 15, 1945**, supplement to the Chief of Staff's biennial report:

- [1943-07-01](https://commons.wikimedia.org/wiki/File:1943-07-01GerWW2BattlefrontAtlas.jpg)
- [1944-09-01](https://commons.wikimedia.org/wiki/File:1944-09-01GerWW2BattlefrontAtlas.jpg)
- [1945-03-01](https://commons.wikimedia.org/wiki/File:1945-03-01GerWW2BattlefrontAtlas.jpg)
- [1945-05-01](https://commons.wikimedia.org/wiki/File:1945-05-01GerWW2BattlefrontAtlas.jpg)

Each has a one-day interval, ending the following day. Areas already supplied by an active continuous record are subtracted from the observation record to avoid duplicate dark fills; the displayed union is unchanged. These are **dated military assessments**, not proof that every town changed hands on the map date. The [atlas foreword and projection description](https://en.wikisource.org/wiki/Atlas_of_the_World_Battle_Fronts_in_Semimonthly_Phases_to_August_15_1945) explicitly acknowledge incomplete reports, especially outside US/British command. The 1945-05-01 assessment is not carried forward after the surrender of German forces in Italy.

White enemy-controlled areas are extracted. White includes German allies, so color alone is insufficient: country masks exclude neutral countries and independent Axis allies. In particular:

- Romania, Bulgaria, Finland and Yugoslavia are excluded from all four extractions. The maps do not adequately separate German administration from allied or puppet administrations and resistance there. This also leaves genuine German-controlled parts of the Balkans unrepresented.
- France and Italy are excluded from the July 1943 extraction because it cannot distinguish the contemporary Italian occupation zone in France. They enter the later observations after Italy's September 1943 surrender and German occupation; see [USHMM chronology](https://www.ushmm.org/information/exhibitions/online-exhibitions/some-were-neighbors/timeline).
- Hungary is excluded in July 1943 and included in later observations only after [German occupation on 1944-03-19](https://encyclopedia.ushmm.org/content/en/timeline-event/holocaust/1942-1945/german-troops-occupy-hungary). This uses the source's generalized Hungarian footprint, not a claim to reconstruct every wartime annexation.
- The Soviet-area mask is restricted to north of **50° N**. Southern Ukraine, Crimea and the Caucasus remain unrepresented because this source does not separate German and Romanian control. The parallel is an explicit coverage edge, not a historical frontier.
- Slovakia is not included merely because Czechoslovakia was a prewar state. The Czech footprint partitions the contemporary CShapes polygon; Slovakia's occupation requires separate data.
- Greenland, the Faroes, Svalbard, overseas colonies and territorial seas are excluded. Small enclaves, black-coded recent enemy gains and offshore pockets below the extraction size threshold remain gaps.

These limitations are why the source polygons must not be advertised as the Reich's complete extent, or used as exact administrative or battlefield boundaries.

## Geometry, reproducibility and licences

Country geometry comes from **CShapes 2.0**, [ETH Zurich International Conflict Research](https://icr.ethz.ch/data/cshapes/), Schvitz et al. (2022), *Mapping the International System, 1886–2019: The CShapes 2.0 Dataset*, Journal of Conflict Resolution 66(1), 144–161. This dataset supplies generalized state boundaries, **not military-control dates**. The dates above are independently sourced. The Czech Republic polygon is only a region-partition mask; contemporary Czechoslovak/German geometry supplies the protectorate's exterior. Modern/generalized coastlines are not day-specific shoreline surveys.

**CShapes and the resulting derived geometry are CC BY-NC-SA 4.0**, including the noncommercial and share-alike conditions. The US Army maps are US government works in the public domain. Their digitization is intersected with CShapes, so the delivered combined data is distributed under CC BY-NC-SA 4.0. This does not change the code's licence or the licences of other polity datasets.

[`scripts/deutsches-reich-sources.json`](../scripts/deutsches-reich-sources.json) records URLs, original-file SHA-256 hashes, the projection and measured city control points. The offline generator [`scripts/build-deutsches-reich.py`](../scripts/build-deutsches-reich.py) checks hashes, calibrates each scan, extracts color regions, removes text/arrow artifacts, masks unsupported jurisdictions, repairs polygon topology, enforces GeoJSON winding and rounds to five decimal places. No downloaded scans or extraction dependencies are required by the application.

The working images are at most 1200 pixels per side. A fitted affine scan transform over an azimuthal-equidistant projection has RMS residuals of approximately 2.50, 2.26, 4.22 and 4.37 working pixels respectively; maxima are 4.67, 3.76, 7.77 and 8.78 pixels. The enlarged late-war sheets have a different scale. City symbols, printed front lines and sheet distortion limit placement to regional overview accuracy; coordinate decimal places do not imply surveyed precision. A 500-pixel minimum component size suppresses arrows and printing at the cost of omitting small pockets. Source-sheet edges and coverage masks remain coverage boundaries.

To reproduce, download the four linked JPGs and `CShapes-2.0.geojson` into an external cache, install numpy/Pillow/OpenCV/pyproj/Shapely 2.x, then run:

```sh
python scripts/build-deutsches-reich.py --cache /external/source-cache --audit /external/audit-output
```

The audit folder receives overlays and calibration residuals; the only application output is `public/data/deutsches-reich.json`. Historical sources and extraction notes remain outside the entity schema; no `sourceIds`, `sources`, `stages` or `existence.asOf` fields are added.
