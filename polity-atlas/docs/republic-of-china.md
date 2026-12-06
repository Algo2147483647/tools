# Republic of China: recorded control areas

`public/data/republic-of-china.json` contains one continuous polity identity, beginning on 1912-01-01, with independently dated territorial observations. Geometry is inline GeoJSON; neither the renderer nor the event model contains ROC-specific logic. This is **partial documented coverage**, not a complete reconstruction of 1912–1949 or a map of sovereignty claims.

## Mainland observations

The three mainland entries digitize the solid green control areas on contemporary **North China: Areas of Politico-Military Control** maps. These are US government intelligence assessments, not surveyed or conclusively established frontiers. The maps themselves credit the Department of State's map-making division; NARA catalogs the scans in its CIA cartographic collection. The archive's agency metadata must not be mistaken for the original map-production date.

| Territory ID | Source observation | Exclusive end | Included evidence |
| --- | --- | --- | --- |
| `mainland-1946-08-01` | 1946-08-01 | 1946-08-02 | Solid green central-government and allied-force areas on map 10468, including parts of Suiyuan and the Shaanxi–Henan–lower Yangtze region |
| `mainland-1946-11-11` | 1946-11-11 | 1946-11-12 | Solid green National Government control on map 10554, including western and central/southern parts of the mapped region |
| `mainland-1947-08-15` | 1947-08-15 | 1947-08-16 | Green Nationalist control on map 10742, including the northern corridor and separate enclaves as drawn |

The one-day intervals express the **date of the observation**, not the date on which the government gained or lost each area. There is no evidence here that a whole polygon remained unchanged between observations. Therefore the application must not interpolate, extend the most recent mainland record, or hold it for an entire year. Enter one of the observation dates in the calendar controls to view it. The independent timeline runs from 1800 through today; its slider steps by year and its date controls support individual days. Territory records never change the selected date.

These maps cover northern China and adjoining central/eastern areas. Their southern and western sheet edges cut through controlled areas. Such edges mean **end of documented coverage**, not a political boundary. Guangdong, much of the southwest, Xinjiang and other regions outside the sheets are not inferred. Omitted territory does not mean that the ROC did not control it.

The August map groups central-government and allied forces together: the extracted areas must not be read as proof of uniform central civil administration. The November map separately identifies regions with Communist operations despite predominantly National Government control. Those crosshatched regions are omitted from this conservative layer. In both maps, isolated garrison triangles remain point evidence and are **not buffered into territory**. Mainland records use the existing `military` data category to describe military-control evidence; no control-category labels are displayed by the UI.

### Primary map scans

- [August 1, 1946: NARA-contributed scan via DPLA / Wikimedia Commons](https://commons.wikimedia.org/wiki/File:North_China_Areas_of_Politico-Military_Control,_August_1,_1946_-_DPLA_-_55ee2dccb421f94c6b1329ea19f83362.jpg), map 10468. Cache filename `cia-1946-08.jpg`.
- [November 11, 1946: NARA 159081317](https://catalog.archives.gov/id/159081317); [full scan](https://commons.wikimedia.org/wiki/File:North_China_Areas_of_Politico-Military_Control,_November_11,1946_-_DPLA_-_e977d9d65d3528b84f7dd844404ddf68.jpg), map 10554. Cache filename `cia-1946-11.jpg`.
- [August 15, 1947: NARA 159081620](https://catalog.archives.gov/id/159081620); [full scan](https://commons.wikimedia.org/wiki/File:North_China_Areas_of_Politico-military_Control,_15_August_1947_-_DPLA_-_1e624ff873a62c9c3c18bc0f50c38da0.jpg), map 10742. Cache filename `cia-1947.jpg`.

These US government maps are public domain in the United States. Downloaded on 2026-12-06. The source URLs, original-file SHA-256 hashes, scan dimensions, graticule measurements, fitted projection coefficients and extraction parameters are recorded in [`scripts/roc-mainland-sources.json`](../scripts/roc-mainland-sources.json), outside the application entity schema.

### Digitization and limits

The offline generator [`scripts/digitize-roc-mainland.py`](../scripts/digitize-roc-mainland.py):

1. Verifies the downloaded original scan's hash, then creates a working image with Pillow's default bicubic thumbnail operation (maximum side 1,600 pixels; 1,500 for 1947).
2. Uses observed longitude/latitude graticule intersections to georeference the scan with a fitted conic-grid model. Longitude follows the converging meridians; latitude is a cubic function of radial distance. This empirical fit does not assert a known original EPSG projection.
3. Separates green area fill from red control areas and blue water/printing. Sheet titles, legends, insets and unneeded surrounding countries are masked out. Median filtering and 3-pixel opening/closing suppress labels and line ink. Small isolated components are omitted, especially the 1946 garrison symbols. Enclosed blue inland waters are included in the surrounding control area; red opposing-control enclaves are retained as holes.
4. Simplifies outlines by 0.8 working-image pixels, densifies long image-space segments before inversion, and repairs polygon intersections with Shapely. Rings use GeoJSON winding. Coordinates are rounded to five decimal places before repair; this numerical precision is not geographic accuracy.
5. Replaces only the three matching mainland record IDs, retaining every other record in the same JSON. Optional audit overlays show the retained extraction boundaries on the source scan.

Maximum fitted graticule residuals are about 0.030°, 0.037° and 0.046° respectively. These measure agreement with the sampled grid, **not historical boundary accuracy**. The original maps are generalized regional assessments; line thickness, printing, filtering, registration and uncertain underlying intelligence introduce additional errors. Town centers near boundaries may fall on the other side after registration. Do not use this geometry to decide street-level or city-boundary control, or interpret a tiny gap as a historical enclave. No modern political borders were used to fill or trim the mainland areas.

Reproduce offline with Python, Pillow, NumPy, OpenCV and Shapely 2.x (the generated version used Pillow's installed default thumbnail filter, NumPy 2.0, OpenCV 5.1.0.95 and Shapely 2.0.7). Save the three original scans under the filenames above in a cache directory outside project assets, then run:

```sh
python scripts/digitize-roc-mainland.py --cache-dir /path/to/map-cache --audit-dir /path/to/audit-output
```

The script requires no network access and the application does not fetch these scans. `--output` can target a separate copy of the ROC dataset for comparison before replacing the shipped file.

### Gaps deliberately retained

- **1912–1945 mainland:** remains unfilled. Administrative province outlines and nominal national claims do not establish central actual control. The broad Cliopatria ROC polygons and its pre-1930 party/state classifications were not imported as actual-control evidence.
- **1928–1937 schematic maps:** the US Military Academy map distinguishes direct KMT rule from warlord areas, but its broad date caption cannot establish daily or continuous territorial intervals. It has not been stretched across that whole period.
- **1945–1946 transition map:** the map's non-Communist category combines central-government forces, local regimes, former puppet forces, Japanese troops and US troops. Its blank/other side is not an ROC control polygon.
- **1946–1947:** only the three observation days above are covered, and only within their source-map coverage. Crosshatched/mixed areas in the 1946 sources are not promoted to exclusive control.
- **1948–1949 mainland:** remains unfilled. Campaign arrows, defensive lines, or the complement of a Communist-control map do not establish closed ROC actual-control boundaries. In particular, unshaded Tibet cannot be inferred to be ROC-controlled.
- These omissions are data gaps, not assertions that the polity had no territory at those dates. Further dated maps can add independent records without changing code.

## Existing island records

These eight records are retained when adding mainland data. The dates below are the beginning of the documented coverage used by this dataset, not necessarily the earliest military presence. All ends are exclusive; `null` is an open interval.

| Record | Start | End | Date evidence |
| --- | --- | --- | --- |
| Kinmen | 1945-10-03 | Open | [Kinmen Daily local-history account](https://www.kmdn.gov.tw/1117/1271/1274/37692) |
| Taiwan | 1945-10-25 | Open | [National Archives Administration](https://art.archives.gov.tw/tw/art/1788.html) |
| Penghu | 1945-12-01 | Open | [Penghu County historical chronology](https://www.penghu.gov.tw/ch/home.jsp?id=10046) |
| Pratas / Dongsha | 1946-09-12 | Open | [Marine National Park Headquarters historical research](https://www.marine.gov.tw/filesys/dlarea/47/file2.pdf), chronology citing the dated military record |
| Taiping, first garrison | 1946-12-12 | 1950-06 | [Ministry of National Defense](https://www.mnd.gov.tw/File/26852); [Presidential Office account of withdrawal in June 1950](https://www.president.gov.tw/NEWS/20141) |
| Wuqiu, documented administration | 1954-06 | Open | [Kinmen County cultural-history publication](https://cabkc.kinmen.gov.tw/uploads/files/202304/acf0300d-0d6c-4fa2-8700-6010257783c0.pdf) |
| Matsu, documented administration | 1956-07 | Open | [Ministry of Culture historical record](https://tcmb.culture.tw/zh-tw/detail?id=154383&indexCode=Culture_Event) |
| Taiping, restored garrison | 1956-07-21 | Open | [Ministry of National Defense](https://www.mnd.gov.tw/File/26852) |

Month-only dates retain month precision. The application interprets a month boundary as its first day; this is not evidence of an exact takeover/withdrawal day. Open intervals follow documented continuity, not a guarantee of future control. Matsu and Wuqiu's earlier undocumented coverage remains blank. The ROC existence start is independently documented by the [Ministry of Finance historical museum](https://museum.mof.gov.tw/singlehtml/8100050b08404771bbf7c8e03f78f74d?cntId=77136b2184794b7b9184103d6fe08d75).

Island geometry is a **modern physical-coastline template**, not a reconstruction of 1940s shorelines or reclamation. Source: Ministry of the Interior, National Land Surveying and Mapping Center, `COUNTY_MOI_1090820` (2020-08-20), obtained through the [NLSC downloads page](https://maps.nlsc.gov.tw/pro/download.jsp), under [Open Government Data License 1.0](https://data.gov.tw/license). Download archive SHA-256: `0c6fca34a92b92ef3e9a41957e403cb89e814bb64942ca7c7e51c746f913d49d`.

The source TWD97 coordinates were converted to WGS84; county geometries were regrouped into physical island sets, simplified by 100 metres with shape retention and topology cleaning, and rounded to seven decimal places. The source's Senkaku/Diaoyu claim components were excluded. No territorial seas, EEZs or claimed mainland provinces are added. The Taiping polygon is reused across its two separately dated garrison intervals, with the withdrawal gap preserved.

### Additional prewar source reviewed

The [December 1936 reconstruction by SilverStar54](https://commons.wikimedia.org/wiki/File:China_before_the_Xi%27an_Incident.svg), with its bibliography distinguishing the National Government from autonomous regional forces, was reviewed. It has **not** been added: the attempted georeferencing did not establish sufficiently reliable boundary placement. The [Virtual Shanghai Republican provincial boundaries](https://www.virtualshanghai.net/Data/Tables?ID=198) were also reviewed, but provincial outlines alone do not establish actual central control. The 1912–1945 mainland coverage gaps remain intentional.
