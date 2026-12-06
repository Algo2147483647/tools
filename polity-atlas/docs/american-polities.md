# United States and Confederate States

Two independent data files contain each polity and its embedded GeoJSON. The
United States retains `united-states`, including existing World War II event
references; its empty placeholder was removed from `wartime-polities.json`.

- United States of America: 1776-07-04 onward; all 84 source geometry intervals
  covering 1776 through 2024. The final 2014–2024 source geometry is displayed
  with an open end, carrying the same unchanged footprint through the present.
  This is a display continuation, not new source observations after 2024.
- Confederate States of America: 1861-02-04 to 1865-05-05, with five annual
  geometries clipped to the government's existence. Formation follows the
  Library of Congress chronology; the end denotes cabinet dissolution, not
  the surrender of every remaining Confederate unit.

Geometry comes unchanged from Cliopatria, CC BY 4.0. No simplification,
state-boundary substitution, interpolation, or union of the eleven states is
performed. Annual reconstructions are not daily front lines or precise state
accession boundaries. The 1775 revolutionary period predates the US records.
The source supplies no control categories, so they remain `unknown`.
US and Confederate polygons have zero positive-area overlap in 1861–1865.
After May 5, 1865, the source's Confederate footprint is not automatically
reassigned to the US: the next complete postwar source shape starts in 1866.

Inclusive source years become half-open application intervals. The calendar
has a fixed 1500-to-present range, independent of dataset/event dates, and
retains yearly slider steps and explicit day input.

## Sources and reproduction

- https://github.com/Seshat-Global-History-Databank/cliopatria
- https://www.loc.gov/exhibits/civil-war-in-america/timeline.html
- https://www.nps.gov/apco/learn/historyculture/surrender-events-after-appomattox.htm
- Archive SHA-256: `20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003`

Run `python scripts/import-american-polities.py --source /path/to/cliopatria.zip`.
The importer only writes the two polity datasets; manifest registration and
the removal of the old empty placeholder are maintained separately.
