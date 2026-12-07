import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt, mergeDatasets } from '../src/domain';
import { sphericalGeometry } from '../src/geo';

const read = (name: string) => resolvedDataset(JSON.parse(readFileSync(`public/data/${name}`, 'utf8')));
const us = read('united-states.json').polities[0];
const csa = read('confederate-states.json').polities[0];

describe('American historical datasets', () => {
  it('registers independent identities without breaking existing event references', () => {
    const manifest = JSON.parse(readFileSync('public/data/index.json', 'utf8'));
    const all = mergeDatasets(manifest.files.map((f:string)=>JSON.parse(readFileSync('public/data/'+f,'utf8'))));
    expect(all.filter(p => p.id === 'united-states')).toHaveLength(1);
    expect(all.filter(p => p.id === 'confederate-states')).toHaveLength(1);
    expect(us.territories).toHaveLength(176);
    expect(csa.territories).toHaveLength(5);
  });
  it('has continuous annual coverage, without overlapping adjacent intervals', () => {
    for (let year = 1776; year <= 2026; year++) {
      expect(us.territories.filter(t => t.id.startsWith('continental-') && activeAt(t.period, { year, month: 7, day: 4 }))).toHaveLength(1);
    }
    for (let year = 1861; year <= 1865; year++) {
      expect(csa.territories.filter(t => activeAt(t.period, { year, month: 3, day: 1 }))).toHaveLength(1);
    }
    expect(us.territories.find(t => t.id === 'continental-2014-2024')?.period).toEqual({ start: { year: 2014 }, end: null });
    expect(us.existence.end).toBeNull();
  });
  it('clips annual geometry at independence and Confederate government dissolution', () => {
    expect(us.territories.some(t => activeAt(t.period, { year: 1776, month: 7, day: 3 }))).toBe(false);
    expect(csa.territories.some(t => activeAt(t.period, { year: 1861, month: 2, day: 3 }))).toBe(false);
    expect(csa.territories.some(t => activeAt(t.period, { year: 1865, month: 5, day: 4 }))).toBe(true);
    expect(csa.territories.some(t => activeAt(t.period, { year: 1865, month: 5, day: 5 }))).toBe(false);
  });
  it('shows Washington and Richmond on different sides, and a postwar Richmond', () => {
    const contains = (polity: typeof us, year: number, point: [number, number]) => polity.territories.some(t =>
      activeAt(t.period, { year, month: 7, day: 1 }) && geoContains(sphericalGeometry(t.geometry), point));
    expect(contains(us, 1862, [-77.0369, 38.9072])).toBe(true);
    expect(contains(csa, 1862, [-77.436, 37.541])).toBe(true);
    expect(contains(us, 1862, [-77.436, 37.541])).toBe(false);
    expect(contains(us, 1866, [-77.436, 37.541])).toBe(true);
  });
});
