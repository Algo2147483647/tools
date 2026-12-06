# State of Israel

`public/data/israel.json` contains a single independent polity, `israel`, with
14 source Cliopatria geometries (Wikidata Q801), producing 16 application
records after the Sinai corrections below. Unaffected source records are
preserved exactly. Source control categories are absent, so those records use
`unknown`; the explicitly separated prewar Sinai footprint uses `military`.
These shapes must not all be read as sovereign borders.

Existence begins on the declaration date, 1948-05-14. Inclusive source years
become half-open application intervals. The last source record, 2014–2024,
is carried forward with an open end for current display, not as newly observed
territory after 2024. Data and application rendering remain independent.

## Sinai audit

The original polygon was queried at two inland locations: central Sinai
(33.8 E, 29.5 N) and southern Sinai (34.25 E, 28.0 N). These are sample points,
not an exact measurement of the whole peninsula. Areas below are the source's
total polygon areas, not Sinai-only areas.

| Source period | Total area (km², rounded) | Central sample | Southern sample |
| --- | ---: | --- | --- |
| 1967–1972 | 90,335 | Inside | Inside |
| 1973–1975 | 29,128 | Outside | Outside |
| 1976–1982 | 89,595 | Inside | Inside |
| 1983–1986 | 31,516 | Outside | Outside |

This reversal is in the source geometry, not introduced by projection or import.
It is inconsistent with treating these records as a continuous reconstruction
of Israeli military control: the January 1974 disengagement and September 1975
Sinai II agreement provided partial withdrawals; the 1979 treaty stipulated
phased withdrawal, completed on 1982-04-25 according to the US final Sinai
Support Mission report. The annual 1976–1982 shape also remains visible after
that date until 1983-01-01 in the unmodified source chronology.

## Applied correction and remaining gap

The Sinai component is extracted as the connected part of the 1976 polygon
minus the 1973 polygon containing (33.8 E, 29.5 N). It also contains the
southern sample and is covered by the 1967 source polygon. No invented
withdrawal line or external modern border mask is used.

- Restore this prewar component for [1973-01-01, 1973-10-06), as military control.
- Leave the Sinai component unpainted from the start of the 1973 war through
  1982-04-25: this is an unresolved geometry gap, NOT a claim that Israel had
  no control there. The rest of each source footprint remains available.
- Remove Sinai from the erroneous 1976–1982 record. Split the remainder at
  1982-04-25 to mark treaty withdrawal completion, rather than waiting for 1983.
- Preserve other source records unchanged, including their own possible limits.

This is a conservative chronology correction, not a complete reconstruction of
the phased withdrawal. The full Sinai outline is no longer falsely displayed
throughout the withdrawal period. CShapes was also checked and rejected as a
replacement: its Israel records remove Sinai from 1979-05-26, too early for
complete withdrawal. Completion of the treaty withdrawal should not be confused
with settlement of every border dispute, notably Taba (not reconstructed here).

## Sources and reproduction

- Geometry: https://github.com/Seshat-Global-History-Databank/cliopatria (CC BY 4.0).
- Archive SHA-256: `20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003`.
- Declaration: https://main.knesset.gov.il/EN/About/Pages/independence.aspx
- 1974 disengagement: https://peacekeeping.un.org/sites/default/files/past/unef2backgr1.html
- Sinai II: https://peacemaker.un.org/en/node/9438
- 1979 treaty: https://www.un.org/unispal/document/auto-insert-207070/
- Withdrawal completion: https://www.reaganlibrary.gov/archives/speech/message-congress-transmitting-final-report-united-states-sinai-support-mission

Requires Shapely. Run `python scripts/import-israel-cliopatria.py --source /path/to/cliopatria.zip`.
