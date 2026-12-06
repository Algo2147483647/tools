# Islamic Republic of Iran

`public/data/iran.json` independently contains the polity and seven unchanged
Cliopatria geometries: 1979–1982, 1983–1986, 1987–1989, 1990–1991, 1992–1995,
1996–2005, and 2006–2024. Coordinates, rings and geometry types are preserved.
The last record has an open end for present-day display; this is a continuation
of the final source footprint, not new observations after 2024.

The polity begins at the proclamation of the Islamic Republic on 1979-04-01,
not at Khomeini's return or the February revolution. It is not limited to his
tenure. Inclusive source years become half-open application intervals. Control
type remains `unknown` because the source does not classify control.

Coverage is annual and continuous, not a complete military-control history:
the shared 1979–1982 footprint includes Khorramshahr even while it was occupied
by Iraq. No speculative wartime corrections are applied.

- Geometry: https://github.com/Seshat-Global-History-Databank/cliopatria (CC BY 4.0).
- Establishment: https://tile.loc.gov/storage-services/master/frd/copr/Iran.pdf
- War: https://www.iranicaonline.org/articles/iraq-vii-iran-iraq-war/
- Archive SHA-256: `20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003`.

Reproduce with `python scripts/import-iran-cliopatria.py --source /path/to/cliopatria.zip`.
