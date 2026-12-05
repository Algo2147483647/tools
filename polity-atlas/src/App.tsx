import { useEffect, useMemo, useState } from 'react';
import { Globe } from './Globe';
import { CONTROL_LABELS, CONTROL_TYPES, activeAt, activeRegions, dateSchema, datasetSchema, dayNumber, errorText, formatDate, formatYear, manifestSchema, mergeDatasets, timeBounds } from './domain';
import type { ControlType, HistoricalDate, Polity, Territory } from './domain';
import { regionsAt } from './geo';
import { emptyEvents, eventDatasetSchema, filterEvents, mergeEventDatasets, type EventCatalog, type EventFilters, type PointEvent } from './events';
import { EventsPanel, EventDetails } from './EventPanels';

const allControls = new Set<ControlType>(CONTROL_TYPES);

function Eye({ closed = false }: { closed?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>{closed && <path d="m3 3 18 18"/>}</svg>;
}
function periodLabel(t: Territory) {
  const { start, end } = t.period;
  if (!start.month && end && !end.month) return start.year === end.year - 1 ? formatYear(start.year) : `${formatYear(start.year)} — ${formatYear(end.year - 1)}`;
  return `${formatDate(start)} → ${end ? formatDate(end) + ' (exclusive)' : 'open end'}`;
}
async function readJSON(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}
function toggle<T>(set: Set<T>, value: T) { const next = new Set(set); next.has(value) ? next.delete(value) : next.add(value); return next; }

export default function App() {
  const [polities, setPolities] = useState<Polity[]>([]);
  const [catalog, setCatalog] = useState<EventCatalog>(emptyEvents);
  const [pane, setPane] = useState<'polities' | 'events'>('polities');
  const [eventId, setEventId] = useState(''), [eventsShown, setEventsShown] = useState(true);
  const [eventFilters, setEventFilters] = useState<EventFilters>({ groupId: '', polityId: '', query: '', window: 'year', start: '1', end: '1' });
  const [selected, setSelected] = useState(''), [enabled, setEnabled] = useState(new Set<string>());
  const [date, setDate] = useState<HistoricalDate>({ year: 1 });
  const [yearDraft, setYearDraft] = useState('1'), [era, setEra] = useState('CE');
  const [monthDraft, setMonthDraft] = useState('1'), [dayDraft, setDayDraft] = useState('1');
  const [error, setError] = useState(''), [dateError, setDateError] = useState('');
  const [query, setQuery] = useState(''), [details, setDetails] = useState(true);
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [picked, setPicked] = useState<[number, number] | null>(null);
  const setTime = (d: HistoricalDate) => {
    setDate(d); setYearDraft(String(d.year <= 0 ? 1 - d.year : d.year)); setEra(d.year <= 0 ? 'BCE' : 'CE');
    setMonthDraft(String(d.month ?? 1)); setDayDraft(String(d.day ?? 1)); setDateError(''); setPicked(null);
  };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const m = manifestSchema.parse(await readJSON(`${import.meta.env.BASE_URL}data/index.json`));
      const loaded = await Promise.all(m.files.map(async file => {
        try { return datasetSchema.parse(await readJSON(`${import.meta.env.BASE_URL}data/${file}`)); }
        catch (e) { throw new Error(`${file}\n${errorText(e)}`); }
      }));
      const all = mergeDatasets(loaded);
      const eventFiles = await Promise.all(m.eventFiles.map(async file => {
        try { return eventDatasetSchema.parse(await readJSON(`${import.meta.env.BASE_URL}data/${file}`)); }
        catch (e) { throw new Error(`${file}\n${errorText(e)}`); }
      }));
      const events = mergeEventDatasets(eventFiles, all);
      if (cancelled) return;
      const initialPolity = all.find(p => p.territories.length) ?? all[0];
      setPolities(all); setSelected(initialPolity.id); setEnabled(new Set(all.filter(p => p.territories.length).map(p => p.id)));
      setCatalog(events);
      const first = [...initialPolity.territories].sort((a, b) => dayNumber(a.period.start) - dayNumber(b.period.start))[0];
      const initial = first?.period.start ?? initialPolity.existence.start;
      setTime(initial);
      setEventFilters(f => ({ ...f, start: String(initial.year), end: String(initial.year) }));
    })().catch(e => { if (!cancelled) setError(errorText(e)); });
    return () => { cancelled = true; };
  }, []);
  const active = useMemo(() => activeRegions(polities, date, enabled, allControls), [polities, date, enabled]);
  const polity = polities.find(p => p.id === selected);
  const bounds = useMemo(() => {
    const mapped = polities.filter(p => p.territories.length);
    const base = mapped.length ? timeBounds(mapped) : null;
    const years = catalog.events.map(e => e.time.year);
    if (base) years.push(base.min, base.max);
    return years.length ? { min: Math.min(...years), max: Math.max(...years) } : polities.length ? timeBounds(polities) : { min: 1, max: 2 };
  }, [polities, catalog.events]);
  const filteredEvents = useMemo(() => filterEvents(catalog.events, eventFilters, date), [catalog.events, eventFilters, date]);
  const selectedEvent = filteredEvents.find(e => e.id === eventId);
  useEffect(() => { if (eventId && !filteredEvents.some(e => e.id === eventId)) setEventId(''); }, [filteredEvents, eventId]);
  function selectEvent(event: PointEvent) { setEventId(event.id); setDetails(true); setPicked(null); setPane('events'); }
  const activeForSelected = polity?.territories.filter(t => activeAt(t.period, date)) ?? [];
  const records = useMemo(() => [...(polity?.territories ?? [])].sort((a, b) => dayNumber(a.period.start) - dayNumber(b.period.start)), [polity]);
  const currentPolities = polities.filter(p => activeAt(p.existence, date) && p.territories.some(t => activeAt(t.period, date)));
  const selectedPolityIsCurrent = currentPolities.some(p => p.id === selected);
  const shown = currentPolities.filter(p => `${p.name} ${p.id}`.toLowerCase().includes(query.toLowerCase()));
  function select(id: string) { setSelected(id); setEnabled(s => new Set([...s, id])); setPicked(null); setEventId(''); setDetails(true); }
  function commitDate() {
    const y = Number(yearDraft), m = Number(monthDraft), d = Number(dayDraft);
    if (!Number.isInteger(y) || y < 1) { setDateError('Enter a positive year and choose CE or BCE.'); return; }
    const parsed = dateSchema.safeParse({ year: era === 'BCE' ? 1 - y : y, month: m, day: d });
    if (!parsed.success) { setDateError(errorText(parsed.error)); return; }
    setTime(parsed.data);
  }
  const present = polity && activeAt(polity.existence, date);
  const coverageMessage = !present ? 'Outside the recorded existence interval.' : !activeForSelected.length ? 'No territory record for this date.' : !enabled.has(selected) ? 'This polity is hidden.' : '';
  const previous = [...records].reverse().find(t => dayNumber(t.period.start) < dayNumber(date));
  const next = records.find(t => dayNumber(t.period.start) > dayNumber(date));

  if (!polities.length) return <main className="loading"><p role={error ? 'alert' : 'status'}>{error || 'Loading historical boundaries…'}</p>{error && <button onClick={() => location.reload()}>Retry</button>}</main>;
  return <main className="atlas">
    <Globe regions={active} selected={selected} focusRegion={active.find(r => r.polityId === selected)} events={eventsShown ? filteredEvents : []} selectedEvent={selectedEvent} onEvent={selectEvent} onPick={point => {
      setEventId('');
      const hits = regionsAt(active, point); setPicked(point);
      if (hits[0]) { setSelected(hits.find(h => h.polityId === selected)?.polityId ?? hits[0].polityId); setDetails(true); }
    }} />
    <aside className={`catalog panel ${catalogOpen ? '' : 'collapsed'}`} aria-label="Atlas sidebar">
      <div className="catalog-header">
        {catalogOpen && <div className="catalog-tabs" role="tablist" aria-label="Atlas layers"><button role="tab" aria-selected={pane === 'polities'} onClick={() => setPane('polities')}>Polities <small>{currentPolities.length}</small></button><button role="tab" aria-selected={pane === 'events'} onClick={() => setPane('events')}>Events <small>{catalog.events.length}</small></button></div>}
        <button className="icon-button" onClick={() => setCatalogOpen(s => !s)} aria-label={catalogOpen ? 'Collapse sidebar' : 'Expand sidebar'} title={catalogOpen ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={catalogOpen} aria-controls="catalog-content">{catalogOpen ? '−' : '+'}</button>
      </div>
      <div id="catalog-content" className="catalog-content" hidden={!catalogOpen}>
      {pane === 'events' ? <EventsPanel catalog={catalog} polities={polities} filters={eventFilters} onFilters={setEventFilters} events={filteredEvents} selected={eventId} onSelect={selectEvent} shown={eventsShown} onToggle={() => setEventsShown(s => !s)} date={date}/> : <>
      <label className="search"><span className="sr-only">Search polities</span><input type="search" placeholder="Find a polity…" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <div className="section-title"><h2>Polities</h2><span className="count">{currentPolities.length}</span></div>
      <div className="polity-list">{shown.map(p => <div className={`polity-row ${selected === p.id ? 'selected' : ''}`} key={p.id}>
        <button className="polity-name" onClick={() => select(p.id)} aria-pressed={selected === p.id} title={p.name}>{p.name}</button>
        <button className="icon-button" aria-label={`${enabled.has(p.id) ? 'Hide' : 'Show'} ${p.name}`} aria-pressed={enabled.has(p.id)} onClick={() => { setEnabled(s => toggle(s, p.id)); setPicked(null); }}><Eye closed={!enabled.has(p.id)}/></button>
      </div>)}{!shown.length && <p className="muted">No matching polities.</p>}</div>
      </>}
      {error && <div className="error catalog-error" role="alert"><button aria-label="Dismiss error" onClick={() => setError('')}>×</button>{error}</div>}
      </div>
    </aside>
    {(selectedEvent || selectedPolityIsCurrent) && <aside className={`inspector panel ${details ? '' : 'collapsed'}`} aria-label={selectedEvent ? 'Selected event' : 'Selected polity'}>
      <div className="inspector-toggle"><button className="icon-button" onClick={() => setDetails(s => !s)} aria-label={details ? 'Collapse details' : 'Expand details'} aria-expanded={details}>{details ? '−' : '+'}</button></div>
      {details && selectedEvent && <EventDetails event={selectedEvent} catalog={catalog} polities={polities} onDate={() => setTime(selectedEvent.time)} onPolity={id => { select(id); setPane('polities'); }}/>} 
      {details && !selectedEvent && selectedPolityIsCurrent && polity && <>
        <h3><span className="swatch" style={{ background: polity.color }}/>{polity.name}</h3>
        <dl><div><dt>Existence</dt><dd>{formatDate(polity.existence.start)} — {polity.existence.end ? formatDate(polity.existence.end) : polity.existence.status === 'ongoing' ? 'ongoing' : 'unknown'}</dd></div></dl>
        {coverageMessage ? <p className="coverage-empty" role="status">{coverageMessage}</p> : activeForSelected.filter(t => t.controlType !== 'unknown').map(t => <span key={t.id} className="badge">{CONTROL_LABELS[t.controlType]}</span>)}
        <details className="record-list" open><summary>Territory intervals</summary><div>{records.map(t => <button key={t.id} className={activeAt(t.period, date) ? 'active-record' : ''} onClick={() => setTime(t.period.start)}><span>{periodLabel(t)}</span><span className="record-dot" style={{ background: polity.color }}/></button>)}</div></details>
      </>}
    </aside>}
    <section className="timeline" aria-label="Historical time">
      <div className="time-heading"><strong>{formatYear(date.year)}</strong>{picked && <span className="map-coordinates" aria-label="Map coordinates">{Math.abs(picked[1]).toFixed(2)}° {picked[1] >= 0 ? 'N' : 'S'} · {Math.abs(picked[0]).toFixed(2)}° {picked[0] >= 0 ? 'E' : 'W'}</span>}</div>
      <div className="slider-row"><span>{formatYear(bounds.min)}</span><input aria-label="Historical year" type="range" min={bounds.min} max={Math.max(bounds.min + 1, bounds.max)} step="1" value={Math.max(bounds.min, Math.min(bounds.max, date.year))} onChange={e => setTime({ year: Number(e.target.value) })}/><span>{formatYear(bounds.max)}</span></div>
      <div className="date-controls"><form onSubmit={e => { e.preventDefault(); commitDate(); }}><label>Year<input aria-label="Year" inputMode="numeric" value={yearDraft} onChange={e => setYearDraft(e.target.value)}/></label><select aria-label="Era" value={era} onChange={e => setEra(e.target.value)}><option>CE</option><option>BCE</option></select><label>Month<input aria-label="Month" inputMode="numeric" value={monthDraft} onChange={e => setMonthDraft(e.target.value)}/></label><label>Day<input aria-label="Day" inputMode="numeric" value={dayDraft} onChange={e => setDayDraft(e.target.value)}/></label><button type="submit">Apply</button></form><div className="step-buttons"><button disabled={!previous} onClick={() => previous && setTime(previous.period.start)} aria-label="Previous territory interval">←</button><button disabled={!next} onClick={() => next && setTime(next.period.start)} aria-label="Next territory interval">→</button></div></div>
      {dateError && <p className="error" role="alert">{dateError}</p>}
    </section>
  </main>;
}
