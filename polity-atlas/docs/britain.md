# British history since the Glorious Revolution

The event catalogue is in `public/events/britain.events.json`; relationships are
in `britain.edges.json`. Titles and relationship labels are English. Existing
shared events retain their original IDs and language. Notes remain empty arrays.
Located events use longitude/latitude points; national processes without a
single justified location have no `space` and are not plotted on the globe.

## Historical identities and scope

`public/data/britain.json` contains three existing or newly registered identities:
England, Great Britain, and the United Kingdom. Their succession does not make
Scotland part of England before 1707, or Hanover part of Britain. Each identity's
event button recalls its own participants through the existing protocol. There
is no new UI coupling or special historical-event loader.

The territorial reconstruction starts in 1688. It covers home territory,
English/British government in Ireland, retained Irish military fortifications,
and independently evidenced overseas military administration. Colonies,
protectorates administered as colonies, Crown Dependencies, merely claimed
territory, campaign routes, and ordinary foreign garrisons are excluded.
Indian independence, the Falklands War and other relevant political events can
still appear in the event catalogue: exclusion of colonial **geometry** does not
erase those events.

## Calendar and time intervals

The application uses proleptic Gregorian dates. British domestic full dates before
14 September 1752 are converted from Julian Old Style, with January-based years:
5 November 1688 becomes `1688-11-15`; 1 May 1707 becomes `1707-05-12`.
This prevents mixed-calendar ordering. Source labels that already use Gregorian
dates must not be converted a second time. The 1707 polity boundary uses the same
conversion as the corresponding event. Territory periods are half-open.

## Independent reconstruction

No earlier British or other polity territory geometry, Cliopatria outline, or
CShapes outline is an input. Fresh Natural Earth country/map-unit geometry
provides physical geography, not historical attribution. Historical maps,
occupation agreements and handover records determine the included regions and
dates. The existing independent basemap supplies shared coastline paths.

| Region | Reconstruction and chronology |
| --- | --- |
| England and Wales | Fresh physical map units, starting at the 1688 landing; unchanged home outline is shared across subsequent periods. |
| Scotland | Added to Great Britain at the 1707 union. Unreconstructed rising intervals are omitted rather than filled with a claim of uninterrupted government control. |
| Ireland | Government-wide coverage after Limerick, before the 1798 rising, after that rising, and before the independence war. The 1916 rising and the fragmented 1919–22 transition are not represented as uninterrupted control of the whole island. Northern Ireland is a separate continuing region from 1921. |
| Treaty ports | Surviving fortified enclosures at Camden, Carlisle/Davis, Templebreedy and Spike; Lonehort at Berehaven; Dunree's forts and Lenan gun installations. End dates are 11 July, 29 September and 3 October 1938 respectively. These are conservative facility footprints, not all associated military land or harbor waters. |
| Cologne | British sector traced from the University of Manchester map of occupation at the end of 1923. Applied from that snapshot to the January 1926 evacuation; not extrapolated back to 1918. |
| Faroes | Military occupation from 13 April 1940 to 13 May 1945; local civilian institutions are not treated as annexed British government. |
| Iceland | British military command from 10 May 1940 to the US command takeover on 22 April 1942. The arrival of US forces in July 1941 and the final departure of British personnel are different milestones. |
| Iran | Southwest occupation zone bounded by the named towns in the September 1941 agreement; schematic straight segments between those towns, clipped to fresh physical geography. This is not a surveyed front or a map of all Allied transport installations. |
| Austria | Fresh municipal boundaries for Carinthia, East Tyrol and Styria; initial western Styrian sector traced from the May–July 1945 historical map. Styria expands on 24 July 1945; Ausseerland is added on **14 September 1948**. Allied control machinery ends when the State Treaty enters into force on 27 July 1955. Subsequent withdrawal of remaining troops is not extended governing authority. |
| Vienna | British districts 3, 5, 11, 12 and the pre-1938 core of 13; Albern, Auhof/Lainzer Tiergarten and later incorporations are excluded. District 1 is explicitly a separate **joint four-power** region, not exclusively British. |
| Germany | Northwestern occupation sector derived from fresh administrative geography, excluding Bremen/Bremerhaven and Amt Neuhaus. Selfkant and Elten are removed on 23 April 1949 using independently traced annexation maps; Saeffelen remains outside the Selfkant transfer. Initial 1945–46 coverage is absent because the larger early American Bremen enclave and temporary transfers are not yet fully reconstructed. |
| Berlin | The earlier sector outline is independently digitized from the historical 1945 map. A more detailed 1989 snapshot uses official Berlin district and border data; West Staaken is excluded. Governing authority ends in October 1990, not with the 1994 troop departure. The earlier map does not resolve every small 1970s/1988 land exchange. |
| Trieste | Anglo-American Zone A of the Free Territory, September 1947–October 1954. The original demarcation extends south of today's Italian boundary. This does not represent the larger 1945–47 Venezia Giulia zone. |
| Iraq | Four provinces under British-led Multi-National Division South East from 12 July 2003 until the 28 June 2004 transfer of governing authority. Multinational command is not exclusively British rule; later security deployments are excluded. |

## Resolution and remaining coverage gaps

This is a source-bounded reconstruction, **not an exhaustive or continuous daily
control atlas**. Missing geometry means missing evidence, not that Britain held
no territory there. In particular, the Williamite and Jacobite fronts, the 1798
rebellion, the 1916 and 1919–22 Irish transitions, France in 1815–18, the earlier
Rhineland phases and Wiesbaden, the initial 1945 German transfers, Venezia Giulia
in 1945–47, and the 1956 Suez ground perimeter remain incomplete. Those events
can be recorded without inventing corresponding polygons.

Natural Earth is **1:10 million**, not ten-metre data. Its contemporary physical
coastline does not reconstruct centuries of erosion and reclamation. Detailed
municipal, city and fort sources have different dates and accuracy. Hand-traced
map boundaries remain approximate even when they contain many coordinates.
Registration residuals are recorded in `britain-sources.json`; they are not total
historical uncertainty. The Iran demarcation is substantially less precise than
the Vienna/fort outlines. The narrow earlier Berlin boundary changes and small
German border adjustments need further survey-level source work.

## Sources

Geometry inputs, checksums and map registration are listed in
[`britain-sources.json`](britain-sources.json). Principal chronological references:

- [Parliament: revolutionary settlement](https://www.parliament.uk/about/living-heritage/evolutionofparliament/parliamentaryauthority/revolution/keydates/),
  [National Archives: Declaration of Rights](https://www.nationalarchives.gov.uk/explore-the-collection/stories/declaration-of-rights/),
  [Parliamentary reform milestones](https://www.parliament.uk/about/living-heritage/evolutionofparliament/houseofcommons/reformacts/keydates/).
- [Parliament and Ireland](https://www.parliament.uk/about/living-heritage/evolutionofparliament/legislativescrutiny/parliamentandireland/key-dates/),
  [Anglo-Irish Treaty briefing](https://researchbriefings.files.parliament.uk/documents/CBP-9260/CBP-9260.pdf),
  [Irish diplomatic chronology](https://www.difp.ie/timeline-of-events-1919-69/),
  [contemporary treaty-port transfer records](https://www.difp.ie/volume-5/1938/transfer-of-treaty-ports/2338/).
- [Bank of England history](https://www.bankofengland.co.uk/about/history),
  [the 1976 IMF negotiation](https://www.elibrary.imf.org/display/book/9780939934652/ch013.xml).
  The event is the 15 December letter of intent, not an approval on that date.
- [National Army Museum: Jacobites](https://www.nam.ac.uk/explore/jacobites),
  [Culloden](https://www.nam.ac.uk/explore/battle-culloden),
  [German occupation](https://www.nam.ac.uk/explore/occupation-and-reconstruction-germany-1945-48),
  [Suez](https://www.nam.ac.uk/explore/suez-crisis).
- [British terms for occupation of Iran](https://history.state.gov/historicaldocuments/frus1941v03/d427),
  [September 1941 settlement](https://www.iranicaonline.org/articles/russia-ii-iranian-soviet-relations-1917-1991/),
  [US command takeover in Iceland](https://history.state.gov/historicaldocuments/frus1943v02/d281).
- [Austria: occupation agreement](https://www.cvce.eu/content/publication/1999/1/1/8f66e4ad-f336-499b-9cec-9cd99eb3af1f/publishable_en.pdf),
  [State Treaty, especially Article 20](https://www.cvce.eu/content/publication/1999/3/2/5c586461-7528-4a74-92c3-d3eba73c2d7d/publishable_en.pdf),
  [Ausseerland transfer, p. 609](https://www.historischerverein-stmk.at/wp-content/uploads/Z_Jg91_92_Meinhard-BRUNNER-Das-Summary-Court-in-Judenburg-als-Fallbeispiel.pdf).
- [NARA: Allied military government, including Trieste](https://www.archives.gov/research/guide-fed-records/groups/331.html),
  [Iraq Inquiry, Volume VII](https://assets.publishing.service.gov.uk/media/5a7f968fe5274a2e8ab4d16a/The_Report_of_the_Iraq_Inquiry_-_Volume_VII.pdf).
- [Prime ministers: appointment and change of government](https://commonslibrary.parliament.uk/research-briefings/cbp-10840/),
  [Lloyd George's appointment on 7 December 1916](https://www.parliament.uk/about/living-heritage/evolutionofparliament/houseoflords/house-of-lords-reform/from-the-collections/collections-david-lloyd-george/fall-asquith-government/),
  [20 July 2026 change of government](https://www.gov.uk/government/speeches/andy-burnhams-first-speech-as-prime-minister-20-july-2026).
- [2026 hereditary membership reform](https://lordslibrary.parliament.uk/house-of-lords-reform-hereditary-members-march-2026/),
  [Act's commencement](https://www.legislation.gov.uk/ukpga/2026/12/notes/division/7/index.htm).

## Reproduction and validation

Place the inputs named in the source manifest in an external cache. Run
`python scripts/prepare-britain-territories.py CACHE`, followed by
`python scripts/publish-britain-territories.py CACHE`. Requirements: Python,
Shapely 2, NumPy, pyproj and PyMuPDF. Neither command downloads or consults old
polity outlines. Publishing retains existing polity IDs, updates the manifest,
and uses content-addressed `britain-rebuilt-*` geometry files.

Tests exercise participant registration, event recall in both views, layout,
calendar succession, Ireland's changing footprint, military handovers,
US-command Iceland, Bremen and Amt Neuhaus exclusions, Vienna's historical
district limits, and both sides of the Staaken boundary. Geographic checks use
the actual resolved shared-coast geometry, not only the preparatory GeoJSON.
