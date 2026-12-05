import { z } from 'zod';
import { dateSchema, dayNumber, type HistoricalDate, type Polity } from './domain';

const ids = z.array(z.string().min(1)).refine(a => new Set(a).size === a.length, 'Duplicate reference');
export const eventGroupSchema = z.object({ id: z.string().min(1), name: z.string().min(1) }).strict();
export const eventSchema = z.object({
  id: z.string().min(1), name: z.string().min(1), time: dateSchema,
  geometry: z.object({ type: z.literal('Point'), coordinates: z.tuple([z.number().finite().min(-180).max(180), z.number().finite().min(-90).max(90)]) }).strict(),
  polityIds: ids.refine(a => a.length > 0, 'At least one involved polity is required'), groupIds: ids,
}).strict();
export const eventDatasetSchema = z.object({ schemaVersion: z.literal(1), eventGroups: z.array(eventGroupSchema), events: z.array(eventSchema) }).strict();
export type PointEvent = z.infer<typeof eventSchema>;
export type EventGroup = z.infer<typeof eventGroupSchema>;
export type EventDataset = z.infer<typeof eventDatasetSchema>;
export type EventCatalog = { eventGroups: EventGroup[]; events: PointEvent[] };
export const emptyEvents: EventCatalog = { eventGroups: [], events: [] };
export type EventWindow = 'year' | 'all' | 'custom';
export type EventFilters = { groupId: string; polityId: string; query: string; window: EventWindow; start: string; end: string };

// A coarse date denotes uncertainty within its year/month, never a fabricated day.
export function dateExtent(d: HistoricalDate): [number, number] {
  const start = dayNumber(d);
  if (d.day) return [start, start + 1];
  if (!d.month) return [start, dayNumber({ year: d.year + 1 })];
  return [start, dayNumber(d.month === 12 ? { year: d.year + 1 } : { year: d.year, month: d.month + 1 })];
}
export function parseEventBoundary(text: string): HistoricalDate {
  const match = /^(-?\d{1,5})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(text.trim());
  if (!match) throw new Error('Use YYYY, YYYY-MM or YYYY-MM-DD. Year 0 is 1 BCE.');
  return dateSchema.parse({ year: Number(match[1]), ...(match[2] ? { month: Number(match[2]) } : {}), ...(match[3] ? { day: Number(match[3]) } : {}) });
}
export function eventWindowExtent(filters: EventFilters, date: HistoricalDate): [number, number] {
  if (filters.window === 'all') return [-Infinity, Infinity];
  if (filters.window === 'year') return [dayNumber({ year: date.year }), dayNumber({ year: date.year + 1 })];
  const start = dateExtent(parseEventBoundary(filters.start))[0];
  const end = dateExtent(parseEventBoundary(filters.end))[1];
  if (end <= start) throw new Error('The end must not precede the start.');
  return [start, end];
}
export function filterEvents(events: PointEvent[], filters: EventFilters, date: HistoricalDate): PointEvent[] {
  const [start, end] = eventWindowExtent(filters, date);
  const query = filters.query.trim().toLowerCase();
  return events.filter(e => {
    const [a, b] = dateExtent(e.time);
    return a < end && b > start && (!filters.groupId || e.groupIds.includes(filters.groupId))
      && (!filters.polityId || e.polityIds.includes(filters.polityId)) && (!query || `${e.name} ${e.id}`.toLowerCase().includes(query));
  }).sort((a, b) => dayNumber(a.time) - dayNumber(b.time) || a.id.localeCompare(b.id));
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
