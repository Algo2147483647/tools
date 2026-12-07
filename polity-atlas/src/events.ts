import { z } from 'zod';
import { dateSchema, dayNumber, type HistoricalDate, type Polity } from './domain';
import { mergeCatalog, parseTime } from './eventProtocol';

const ids = z.array(z.string().min(1)).refine(a => new Set(a).size === a.length, 'Duplicate reference');
export const eventGroupSchema = z.object({ id: z.string().min(1), name: z.string().min(1) }).strict();
export const eventSchema = z.object({
  id: z.string().min(1), name: z.string().min(1), time: dateSchema,
  geometry: z.object({ type: z.literal('Point'), coordinates: z.tuple([z.number().finite().min(-180).max(180), z.number().finite().min(-90).max(90)]) }).strict(),
  polityIds: ids.refine(a => a.length > 0, 'At least one involved polity is required'), groupIds: ids,
}).strict();
export const eventDatasetSchema = z.object({ schemaVersion: z.literal(1), eventGroups: z.array(eventGroupSchema), events: z.array(eventSchema) }).strict();
export type PointEvent = z.infer<typeof eventSchema> & { extent?: [number, number]; timeLabel?: string };
export type EventGroup = z.infer<typeof eventGroupSchema>;
export type EventDataset = z.infer<typeof eventDatasetSchema>;
export type EventCatalog = { eventGroups: EventGroup[]; events: PointEvent[] };
export const emptyEvents: EventCatalog = { eventGroups: [], events: [] };
export type EventWindow = 'year' | 'all' | 'custom';
export type EventFilters = { groupId: string; polityId: string; query: string; window: EventWindow; start: string; end: string };

// A coarse date denotes uncertainty within its year/month, never a fabricated day.
export function dateExtent(d: HistoricalDate): [number, number] {
  const start = dayNumber(d);
  if (d.day !== undefined) return [start, start + 1];
  if (d.month === undefined) return [start, dayNumber({ year: d.year + 1 })];
  return [start, dayNumber(d.month === 12 ? { year: d.year + 1 } : { year: d.year, month: d.month + 1 })];
}
export function parseEventBoundary(text: string): HistoricalDate {
  const match = /^(-?\d{1,5})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(text.trim());
  if (!match) throw new Error('Use YYYY, YYYY-MM or YYYY-MM-DD. Year 0 is 1 BCE.');
  return dateSchema.parse({ year: Number(match[1]), ...(match[2] ? { month: Number(match[2]) } : {}), ...(match[3] ? { day: Number(match[3]) } : {}) });
}
export function eventWindowExtent(filters: EventFilters, date: HistoricalDate): [number, number] {
  if (filters.window === 'all') return [-Infinity, Infinity];
  if (filters.window === 'year') return dateExtent({ year: date.year });
  const start = dayNumber(parseEventBoundary(filters.start));
  const end = dayNumber(parseEventBoundary(filters.end));
  if (end <= start) throw new Error('The end must follow the start.');
  return [start, end];
}
export function filterEvents(events: PointEvent[], filters: EventFilters, date: HistoricalDate): PointEvent[] {
  const [start, end] = eventWindowExtent(filters, date);
  const query = filters.query.trim().toLowerCase();
  return events.filter(e => {
    const [a, b] = e.extent ?? dateExtent(e.time);
    return a < end && b > start && (!filters.groupId || e.groupIds.includes(filters.groupId))
      && (!filters.polityId || e.polityIds.includes(filters.polityId)) && (!query || `${e.name} ${e.id}`.toLowerCase().includes(query));
  }).sort((a, b) => dayNumber(a.time) - dayNumber(b.time) || a.id.localeCompare(b.id));
}
// The globe uses only spatial events; the timeline retains the complete catalog.
export function mapEventCatalog(files: unknown[]): EventCatalog {
  const { events } = mergeCatalog(files, []);
  const epoch = dayNumber({ year: 1970, month: 1, day: 1 });
  const timeValue = (value: string) => parseTime(value) / 86400000 + epoch;
  const calendar = (value: string): HistoricalDate => {
    const m = /^([+-]?\d{4,6})(?:-(\d{2})(?:-(\d{2}))?)?/.exec(value)!;
    return { year: Number(m[1]), ...(m[2] ? { month: Number(m[2]) } : {}), ...(m[3] ? { day: Number(m[3]) } : {}) };
  };
  const endValue = (value: string) => value.length <= 10 ? dateExtent(calendar(value))[1] : timeValue(value) + 1 / 86400000;
  return { eventGroups: [], events: events.flatMap(e => {
    if (!e.space) return [];
    const start = e.time.type === 'Point' ? e.time.at : e.time.start;
    const end = e.time.type === 'Point' ? start : e.time.end;
    return [{ id: e.id, name: e.name, time: calendar(start), geometry: e.space,
      polityIds: e.polity_ids, groupIds: [], extent: [timeValue(start), end === null ? Infinity : endValue(end)] as [number, number],
      timeLabel: e.time.type === 'Point' ? start : `${start} → ${end ?? 'ongoing'}` }];
  }) };
}
export async function loadMapEvents(): Promise<EventCatalog> {
  const base = import.meta.env.BASE_URL;
  const read = async (url: string) => { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.json(); };
  const manifest = z.object({ schemaVersion: z.literal(1), eventFiles: z.array(z.string().regex(/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.json$/)) }).parse(await read(`${base}events/index.json`));
  return mapEventCatalog(await Promise.all(manifest.eventFiles.map(f => read(`${base}events/${f}`))));
}
export function mergeEventDatasets(datasets: EventDataset[], polities: Polity[]): EventCatalog {
  const eventGroups = datasets.flatMap(d => d.eventGroups), events = datasets.flatMap(d => d.events);
  for (const [name, items] of [['group', eventGroups], ['event', events]] as const) {
    const seen = new Set<string>();
    for (const item of items) { if (seen.has(item.id)) throw new Error(`Duplicate ${name} ID: ${item.id}`); seen.add(item.id); }
  }
  const groups = new Set(eventGroups.map(g => g.id)), parties = new Map(polities.map(p => [p.id, p]));
  for (const e of events) {
    for (const id of e.groupIds) if (!groups.has(id)) throw new Error(`Event ${e.id}: unknown event group ${id}`);
    for (const id of e.polityIds) {
      const p = parties.get(id);
      if (!p) throw new Error(`Event ${e.id}: unknown polity ${id}. Import its polity JSON in the same batch or first.`);
      const [a, b] = dateExtent(e.time);
      if (b <= dayNumber(p.existence.start) || (p.existence.end && a >= dayNumber(p.existence.end))) throw new Error(`Event ${e.id} falls outside the recorded existence of ${id}`);
    }
  }
  return { eventGroups, events };
}
