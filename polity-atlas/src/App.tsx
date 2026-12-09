import { useEffect, useMemo, useState } from 'react';
import { Globe } from './Globe';
import { CONTROL_TYPES, activeAt, activeRegions, datasetSchema, dayNumber, errorText, formatDate, formatPeriod, manifestSchema, mergeDatasets } from './domain';
import type { ControlType, HistoricalDate, Polity } from './domain';
import { regionsAt } from './geo';
import { emptyEvents, loadMapEvents, filterEvents, type EventCatalog, type EventFilters, type PointEvent } from './events';
import { EventsPanel, EventDetails } from './EventPanels';
import { Timeline } from './Timeline';
import { localToday } from './calendar';
import { resolveGeometryPath, useResolvedRegions } from './geometryLoader';

const allControls = new Set<ControlType>(CONTROL_TYPES);

function Eye({ closed = false }: { closed?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>{closed && <path d="m3 3 18 18"/>}</svg>;
}
async function readJSON(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}
function toggle<T>(set: Set<T>, value: T) { const next = new Set(set); next.has(value) ? next.delete(value) : next.add(value); return next; }

export default function App() {
  const [today] = useState(localToday);
  const [polities, setPolities] = useState<Polity[]>([]);
  const [catalog, setCatalog] = useState<EventCatalog>(emptyEvents);
  const [pane, setPane] = useState<'polities' | 'events'>('polities');
  const [eventId, setEventId] = useState(''), [eventsShown, setEventsShown] = useState(true);
  const [eventFilters, setEventFilters] = useState<EventFilters>({ groupId: '', polityId: '', query: '', window: 'year', start: String(today.year), end: String(today.year + 1) });
  const [selected, setSelected] = useState(''), [enabled, setEnabled] = useState(new Set<string>());
  const [territoryKey, setTerritoryKey] = useState('');
  const [date, setDate] = useState<HistoricalDate>(today);
  const [error, setError] = useState('');
  const [query, setQuery] = useState(''), [details, setDetails] = useState(true);
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [picked, setPicked] = useState<[number, number] | null>(null);
  const setTime = (d: HistoricalDate) => {
    setDate(d); setPicked(null);
  };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const m = manifestSchema.parse(await readJSON(`${import.meta.env.BASE_URL}data/index.json`));
      const loaded = await Promise.all(m.files.map(async file => {
        try {
          const url = new URL(`${import.meta.env.BASE_URL}data/${file}`, location.href).href;
          const data = datasetSchema.parse(await readJSON(url));
          for (const p of data.polities) for (const t of p.territories)
            t.geometry = resolveGeometryPath(t.geometry, url);
          return data;
        }
        catch (e) { throw new Error(`${file}\n${errorText(e)}`); }
      }));
      const all = mergeDatasets(loaded);
      const events = await loadMapEvents();
      if (cancelled) return;
      const initialPolity = all.find(p => p.territories.length) ?? all[0];
      setPolities(all); setSelected(initialPolity.id); setEnabled(new Set(all.filter(p => p.territories.length).map(p => p.id)));
      setCatalog(events);
    })().catch(e => { if (!cancelled) setError(errorText(e)); });
    return () => { cancelled = true; };
  }, []);
  const references = useMemo(() => activeRegions(polities, date, enabled, allControls), [polities, date, enabled]);
  const { regions: active, error: geometryError, pending: geometryPending } = useResolvedRegions(references, enabled);
  const highlightedTerritory = references.some(r => r.key === territoryKey && r.polityId === selected) ? territoryKey : '';
  useEffect(() => { if (territoryKey && !highlightedTerritory) setTerritoryKey(''); }, [territoryKey, highlightedTerritory]);
  const polity = polities.find(p => p.id === selected);
  const filteredEvents = useMemo(() => filterEvents(catalog.events, eventFilters, date), [catalog.events, eventFilters, date]);
  const selectedEvent = filteredEvents.find(e => e.id === eventId);
  useEffect(() => { if (eventId && !filteredEvents.some(e => e.id === eventId)) setEventId(''); }, [filteredEvents, eventId]);
  function selectEvent(event: PointEvent) { setTerritoryKey(''); setEventId(event.id); setDetails(true); setPicked(null); setPane('events'); }
  const activeForSelected = polity?.territories.filter(t => activeAt(t.period, date)) ?? [];
  const records = useMemo(() => [...(polity?.territories ?? [])].sort((a, b) => dayNumber(a.period.start) - dayNumber(b.period.start)), [polity]);
  const currentPolities = polities.filter(p => activeAt(p.existence, date) && p.territories.some(t => activeAt(t.period, date)));
  const selectedPolityIsCurrent = currentPolities.some(p => p.id === selected);
  const shown = currentPolities.filter(p => `${p.name} ${p.id}`.toLowerCase().includes(query.toLowerCase()));
  function select(id: string) { setTerritoryKey(''); setSelected(id); setEnabled(s => new Set([...s, id])); setPicked(null); setEventId(''); setDetails(true); }
  const present = polity && activeAt(polity.existence, date);
  const coverageMessage = !present ? 'Outside the recorded existence interval.' : !activeForSelected.length ? 'No territory record for this date.' : !enabled.has(selected) ? 'This polity is hidden.' : '';

  if (!polities.length) return <main className="loading"><p role={error ? 'alert' : 'status'}>{error || 'Loading historical boundaries…'}</p>{error && <button onClick={() => location.reload()}>Retry</button>}</main>;
  return <main className="atlas">
    <Globe regions={active} selected={selected} highlightedTerritory={highlightedTerritory} focusRegion={active.find(r => r.polityId === selected && r.territory.geometry.coordinates.length > 0)} events={eventsShown ? filteredEvents : []} selectedEvent={selectedEvent} onEvent={selectEvent} onPick={point => {
      setEventId(''); setTerritoryKey('');
      const hits = regionsAt(active, point); setPicked(point);
      if (hits[0]) { setSelected(hits.find(h => h.polityId === selected)?.polityId ?? hits[0].polityId); setDetails(true); }
    }} />
    <div className="map-status" role="status">{geometryPending ? (geometryError ? '疆域加载失败，保留上一画面' : '正在准备疆域，暂时保留上一画面…') : ''}</div>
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
      {(error || geometryError) && <div className="error catalog-error" role="alert"><button aria-label="Dismiss error" onClick={() => setError('')}>×</button>{error || geometryError}</div>}
      </div>
    </aside>
    {(selectedEvent || selectedPolityIsCurrent) && <aside className={`inspector panel ${details ? '' : 'collapsed'}`} aria-label={selectedEvent ? 'Selected event' : 'Selected polity'}>
      <div className="inspector-toggle">{!selectedEvent && polity && <a className="icon-button event-page-link" href={`./events.html?polity=${encodeURIComponent(polity.id)}`} target="_blank" rel="noopener noreferrer" title="Historical events" aria-label="Historical events (new page)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18M6 6h12M6 12h8M6 18h12"/><circle cx="6" cy="6" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="6" cy="18" r="2"/></svg></a>}<button className="icon-button" onClick={() => setDetails(s => !s)} aria-label={details ? 'Collapse details' : 'Expand details'} aria-expanded={details}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16"/>{!details && <path d="M12 4v16"/>}</svg></button></div>
      {details && selectedEvent && <EventDetails event={selectedEvent} catalog={catalog} polities={polities} onPolity={id => { select(id); setPane('polities'); }}/>}
      {details && !selectedEvent && selectedPolityIsCurrent && polity && <>
        <h3><span className="swatch" style={{ background: polity.color }}/>{polity.name}</h3>
        <dl><div><dt>Existence</dt><dd>{formatDate(polity.existence.start)} — {polity.existence.end ? formatDate(polity.existence.end) : polity.existence.status === 'ongoing' ? 'ongoing' : 'unknown'}</dd></div></dl>
        {coverageMessage && <p className="coverage-empty" role="status">{coverageMessage}</p>}
        <details key={polity.id} className="record-list"><summary>Territory intervals</summary><div>{records.map(t => {
          const current = activeAt(t.period, date);
          const key = JSON.stringify([polity.id, t.id]);
          return <button type="button" key={t.id} disabled={!current} aria-pressed={highlightedTerritory === key} className={`territory-record ${current ? 'active-record' : ''} ${highlightedTerritory === key ? 'selected-record' : ''}`} onClick={() => {
            if (!current) return;
            setEnabled(s => new Set([...s, polity.id])); setTerritoryKey(key); setEventId(''); setPicked(null);
          }}><span>{formatPeriod(t.period)}</span><span className="record-dot" style={{ background: polity.color }}/></button>;
        })}</div></details>
      </>}
    </aside>}
    <Timeline date={date} today={today} coordinates={picked} onChange={setTime}/>
  </main>;
}

