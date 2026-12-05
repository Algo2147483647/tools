import { useState } from 'react';
import { errorText, formatDate, type HistoricalDate, type Polity } from './domain';
import { eventWindowExtent, type EventCatalog, type EventFilters, type PointEvent } from './events';

export function EventsPanel({ catalog, polities, filters, onFilters, events, selected, onSelect, shown, onToggle, date }: {
  catalog: EventCatalog; polities: Polity[]; filters: EventFilters; onFilters: (f: EventFilters) => void;
  events: PointEvent[]; selected: string; onSelect: (e: PointEvent) => void; shown: boolean; onToggle: () => void;
  date: HistoricalDate;
}) {
  const [start, setStart] = useState(filters.start), [end, setEnd] = useState(filters.end), [error, setError] = useState('');
  const involved = new Set(catalog.events.flatMap(e => e.polityIds));
  return <section className="events-panel" aria-label="Events">
    <div className="section-title"><h2>Events</h2><button className="icon-button" aria-label={shown ? 'Hide events' : 'Show events'} aria-pressed={shown} onClick={onToggle}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>{!shown && <path d="m3 3 18 18"/>}</svg></button></div>
    <label className="event-field">Group<select aria-label="Event group" value={filters.groupId} onChange={e => onFilters({ ...filters, groupId: e.target.value })}><option value="">All groups</option>{catalog.eventGroups.map(g => <option value={g.id} key={g.id}>{g.name}</option>)}</select></label>
    <label className="event-field">Window<select aria-label="Event time window" value={filters.window} onChange={e => onFilters({ ...filters, window: e.target.value as EventFilters['window'] })}><option value="year">Current year</option><option value="all">All recorded events</option><option value="custom">Custom range</option></select></label>
    {filters.window === 'custom' && <form className="event-range" onSubmit={e => {
      e.preventDefault(); const next = { ...filters, start, end };
      try { eventWindowExtent(next, date); onFilters(next); setError(''); } catch (err) { setError(errorText(err)); }
    }}><label>From<input aria-label="Event range start" value={start} onChange={e => setStart(e.target.value)} placeholder="YYYY-MM-DD"/></label><label>Through<input aria-label="Event range end" value={end} onChange={e => setEnd(e.target.value)} placeholder="YYYY-MM-DD"/></label><button type="submit">Apply range</button>{error && <p role="alert" className="error">{error}</p>}</form>}
    <label className="event-field">Polity<select aria-label="Involved polity" value={filters.polityId} onChange={e => onFilters({ ...filters, polityId: e.target.value })}><option value="">Any polity</option>{polities.filter(p => involved.has(p.id)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <input className="event-search" type="search" aria-label="Search events" placeholder="Find an event…" value={filters.query} onChange={e => onFilters({ ...filters, query: e.target.value })}/>
    <p className="event-count muted">{events.length} of {catalog.events.length} events{filters.window === 'year' ? ` · ${date.year <= 0 ? `${1 - date.year} BCE` : date.year}` : ''}{!shown ? ' · Map layer hidden' : ''}</p>
    <div className="event-list">{events.map(e => <button key={e.id} aria-pressed={selected === e.id} className={selected === e.id ? 'selected-event' : ''} onClick={() => onSelect(e)}><span>{e.name}</span><small>{formatDate(e.time)}</small></button>)}</div>
    {!events.length && <div className="empty-events"><p>No events match this window and filter.</p><button onClick={() => onFilters({ ...filters, window: 'all', query: '', polityId: '' })}>Show all in group</button></div>}
  </section>;
}

export function EventDetails({ event, catalog, polities, onDate, onPolity }: { event: PointEvent; catalog: EventCatalog; polities: Polity[]; onDate: () => void; onPolity: (id: string) => void }) {
  const [lon, lat] = event.geometry.coordinates;
  return <div className="event-details">
    <h3>{event.name}</h3>
    <dl><div><dt>Date</dt><dd>{formatDate(event.time)}</dd></div><div><dt>Precision</dt><dd>{event.time.day ? 'Day' : event.time.month ? 'Month' : 'Year'}</dd></div><div><dt>Location</dt><dd>{Math.abs(lat).toFixed(3)}° {lat >= 0 ? 'N' : 'S'}<br/>{Math.abs(lon).toFixed(3)}° {lon >= 0 ? 'E' : 'W'}</dd></div></dl>
    <button className="event-date-button" onClick={onDate}>Go to event date →</button>
    <div className="event-relations"><h2>Involved polities</h2>{event.polityIds.map(id => <button key={id} onClick={() => onPolity(id)}>{polities.find(p => p.id === id)?.name ?? id}</button>)}</div>
    <div className="event-relations"><h2>Event groups</h2>{event.groupIds.length ? event.groupIds.map(id => <p key={id}>{catalog.eventGroups.find(g => g.id === id)?.name ?? id}</p>) : <p className="muted">Ungrouped</p>}</div>
  </div>;
}
