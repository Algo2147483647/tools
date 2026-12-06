# Republic of China: Cliopatria mainland-era geometry

The independent JSON contains 27 mainland-era intervals covering every year 1912–1949, plus eight unchanged island records. The three single-day mainland reconstructions have been replaced.

Geometry comes from [Cliopatria / Seshat](https://github.com/Seshat-Global-History-Databank/cliopatria), CC BY 4.0. Source records labelled Republic of China (Q13426199), Kuomintang (Q31113, 1917–1929), and Empire of China (Q175379, 1916) supply geometry only. They are grouped under the application's existing Republic of China identity, not imported as new polities. The 1916 geometry reuse does not assert an unchanged constitutional regime.

Source FromYear/ToYear intervals become [FromYear, ToYear+1). This is annual, generalized historical coverage, not a verified daily map of central-government actual control. The source does not classify all local administrations and warlord relationships, so imported mainland records use unknown rather than inventing a direct-control classification. Detailed date controls do not increase source precision.

Detached Taiwan/Penghu components and components intersecting separately curated islands are excluded from the imported geometry to prevent duplicate display or backdating postwar island control. Mainland and Hainan are preserved. Source geometry is otherwise retained, with winding normalization and geometry repair.

Reproduce with `python scripts/import-roc-cliopatria.py --source /external/cache/cliopatria.zip` (Shapely required). The exact source hash and geometry entity mapping are in scripts/roc-cliopatria.json. The importer preserves the island records already in the destination JSON. No runtime network dependency or polity-specific frontend branch is added.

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

