# Israel: independent reconstruction

Updated 2026-12-08. The previous Israeli territorial shapes were replaced, not
simplified or used as tracing references. Only the common coastline infrastructure
and existing data protocol were reused. Previous metadata was read solely to
identify superseded files for safe cleanup.

## Delivered data

- `public/events/israel.events.json`: 133 English-named events; `notes` remains empty.
- `public/events/israel.edges.json`: 166 relationships, including links to shared events.
- `public/data/israel-event-participants.json`: additional historical participants.
- `public/data/israel.json`: 31 regional time intervals referencing 28 new geometries.
- `scripts/israel-territory-sources.json`: source input hashes, stages and georeferencing residuals.

The event record covers state institutions, governments, constitutional laws,
immigration, social/economic developments, diplomacy, wars and their civilian
consequences. Existing shared Iran/US events are reused rather than duplicated;
their existing names are unchanged. City points mark a documented event location,
not the geographic extent of a war or nationwide process. No fabricated point is
provided for events without an appropriate single location.

## Interpretation

Intervals are half-open: start included, end excluded. Separate simultaneous
records represent separate regions. `direct` describes actual civil administration,
not international recognition of sovereignty. This distinction matters especially
for East Jerusalem and the Golan Heights. `military` describes military occupation;
`indirect` is used for the separately mapped SLA-held Jezzine enclave. Area B is
`contested` to represent overlapping security/civil jurisdiction in this protocol,
not Israeli civil administration. Area A is not filled as Israeli territory.
Temporary raids into Area A do not automatically change its jurisdiction polygon.

The Gaza 2025 layer is the military-presence area depicted by OCHA under the
10 October agreement, checked against its 2 December 2026 map. It is not a claim
that each location was continuously physically occupied until the present.
Evacuation orders, coordination requirements and patrol arrows are not control
polygons. The same caution applies to broad historical military front maps.

## Independent geographic sources

1. [Natural Earth 1:10 million map units and disputed areas](https://github.com/nvkelso/natural-earth-vector), pinned commit `117488dc884bad03366ff727eca013e434615127`: baseline regional boundaries. The scale is 1:10,000,000, **not ten-metre accuracy**.
2. [OCHA / Palestinian Ministry of Planning COD-AB](https://data.humdata.org/dataset/cod-ab-pse): detailed West Bank and Gaza boundaries. East Jerusalem and former no-man's-land footprints are separated to prevent duplicate coverage.
3. [GeoMOLG ABC jurisdiction service](https://orthophotos.geomolg.ps/adaptor/rest/services/ABC_Areas_JurisdictionBorders_07/MapServer/0): Area B, Area C, reserves and Hebron H2 polygons, including enclaves and holes. The contemporary partition is used only after the last 21 March 2000 redeployment, not projected back to 1995.
4. [CIA military situation map, 11 June 1948](https://history.state.gov/historicaldocuments/frus1948v05p2/d446): actual military control, not the UN partition proposal.
5. [West Point military atlases](https://dhc.westpoint.edu/atlases/): Arab-Israeli maps 37 (October 1948), 40 (November 1956), 42 (June 1967), 11b (Golan October 1973), 12a (Sinai 13 October), and 13b (Sinai 24 October). Georeferenced manual boundary traces are retained in the preparation script.
6. [Sandia, Sinai monitoring history](https://www.sandia.gov/app/uploads/sites/148/2021/07/sand97-0583-2.pdf), p.92: 1974 separation line B.
7. [UN Sinai interim agreement map, 1975](https://digitallibrary.un.org/record/730231/files/S_11818_Add.3--2849X-FR.pdf), map p.2: lines J/M, after completion of withdrawal in February 1976.
8. [Egypt–Israel peace treaty maps, 1979](https://treaties.un.org/doc/Publication/UNTS/Volume%201136/volume-1136-I-17813-English.pdf), map 2: El Arish–Ras Muhammad interim line, implemented January 1980; not treaty map 1's zone A boundary.
9. [UNDOF report, 2024](https://digitallibrary.un.org/record/4062846/files/S_2024_693-EN.pdf), final map: cross-check of the post-1974 Golan separation geometry.
10. [JHU SAIS historical Lebanon maps](https://bipr.jhu.edu/BIPREXTRAMATERIALS/20160929.pdf), slide 11: Hicham el-Achkar cartography citing George Solley, USMC (1987); September 1982, 1983, 1985 and 1999 stages. Cross-check: [Sandia Lebanon monitoring report](https://www.sandia.gov/app/uploads/sites/148/2021/07/sand2000-0184-2.pdf).
11. OCHA Gaza impact snapshots: [22 October 2025](https://www.ochaopt.org/sites/default/files/Gaza_Reported_Impact_Snapshot_22_October_2025_0.pdf) and [2 December 2026](https://www.ochaopt.org/sites/default/files/Gaza_Reported_Impact_Snapshot_2_December_2026.pdf). The military-presence vector path is registered against COD-AB; additional restricted-access hatching is excluded.

Raster maps have kilometre-scale uncertainty. The 1948 CIA calibration is roughly
6 km at its worst control point; several later front maps have roughly 1–3 km
registration residuals. Gaza PDF registration has about 46 m RMS residual, which
measures alignment only, not the accuracy of a military front. Detailed coastlines
and numerous polygon vertices do not improve the accuracy of the historical line.

## Chronology references

- [UNTSO armistice history](https://untso.unmissions.org/en/learn-more-about-untso): separate 1949 armistices; consolidated core begins after the final Syrian agreement.
- [UNEF II history](https://police.un.org/sites/default/files/past/unef2backgr2.html): 1974 withdrawal completion; [1975 agreement and subsequent implementation](https://police.un.org/sites/default/files/past/unef2backgr1.html).
- [Sinai Support Mission report](https://www.presidency.ucsb.edu/documents/united-states-sinai-support-mission-message-the-congress-transmitting-report-1): January 1980 interim withdrawal.
- [UN Golan disengagement report](https://www.un.org/unispal/document/auto-insert-206047/): completion on 26 June 1974.
- [UN Gaza/Jericho implementation report](https://documents.un.org/api/symbol/access?l=en&s=A%2F49%2F511&t=pdf): May 1994 withdrawals.
- [UN historical chronology, part V](https://www.un.org/unispal/wp-content/uploads/2017/05/OE-Part-V.pdf): final West Bank redeployment on 21 March 2000.

Event dates were cross-checked with the [Israeli historical timeline](https://www.gov.il/en/pages/timeline-of-events-half-a-century-of-independence), Knesset legislation, UN treaty/mission records, [Bank of Israel history](https://www.boi.org.il/en/bank-of-israel/about-the-bank-of-israel/), [JDC immigration archives](https://archives.jdc.org/our-collections/finding-aids/jerusalem/1944-1952/aden/) and individual contemporary records. The December 2026 coalition entry records an announcement pending a confidence vote, not accession to office.

## Explicit coverage gaps

This version is **not a complete continuous high-resolution war atlas**. Empty
intervals below mean an unmapped front, not proof of absence of Israeli control.
The current application cannot visually distinguish those two meanings.

- 1948: only the first-truce and early-October fronts are reconstructed. May–June,
  July–September, later October offensives and transitions to the 1949 armistices
  remain unmapped. The final armistice core is deliberately not back-projected.
- 1956–57: staged Sinai withdrawal after 3 December is not reconstructed.
- 1967: consolidated regional gains are mapped; daily advance fronts are not.
- 1973: 13 October Sinai and 24 October Sinai/Golan snapshots are mapped; the
  intervening moving fronts are incomplete. January–March 1974 Sinai and June
  1974 Golan withdrawal transitions remain gaps.
- Sinai: November 1975–February 1976 and May 1979–January 1980 intermediate
  withdrawals remain gaps. The Taba enclave retained until 1989 is not mapped.
- Lebanon: September 1982 onward stages are mapped, but the initial 1982 invasion,
  February–June 1985 withdrawal sequence, 1978, 2006 and post-2024 fronts are not.
- West Bank: May 1994–March 2000 staged transfers are incomplete. Gaza's
  1994–2005 settlement/military enclaves and 2023–2025 moving fronts are not mapped.
- Post-December 2024 Syrian buffer-zone deployments are not reconstructed.

## Reproduction

Install Python dependencies `numpy shapely pyproj pymupdf requests`, then:

```powershell
python scripts/rebuild-israel-territories.py --cache C:/path/outside-project/israel-source-cache
```

The command verifies downloaded input hashes, reconstructs geometry from the new
sources and retained traces, then converts to the project's shared-coast V2
format. A changed upstream source fails verification and requires review. It
never reads previous Israeli geometry. Old metadata is used only for identifying
unused files to remove after a successful replacement. Generic coastal snapping
uses 0.012 degrees; inland source detail is retained. Downloaded source PDFs and
intermediate products remain outside the project.
