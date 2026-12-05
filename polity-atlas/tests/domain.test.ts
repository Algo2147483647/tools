import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { activeAt, activeRegions, datasetSchema, dateSchema, dayNumber, formatYear, mergeDatasets, timeBounds, type Dataset } from '../src/domain';

const fixture = (): Dataset => ({ schemaVersion: 1, polities: [{ id: 'example', name: 'Example', color: '#123456', existence: { start: { year: -10 }, end: null, status: 'ongoing' }, territories: [
  { id: 'a', period: { start: { year: 1900 }, end: { year: 1901 } }, controlType: 'direct', geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] } },
  { id: 'b', period: { start: { year: 1901 }, end: { year: 1902 } }, controlType: 'contested', geometry: { type: 'Polygon', coordinates: [[[0, 0], [20, 0], [20, 10], [0, 10], [0, 0]]] } },
] }] });
describe('Historical time', () => {
  it('uses a single shared endpoint without double displaying adjacent records', () => {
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
  it('excludes January 1 end boundaries from the final slider year', () => {
    const data = fixture(); data.polities[0].territories[1].period.end = { year: 1902, month: 1, day: 1 };
    expect(timeBounds(data.polities).max).toBe(1901);
  });
  it('uses recorded years for open intervals without ending their validity', () => {
    const data = fixture(); data.polities[0].territories[1].period.end = null;
    expect(datasetSchema.safeParse(data).success).toBe(true);
    expect(timeBounds(data.polities)).toEqual({ min: -10, max: 1901 });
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
  it('does not extend the sample beyond its documented coverage', () => {
    const sample = datasetSchema.parse(JSON.parse(readFileSync('public/data/chinese-communist-polity.json', 'utf8')));
    const all = sample.polities, enabled = new Set(all.map(p => p.id));
    expect(timeBounds(all)).toEqual({ min: 1927, max: 2024 });
    expect(activeRegions(all, { year: 2024, month: 12, day: 31 }, enabled, new Set(['unknown']))).toHaveLength(1);
    expect(activeRegions(all, { year: 2025 }, enabled, new Set(['unknown']))).toHaveLength(0);
    expect(all[0].territories).toHaveLength(16);
  });
});
