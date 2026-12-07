> Historical archive: the standalone WWII event dataset was removed. The globe now reads public/events/index.json.

# Second World War — first event dataset

This is a curated set of **13 representative point events**, not a complete chronology, an exhaustive participant roster, or a reconstruction of military fronts. All UI content is English. No event-specific names, dates, IDs or coordinates occur in application source code.

`public/data/world-war-ii.json` contains two atemporal groups: Second World War and Pacific War. Every event belongs to the former; selected Pacific events also belong to the latter. Neither group has start/end dates, boundaries or hierarchical parents. Inclusion of a 1937 event in China does not encode a universal start date for the Second World War.

Dates are local calendar dates, with day precision. A conference extending over several days is represented by its **opening**, and a landing/attack by its **beginning**. A signature date is not silently replaced by the later effective date of surrender.

Coordinates are **editorial approximate representative locations rounded to 0.01 degrees**, intended for a world-scale globe, not surveyed points. The citations establish the historical date and named place, not this coordinate precision. They do not represent impact areas, every combat location, or a ship's exact historical anchorage. Hiroshima and Nagasaki use central bombing-area points; Tokyo Bay uses an approximate bay anchorage. Source pages are not copied into JSON.

| Event ID | Local date | Representative location | Date / place reference |
| --- | --- | --- | --- |
| `lugou-bridge-incident` | 1937-07-07 | Lugou Bridge / Wanping | [State Council Information Office](https://english.scio.gov.cn/featured/chinakeywords/2018-03/16/content_50715083.htm) |
| `westerplatte-attack` | 1939-09-01 | Westerplatte military transit depot | [Polish Institute of National Remembrance](https://eng.ipn.gov.pl/en/news/13593,87-years-ago-on-1-September-1939-Germany-invaded-Poland-marking-the-beginning-of.html) |
| `compiegne-armistice` | 1940-06-22 | Armistice clearing near Compiègne | [French Ministry of the Armed Forces, Chemins de mémoire](https://www.cheminsdememoire.gouv.fr/fr/la-ligne-de-demarcation-0) |
| `pearl-harbor-attack` | 1941-12-07 | Pearl Harbor | [US National Park Service](https://www.nps.gov/perl/learn/historyculture/pacific-battles.htm) |
| `wannsee-conference` | 1942-01-20 | Wannsee conference villa, Berlin | [US Holocaust Memorial Museum](https://encyclopedia.ushmm.org/content/en/timeline-event/holocaust/1939-1941/wannsee-conference) |
| `singapore-surrender` | 1942-02-15 | Former Ford Factory boardroom | [National Archives of Singapore](https://corporate.nas.gov.sg/former-ford-factory/whatson/exhibition-fall-of-sg/) |
| `tehran-conference-opens` | 1943-11-28 | Soviet embassy area, Tehran | [Office of the Historian](https://history.state.gov/milestones/1937-1945/tehran-conf); [US Navy, conference photographs](https://www.history.navy.mil/content/history/museums/nmusn/explore/photography/wwii/wwii-conferences.html) |
| `omaha-landings-begin` | 1944-06-06 | Omaha Beach | [US National Archives](https://www.archives.gov/research/still-pictures/highlights/into-the-jaws-of-death) |
| `yalta-conference-opens` | 1945-02-04 | Livadia Palace area, Yalta | [Office of the Historian](https://history.state.gov/milestones/1937-1945/yalta-conf) |
| `reims-surrender-signing` | 1945-05-07 | Allied headquarters, Reims | [US National Archives](https://www.archives.gov/milestone-documents/surrender-of-germany) |
| `hiroshima-atomic-bombing` | 1945-08-06 | Hiroshima bombing area | [Hiroshima Prefectural Office](https://www.pref.hiroshima.lg.jp/site/hiroshimaforpeace-en/reconstruction-index.html) |
| `nagasaki-atomic-bombing` | 1945-08-09 | Nagasaki bombing area | [Hiroshima Prefectural Office](https://www.pref.hiroshima.lg.jp/site/hiroshimaforpeace-en/reconstruction-index.html); [US National Park Service](https://www.nps.gov/perl/learn/historyculture/pacific-battles.htm) |
| `japanese-surrender-signing` | 1945-09-02 | USS Missouri, Tokyo Bay | [US National Archives](https://www.archives.gov/milestone-documents/surrender-of-japan); [US Naval History and Heritage Command](https://www.history.navy.mil/content/history/museums/nmusn/explore/photography/wwii/wwii-pacific/japanese-surrender/formal-surrender.html/1000) |

The Wannsee Conference coordinated implementation of the Nazi genocide; this point must not be interpreted as the beginning of the Holocaust or a decision made only on that date. The Omaha event concerns that beach, not every landing on the Normandy coast. The Reims entry is the May 7 signature, not the May 8 effective cessation of hostilities or the separate Berlin signature.

## Referenced polities

`public/data/wartime-polities.json` contains seven independent minimal polity records. Their `territories` arrays are empty: **no boundary data has been supplied**, rather than these polities having no territory. They appear in event references and filters, but not in the Polities map-layer list or its count. The Republic of China is defined separately in `republic-of-china.json`, with partial dated mainland and island coverage; its event-reference ID is unchanged. See [republic-of-china.md](republic-of-china.md). Deutsches Reich now has its own `deutsches-reich.json`, retaining the `germany-nazi-government` event ID; see [deutsches-reich.md](deutsches-reich.md). Other records can later be enriched or moved to other polity files without changing event data, provided their IDs remain stable and are defined only once.

The roster deliberately distinguishes the Empire of Japan, Nazi Germany, Soviet Union, French Third Republic and Provisional Government of the French Republic instead of linking them all to current governments. The United States, United Kingdom and Republic of China use broader polity continuity identities with ongoing status. This is an editorial identity convention, not a claim that their institutions or territorial control were constant.

The Polish record is explicitly the **pre-exile government** (1918-11-11 to the transition on 1939-09-30), not a claim that Polish state continuity or the government-in-exile ended in 1939. It is used only for the 1939 Westerplatte event. Future exile-government events require a matching identity decision, not automatic reuse outside this record's existence interval.

Nazi Germany ends here at the arrest of the Flensburg government on 1945-05-23 ([contemporary US diplomatic report](https://history.state.gov//historicaldocuments/frus1945v03/d573)). The Empire of Japan record uses the new constitution's entry into force on 1947-05-03 as its identity boundary ([National Diet Library](https://www.ndl.go.jp/constitution/gaisetsu/05gaisetsu.html)), not the surrender signature as a sovereignty or constitutional transition date. All stored end dates follow the app's exclusive-end convention.

`polityIds` list selected involved polities, not all signatories, belligerents, units, victims or peoples. In particular, the Tokyo Bay entry is **not a complete list of Allied signatories**; the Singapore entry does not attempt to enumerate all Commonwealth forces. A government is not added merely because the event happened in its territory, and the CCP-led polity is not substituted for the Republic of China at Lugou Bridge.

Facts were checked against the linked institutional sources on 2026-12-06. Evidence notes remain outside the entity schema: no `sourceIds`, `sources`, `stages`, or event-group temporal fields have been introduced.
