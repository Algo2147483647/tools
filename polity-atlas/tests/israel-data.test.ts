import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt, mergeDatasets } from '../src/domain';
import { sphericalGeometry } from '../src/geo';

const read = (name: string) => resolvedDataset(JSON.parse(readFileSync(`public/data/${name}`, 'utf8')));
const israel = read('israel.json').polities[0];
describe('Israel source import and Sinai corrections', () => {
  it('registers a unique independent polity', () => {
    const manifest = JSON.parse(readFileSync('public/data/index.json', 'utf8'));
    expect(mergeDatasets(manifest.files.map((f:string)=>JSON.parse(readFileSync('public/data/'+f,'utf8')))).filter(p => p.id === 'israel')).toHaveLength(1);
    expect(israel.territories).toHaveLength(16);
  });
  it('has continuous annual recall and preserves declaration and half-open boundaries', () => {
    for (let year = 1948; year <= 2026; year++) {
      expect(israel.territories.filter(t => activeAt(t.period, { year, month: 6, day: 1 }))).toHaveLength(year === 1973 ? 2 : 1);
    }
    expect(israel.territories.some(t => activeAt(t.period, { year: 1948, month: 5, day: 13 }))).toBe(false);
    expect(israel.territories.some(t => activeAt(t.period, { year: 1948, month: 5, day: 14 }))).toBe(true);
    for (const t of israel.territories) if (t.period.end) expect(activeAt(t.period, t.period.end)).toBe(false);
    expect(israel.territories.at(-1)?.period).toEqual({ start: { year: 2014 }, end: null });
  });
  it('restores prewar Sinai and leaves unresolved withdrawal stages unpainted', () => {
    for (const [year, inside] of [[1972, true], [1973, true], [1975, false], [1976, false], [1982, false], [1983, false]] as const) {
      const ts = israel.territories.filter(t => activeAt(t.period, { year, month: 7, day: 1 }));
      for (const point of [[33.8, 29.5], [34.25, 28.0]] as [number, number][]) {
        expect(ts.some(t => geoContains(sphericalGeometry(t.geometry), point))).toBe(inside);
      }
    }
  });
  it('stops the prewar snapshot on October 6 and marks the April 25 withdrawal boundary', () => {
    const prewar = israel.territories.find(t => t.id === 'sinai-prewar-1973')!;
    expect(activeAt(prewar.period, {year:1973,month:10,day:5})).toBe(true);
    expect(activeAt(prewar.period, {year:1973,month:10,day:6})).toBe(false);
    const post = israel.territories.find(t => t.id === 'sinai-withdrawal-1982')!;
    expect(activeAt(post.period, {year:1982,month:4,day:24})).toBe(false);
    expect(activeAt(post.period, {year:1982,month:4,day:25})).toBe(true);
  });
});
