import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { datasetSchema, manifestSchema, mergeDatasets, type Polity } from '../src/domain';
import { mapEventCatalog, dateExtent, eventDatasetSchema, eventWindowExtent, filterEvents, mergeEventDatasets, parseEventBoundary, type EventDataset, type EventFilters, type PointEvent } from '../src/events';

const polity: Polity = { id: 'p', name: 'Independent polity', color: '#123456', existence: { start: { year: -5 }, end: { year: 1950 }, status: 'ended' }, territories: [] };
const event = (id = 'e'): PointEvent => ({ id, name: 'Independent event', time: { year: 1945, month: 5, day: 7 }, geometry: { type: 'Point', coordinates: [4.03, 49.26] }, polityIds: ['p'], groupIds: ['g', 'other'] });
const dataset = (): EventDataset => ({ schemaVersion: 1, eventGroups: [{ id: 'g', name: 'One group' }, { id: 'other', name: 'Another group' }], events: [event()] });
const filters: EventFilters = { groupId: '', polityId: '', query: '', window: 'year', start: '1945-05-07', end: '1945-05-08' };

describe('Point-event schema and references', () => {
  it('supports a point linked to multiple atemporal groups', () => {
    const parsed = eventDatasetSchema.parse(dataset());
    expect(mergeEventDatasets([parsed], [polity]).events).toHaveLength(1);
    expect(eventDatasetSchema.safeParse({ ...dataset(), eventGroups: [{ id: 'g', name: 'Bad', start: { year: 1939 } }] }).success).toBe(false);
  });
  it('rejects non-point geometry, bad dates, duplicate references and empty participation', () => {
    const invalid = [
      { ...event(), geometry: { type: 'Point', coordinates: [181, 0] } },
      { ...event(), geometry: { type: 'Polygon', coordinates: [] } },
      { ...event(), time: { year: 1945, month: 2, day: 29 } },
      { ...event(), groupIds: ['g', 'g'] }, { ...event(), polityIds: [] },
    ];
    for (const e of invalid) expect(eventDatasetSchema.safeParse({ ...dataset(), events: [e] }).success).toBe(false);
  });
  it('resolves references across files after combining the complete batch', () => {
    const one = { ...dataset(), events: [] }, two = { ...dataset(), eventGroups: [] };
    expect(mergeEventDatasets([two, one], [polity]).events).toHaveLength(1);
    expect(() => mergeEventDatasets([two], [polity])).toThrow(/unknown event group/);
    expect(() => mergeEventDatasets([dataset()], [])).toThrow(/unknown polity/);
  });
  it('rejects duplicate event/group IDs across files', () => {
    expect(() => mergeEventDatasets([dataset(), { ...dataset(), eventGroups: [] }], [polity])).toThrow(/Duplicate event/);
    expect(() => mergeEventDatasets([dataset(), { ...dataset(), events: [] }], [polity])).toThrow(/Duplicate group/);
  });
  it('rejects events outside the referenced polity existence', () => {
    expect(() => mergeEventDatasets([{ ...dataset(), events: [{ ...event(), time: { year: 1950 } }] }], [polity])).toThrow(/outside/);
  });
});
describe('Event windows', () => {
  it('shows events in the current year without requiring exact date equality', () => {
    expect(filterEvents([event()], filters, { year: 1945, month: 1, day: 1 })).toHaveLength(1);
    expect(filterEvents([event()], filters, { year: 1944 })).toHaveLength(0);
  });
  it('includes the start and excludes the end of custom windows', () => {
    const events = [event('on'), { ...event('before'), time: { year: 1945, month: 5, day: 6 } }, { ...event('after'), time: { year: 1945, month: 5, day: 8 } }];
    expect(filterEvents(events, { ...filters, window: 'custom' }, { year: 2000 }).map(e => e.id)).toEqual(['on']);
    expect(() => eventWindowExtent({ ...filters, window: 'custom', end: filters.start }, { year: 1 })).toThrow(/end/);
    expect(() => eventWindowExtent({ ...filters, window: 'custom', end: '1945-05-06' }, { year: 1 })).toThrow(/end/);
    expect(filterEvents(events, { ...filters, window: 'custom', start: '1945', end: '1946' }, { year: 1 })).toHaveLength(3);
    expect(filterEvents(events, { ...filters, window: 'custom', start: '1944', end: '1945' }, { year: 1 })).toHaveLength(0);
  });
  it('preserves coarse date precision as overlap, including BCE and leap months', () => {
    const coarse = { ...event(), time: { year: 1945 } };
    expect(filterEvents([coarse], { ...filters, window: 'custom' }, { year: 1 })).toHaveLength(1);
    expect(dateExtent({ year: 0 })[1] - dateExtent({ year: 0 })[0]).toBe(366);
    expect(dateExtent({ year: 2000, month: 2 })[1] - dateExtent({ year: 2000, month: 2 })[0]).toBe(29);
    expect(parseEventBoundary('-0001-12-31')).toEqual({ year: -1, month: 12, day: 31 });
    expect(() => parseEventBoundary('1945-02-30')).toThrow();
  });
  it('applies group, polity, text filters together and supports ungrouped events', () => {
    const all = { ...filters, window: 'all' as const, groupId: 'other', polityId: 'p', query: 'INDEPENDENT' };
    expect(filterEvents([event()], all, { year: 1 })).toHaveLength(1);
    expect(filterEvents([event()], { ...all, polityId: 'missing' }, { year: 1 })).toHaveLength(0);
    expect(filterEvents([{ ...event(), groupIds: [] }], { ...filters, window: 'all' }, { year: 1 })).toHaveLength(1);
  });
});
describe('Manifest event files', () => {
  it('validates every file and reference without any instance-specific branch', () => {
    const manifest = manifestSchema.parse(JSON.parse(readFileSync('public/data/index.json', 'utf8')));
    const polities = mergeDatasets(manifest.files.map(f => datasetSchema.parse(JSON.parse(readFileSync(`public/data/${f}`, 'utf8')))));
    const eventsManifest = JSON.parse(readFileSync('public/events/index.json', 'utf8'));
    const catalog = mapEventCatalog(eventsManifest.eventFiles.map((f: string) => JSON.parse(readFileSync(`public/events/${f}`, 'utf8'))));
    expect(catalog.events.every(e => e.polityIds.every(id => polities.some(p => p.id === id)))).toBe(true);
    expect(catalog.events.length).toBeGreaterThan(0);
    expect(catalog.eventGroups.every(g => Object.keys(g).sort().join() === 'id,name')).toBe(true);
  });
  it('continues to load old manifests without event files', () => {
    expect(manifestSchema.parse({ files: ['old.json'], title: 'Old atlas' }).eventFiles).toEqual([]);
  });
});

it('maps only spatial events and preserves period overlap and original dates', () => {
  const base = { name: 'Event', polity_ids: ['p'], notes: [] };
  const space = { type: 'Point', coordinates: [116.4, 39.9] };
  const catalog = mapEventCatalog([{ schemaVersion: 1, events: {
    hidden: { ...base, time: { type: 'Point', at: '1940' } },
    period: { ...base, space, time: { type: 'Period', start: '1937-07-07', end: '1945-09-02' } },
    open: { ...base, space, time: { type: 'Period', start: '1950', end: null } },
  } }]);
  expect(catalog.events.map(e => e.id)).toEqual(['period', 'open']);
  expect(filterEvents(catalog.events, filters, { year: 1940 }).map(e => e.id)).toEqual(['period']);
  expect(filterEvents(catalog.events, filters, { year: 2026 }).map(e => e.id)).toEqual(['open']);
  expect(catalog.events[0].timeLabel).toBe('1937-07-07 → 1945-09-02');
});
