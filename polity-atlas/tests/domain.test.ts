import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { activeAt, activeRegions, datasetSchema, dateSchema, dayNumber, dateFromDayNumber, formatYear, formatPeriod, mergeDatasets, type Dataset } from '../src/domain';

const fixture = (): Omit<Dataset, 'polities'> & { polities: (Omit<Dataset['polities'][number], 'territories'> & { territories: (Omit<Dataset['polities'][number]['territories'][number], 'geometry'> & { geometry: Exclude<Dataset['polities'][number]['territories'][number]['geometry'], string> })[] })[] } => ({ schemaVersion: 1, polities: [{ id: 'example', name: 'Example', color: '#123456', existence: { start: { year: -10 }, end: null, status: 'ongoing' }, territories: [
  { id: 'a', period: { start: { year: 1900 }, end: { year: 1901 } }, controlType: 'direct', geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] } },
  { id: 'b', period: { start: { year: 1901 }, end: { year: 1902 } }, controlType: 'contested', geometry: { type: 'Polygon', coordinates: [[[0, 0], [20, 0], [20, 10], [0, 10], [0, 0]]] } },
] }] });
describe('Historical time', () => {
  it('includes starts and excludes ends for day, month and year boundaries', () => {
    const single = { start: { year: 1946, month: 8, day: 1 }, end: { year: 1946, month: 8, day: 2 } };
    const data = fixture(); data.polities[0].territories[0].period = single;
    expect(datasetSchema.safeParse(data).success).toBe(true);
    expect(activeAt(single, single.start)).toBe(true);
    expect(activeAt(single, single.end)).toBe(false);
    expect(activeAt({ start: { year: 1900 }, end: { year: 1901 } }, { year: 1900, month: 12, day: 31 })).toBe(true);
    expect(activeAt({ start: { year: 1900 }, end: { year: 1901 } }, { year: 1901 })).toBe(false);
    expect(activeAt({ start: { year: 1940 }, end: { year: 1940, month: 2 } }, { year: 1940, month: 2, day: 1 })).toBe(false);
    data.polities[0].territories[0].period.end = single.start;
    expect(datasetSchema.safeParse(data).success).toBe(false);
    const ended = fixture();
    ended.polities[0].existence = { start: { year: 1900 }, end: { year: 1902 }, status: 'ended' };
    expect(datasetSchema.safeParse(ended).success).toBe(true);
    expect(activeRegions(ended.polities, { year: 1902 }, new Set(['example']), new Set(['direct', 'contested']))).toHaveLength(0);
  });
  it('displays half-open boundaries without explanatory suffixes', () => {
    expect(formatPeriod({ start: { year: 1936 }, end: { year: 1938 } })).toBe('[1936, 1938)');
    expect(formatPeriod({ start: { year: 1946, month: 8, day: 1 }, end: { year: 1946, month: 8, day: 2 } })).toBe('[1946 · 08-01, 1946 · 08-02)');
    expect(formatPeriod({ start: { year: 2000 }, end: null })).toBe('2000 — present');
  });
  it('steps over month, leap-day and era boundaries without changing the selected day', () => {
    for (const date of [
      { year: -400, month: 2, day: 29 }, { year: 0, month: 12, day: 31 },
      { year: 1, month: 1, day: 1 }, { year: 1939, month: 9, day: 1 },
      { year: 1940, month: 2, day: 29 }, { year: 1945, month: 5, day: 8 },
    ]) expect(dateFromDayNumber(dayNumber(date))).toEqual(date);
    expect(dateFromDayNumber(dayNumber({ year: 1940, month: 2, day: 28 }) + 1)).toEqual({ year: 1940, month: 2, day: 29 });
    expect(dateFromDayNumber(dayNumber({ year: 1939, month: 12, day: 31 }) + 1)).toEqual({ year: 1940, month: 1, day: 1 });
    expect(dateFromDayNumber(dayNumber({ year: 0, month: 12, day: 31 }) + 1)).toEqual({ year: 1, month: 1, day: 1 });
    expect(() => dateFromDayNumber(1.5)).toThrow();
  });
  it('matches adjacent year records without overlap', () => {
    const p = fixture().polities;
    expect(activeRegions(p, { year: 1901 }, new Set(['example']), new Set(['direct', 'contested'])).map(r => r.territory.id)).toEqual(['b']);
    expect(activeRegions(p, { year: 1902 }, new Set(['example']), new Set(['direct', 'contested']))).toHaveLength(0);
  });
  it('does not bridge missing records', () => {
    expect(activeRegions(fixture().polities, { year: 1800 }, new Set(['example']), new Set(['direct']))).toHaveLength(0);
  });
  it('handles BCE, year zero, and leap days without Date.UTC year 0–99 behavior', () => {
    expect(formatYear(0)).toBe('1 BCE'); expect(formatYear(-1)).toBe('2 BCE');
    expect(dayNumber({ year: 1 }) - dayNumber({ year: 0, month: 12, day: 31 })).toBe(1);
    expect(dayNumber({ year: -400, month: 3, day: 1 }) - dayNumber({ year: -400, month: 2, day: 28 })).toBe(2);
    expect(dayNumber({ year: 100 }) - dayNumber({ year: 99 })).toBe(365);
    expect(dateSchema.safeParse({ year: 1900, month: 2, day: 29 }).success).toBe(false);
    expect(dateSchema.safeParse({ year: 2000, month: 2, day: 29 }).success).toBe(true);
  });
  it('has day-level boundaries and interprets imprecise dates as interval boundaries', () => {
    const p = { start: { year: 2000, month: 2 }, end: { year: 2000, month: 3 } };
    expect(activeAt(p, { year: 2000, month: 2, day: 29 })).toBe(true);
    expect(activeAt(p, { year: 2000, month: 3, day: 1 })).toBe(false);
  });
  it('honors visibility and control filters', () => {
    expect(activeRegions(fixture().polities, { year: 1900 }, new Set(), new Set(['direct']))).toHaveLength(0);
    expect(activeRegions(fixture().polities, { year: 1901 }, new Set(['example']), new Set(['direct']))).toHaveLength(0);
  });
  it('keeps open intervals valid without an artificial end date', () => {
    const data = fixture(); data.polities[0].territories[1].period.end = null;
    expect(datasetSchema.safeParse(data).success).toBe(true);
    expect(activeRegions(data.polities, { year: 2026 }, new Set(['example']), new Set(['contested']))).toHaveLength(1);
  });
});
describe('Data validation', () => {
  it('allows many polities per file and many files, without special IDs', () => {
    const second = fixture(); second.polities[0].id = 'another';
    expect(mergeDatasets([fixture(), second])).toHaveLength(2);
  });
  it('rejects duplicate IDs across files and incomplete geometry', () => {
    expect(() => mergeDatasets([fixture(), fixture()])).toThrow(/Duplicate polity/);
    const bad = fixture(); bad.polities[0].territories[0].geometry.coordinates = [];
    expect(datasetSchema.safeParse(bad).success).toBe(false);
  });
  it('rejects invalid dates, unclosed rings, reversed intervals, and unwanted fields', () => {
    const bad = fixture(); bad.polities[0].territories[0].period.end = { year: 1800 };
    expect(datasetSchema.safeParse(bad).success).toBe(false);
    expect(dateSchema.safeParse({ year: 2000, day: 10 }).success).toBe(false);
    const geometry = fixture(); const g = geometry.polities[0].territories[0].geometry;
    if (g.type === 'Polygon') g.coordinates[0].pop();
    expect(datasetSchema.safeParse(geometry).success).toBe(false);
    expect(datasetSchema.safeParse({ ...fixture(), stages: [] }).success).toBe(false);
  });
});
describe('Shipped datasets', () => {
  const manifest = JSON.parse(readFileSync('public/data/index.json', 'utf8'));
  const datasets = manifest.files.map((f: string) => datasetSchema.parse(JSON.parse(readFileSync(`public/data/${f}`, 'utf8'))));
  it('validates every manifest file and cross-file ID', () => { expect(mergeDatasets(datasets).length).toBeGreaterThan(0); });
  it('keeps the latest CPC geometry open while preserving earlier gaps', () => {
    const sample = datasetSchema.parse(JSON.parse(readFileSync('public/data/chinese-communist-polity.json', 'utf8')));
    const all = sample.polities, enabled = new Set(all.map(p => p.id));
    expect(activeRegions(all, { year: 2024, month: 12, day: 31 }, enabled, new Set(['unknown']))).toHaveLength(3);
    expect(activeRegions(all, { year: 2026, month: 12, day: 6 }, enabled, new Set(['unknown']))).toHaveLength(3);
    expect(activeRegions(all, { year: 1927 }, enabled, new Set(['unknown']))).toHaveLength(0);
    expect(all[0].territories.at(-1)?.period.end).toBeNull();
    expect(all[0].territories).toHaveLength(18);
  });
});
