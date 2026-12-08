# Deutsches Reich: independent territorial reconstruction

This dataset reconstructs the Nazi-governed German polity (1933–1945). The identity `germany-nazi-government`, its events and existence dates are retained. No previous German polity geometry, Cliopatria geometry or CShapes geometry is used as reconstruction input. Only the application's shared coastline is reused when encoding the new outlines.

## Interpretation

- `direct`: German domestic territory and de facto annexations. This describes the administering regime, not international recognition of annexation.
- `military`: reconstructed German occupation / operational control; a jointly operated Tunisian perimeter is explicitly identified in its record.
- Axis alliance, diplomatic influence and troop transit alone do not make a country German territory. Vichy before occupation, Italy before September 1943, Hungary before March 1944, Romania, Bulgaria and Finland are not included as whole German territories.
- Periods use inclusive start and exclusive end. A dated map observation is held until the next observation; this is not a claim that its front stayed immobile every intervening day.
- These are generalized historical maps, not parcel boundaries or a complete daily map of actual local control. Partisan-held areas, urban battles and small garrisons require finer sources.

## Time coverage

| Period | Source-supported changes |
|---|---|
| 1933–1939 | 1933 core; Saar return; Austria; consolidated Sudeten occupation on 10 October 1938; Bohemia–Moravia; Memel; post-campaign German–Soviet Polish division; October annexation/occupation split |
| 1940 | Denmark and Bornholm separately; Low Countries; French fronts on 4 and 12 June; armistice occupation zone; de facto Alsace–Moselle annexation; consolidated Norway and separate Channel Islands |
| 1941–1942 | Serbian and Slovenian occupation/annexation; German Greek occupation zones; eastern front observations in August/December 1941 and May/November 1942; Crimea; southern French occupation excluding the Italian zone |
| 1943 | March eastern-front observation; a one-day Tunisian operational perimeter on 22 April; half-month continental observations from 1 July; occupation after the Italian armistice; Dodecanese campaign |
| 1944–1945 | Half-month eastern and western retreat, Italy, Hungary and Slovakia; additional surrender cutoffs; separate Norway, Denmark, Bornholm and Channel Island periods |

The half-month sequence uses 45 original US Army maps, 1 July 1943 through 1 May 1945. Extra administrative changes are applied between these dates. Continental records stop on 8 May; individual island records have their own termination dates. The polity's existence ending on 23 May does not extend its territory to that date.

## Sources and method

1. [German History in Documents and Images: territorial expansion, 1935–1939](https://germanhistorydocs.org/en/nazi-germany-1933-1945/germany-territorial-expansion-1935-1939). Fresh vector areas are registered with identified geographic controls.
2. [GHDI: Europe at the beginning of December 1941](https://germanhistorydocs.org/en/nazi-germany-1933-1945/europe-at-the-beginning-of-december-1941). Fresh cartographic occupation/annexation classes; other Axis states are excluded. The SVG must be rendered with Chromium: MuPDF misinterprets nested clipping in this particular source.
3. [German–Soviet boundary map, September 1939](https://germanhistorydocs.org/en/nazi-germany-1933-1945/german-soviet-boundary-and-friendship-treaty-the-new-borders-after-the-division-of-poland-september-28-1939). The division line is independently traced, not replaced with present-day Poland.
4. [US Military Academy campaign atlas](https://dhc.westpoint.edu/atlases/): France maps 13/14; eastern campaign maps 19/21/23/26; Tunisia map 42a. Explicit image-coordinate traces and control points are in `scripts/germany-reconstruction-maps.json`. Map 26 and map 42a have erroneous printed “1942” headings; the depicted counteroffensive/Tunisian operations date to 1943.
5. US War Department, *Atlas of the World Battle Fronts in Semimonthly Phases to August 15, 1945*, 1945 ([digital copy](https://commons.wikimedia.org/wiki/File:Atlas_of_the_World_Battle_Fronts_in_Semimonthly_Phases_to_August_15,_1945.pdf)). European plates only; PDF zero-index pages 9, 11, …, 97. The December 1944 plates change scale. Each map is registered to the appropriate reference plate; pink and red Allied areas are removed from separately justified occupation candidates. Being uncoloured in this atlas alone is **not** evidence of German control.
6. French occupation map, annex 9, printed p. 331, [University of Lorraine thesis](https://docnum.univ-lorraine.fr/public/NANCY2/doc451/2010NAN21004.pdf), citing Bouton, Ferguson and Faure, *Vercors*, 1994. Independently traced Italian zone, November 1942–September 1943.
7. Greek Ministry of Reconstruction / Office of Town and Country Planning atlas, 1946, plate 15 ([David Rumsey Map Collection](https://www.davidrumsey.com/luna/servlet/detail/RUMSEY~8~1~334993~90102879:15--EXPIKH-KATOXH-IAMEIMO-TH-)). Use the **printed 1941–1942 period**, not the inconsistent online catalog description. German, Italian and Bulgarian zones are separated; the Italian Lasithi sector is excluded from the early German Crete area. Contemporary OSS reports and [USHMM's Greece account](https://encyclopedia.ushmm.org/content/en/article/greece) provide a cross-check.
8. Fresh Natural Earth 1:10 million map units and administrative divisions, pinned to commit `117488dc884bad03366ff727eca013e434615127`, provide generic land/island masks. “10m” means map scale, not ten-metre accuracy. Fresh geoBoundaries Greek municipalities identify island groups and Lasithi; these are geographic masks, not assumed wartime administrative boundaries.

Additional date checks: [Hungary, 19 March 1944](https://encyclopedia.ushmm.org/content/en/timeline-event/holocaust/1942-1945/german-troops-occupy-hungary); [Slovak uprising](https://www.mosr.sk/data/files/1066.pdf); [French demarcation](https://www.cheminsdememoire.gouv.fr/fr/la-ligne-de-demarcation-0); [Norwegian Arctic evacuation](https://www.norgeshistorie.no/artikler/andre-verdenskrig/1736-tvangsevakuering-og-overvinting-i-finnmark-og-nord-troms-1944-45.html); [Alderney](https://www.visitalderney.com/inspire/alderneys-wwii-story/); [Dodecanese surrender](https://foundation.parliament.gr/en/node/393).

## Cross-checking Army-map omissions and coastal residuals

The Army atlas follows Allied field armies, not every local liberation. Its uncoloured southwest France cannot be read as continued German territorial administration in September 1944. The withdrawal area is therefore omitted from the 1 September observation onward (western/southwestern administrative masks, including the central Massif). This is a **coverage gap for retreating columns and Atlantic fortresses**, not a synchronized liberation date for every municipality. Cross-checks: [French Defence Ministry liberation history](https://www.cheminsdememoire.gouv.fr/fr/revue/1944-la-rupture-0), [Dordogne departmental archives](https://archives.dordogne.fr/liberer-les-poches-de-latlantique), and [Fondation de la Résistance teaching atlas, p. 9](https://museedelaresistanceenligne.org/musee/doc/pdf/471.pdf).

Rear-area masks remove coastal registration residuals only behind independently established fronts. Sicily is already lost before the post-armistice Italian layer begins; Sardinia's brief evacuation is omitted. The southern Italian coverage limits are 40°N from October 1943, 40.8°N from November, 42.5°N from July 1944, 43.5°N from September and 43.8°N from October. These are conservative **rear-area exclusion windows**, not asserted front lines: the actual outline north of them still comes from each dated Army plate. Cross-checks: [US Army campaign history](https://history.army.mil/Research/Reference-Topics/Army-Campaigns/Brief-Summaries/World-War-II/World-War-II-European-African-Middle-Eastern-Theater/), [Canadian official history, Rome to Florence](https://www.canada.ca/en/department-national-defence/services/military-history/history-heritage/official-military-history-lineages/reports/army-headquarters-1948-1959/italian-campaign-fall-rome-evacuation-florence.html), and the RAF official Italian campaign chronology.

Likewise, dated retreat checks remove residual outlines behind the Kuban withdrawal (October 1943), Crimea evacuation (May 1944), and the 1944 Soviet advance. Contemporary generic country masks are used only to exclude these already-vacated rear areas, never to invent an advancing historical frontier. Sources include [National Army Museum: Kuban, 9 October 1943](https://collection.nam.ac.uk/detail.php?acc=1988-09-30-24) and [Artillery Museum: Crimean operation, 8 April–12 May 1944](https://museum-artillery.ru/ru/osvobozhdenie-kryima.html).

## Accuracy and explicit gaps

Control-point residuals are about 3–11 km for most source maps, with an acceptance limit of 16 km. Residuals measure registration fit, **not** guaranteed boundary accuracy. Small-scale front maps, printed line thickness, generalized coastlines and temporal gaps add uncertainty. Continental observations remove scan-derived strips narrower than roughly 6 km using a 3 km morphological opening; separate island records bypass that operation. At publication, isolated continental components with no 3 km interior are removed; this deliberately omits small forts and narrow disconnected strips. Estonian island remnants stop after the independently checked 24 November 1944 withdrawal ([Estonian Foreign Ministry](https://www.vm.ee/en/news/fateful-year-1944-80-years-great-refugee-flight-west)). Continental overlay components below 5 square kilometres and enclosed scan holes below 1 square kilometre are removed as sub-resolution fragments. Such filtering cannot represent small forts reliably. Output simplification is approximately 0.001 degree before shared-coast encoding.

Remaining omissions must not be interpreted as liberation or absence of German troops:

- September 1939 daily advances; phased October 1938 occupation; the 1940 Norwegian landing campaign before capitulation; early 1941 Balkan advances.
- Several eastern-front intervals before July 1943. The November 1942 and March 1943 southern campaign maps do not cover the north: the northern observation remains dated May 1942. Around Leningrad the December 1941 siege perimeter constrains the later small-scale trace, whose labels obscure the city/front. The January 1943 relief corridor is not individually reconstructed.
- North Africa is **not a complete campaign reconstruction**: only the sourced 22 April 1943 northern Tunisian German–Italian perimeter is included. Libya and earlier Egyptian advances remain unrepresented.
- The 1944–1945 Arctic retreat is not delineated. Finnmark and Troms are omitted after 7 October 1944 rather than drawing either a fictional full occupation or a fictional precise withdrawal line.
- Balkan partisan control, inland Croatian German operations, wartime Hungarian annexed regions, the brief Corsican occupation and local Aegean changes are incomplete. After September 1944, only the independently identified retained Rhodes, Kos and Leros garrisons are carried forward; the other Dodecanese islands are omitted rather than assigned a fabricated common liberation date.
- The enlarged late-1944 Army atlas excludes some far-western Atlantic pockets and southern areas; these are not extrapolated outside the map. Small late-war pockets on Crete and other islands need individual records.
- Modern land masks do not reconstruct historical reclamation or every change in rivers and coastlines. Small boundary gaps between independently registered maps remain possible.

## Reproduction

Source URLs, hashes, map-registration audit and observation metadata are recorded in `germany-sources.json`. Source scans and working files live in an external cache, not `public`.

```text
python scripts/prepare-germany-territories.py EXTERNAL_CACHE
python scripts/assemble-germany-territories.py EXTERNAL_CACHE
python scripts/publish-germany-territories.py EXTERNAL_CACHE
```

The preparation dependencies are Python, NumPy, Shapely, pyproj, PyMuPDF, OpenCV and Pillow. Prepare the GHDI December 1941 Chromium raster at 960×864 CSS pixels and device scale 2 as `europe1941-render.png`. The publisher converts only the fresh assembled geometry, preserves the polity identity, backs up former German files externally, and removes only former German geometry references unused by all current datasets.
