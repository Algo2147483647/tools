import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt, type HistoricalDate } from '../src/domain';
import { sphericalGeometry } from '../src/geo';
const polity = resolvedDataset(JSON.parse(readFileSync('public/data/deutsches-reich.json', 'utf8'))).polities[0];
const hits = (date: HistoricalDate, point: [number, number]) => polity.territories.filter(t => activeAt(t.period, date) && geoContains(sphericalGeometry(t.geometry), point));
describe('Imported German geometry', () => {
  it('preserves event identity and has no rendering-specific source fields', () => {
    expect(polity.id).toBe('germany-nazi-government');
    expect(polity.name).toBe('Deutsches Reich');
    expect(polity.territories.some(t => t.id.startsWith('cliopatria-'))).toBe(true);
  });
  it('recalls annual German coverage including occupied Paris and Warsaw', () => {
    expect(hits({year:1941,month:7,day:1},[2.35,48.86])).toHaveLength(1);
    expect(hits({year:1942,month:7,day:1},[21.01,52.23])).toHaveLength(1);
    expect(hits({year:1933,month:1,day:30},[13.4,52.52])).toHaveLength(1);
  });
  it('keeps Vichy indirect control separate and stops it at the invasion boundary', () => {
    expect(hits({year:1941},[3.43,46.13]).map(t=>t.controlType)).toEqual(['indirect']);
    expect(polity.territories.filter(t=>t.controlType==='indirect').every(t=>!activeAt(t.period,{year:1942,month:11,day:11}))).toBe(true);
  });
  it('does not continue African annual footprints beyond known withdrawal cutoffs', () => {
    expect(hits({year:1942,month:7,day:1},[13.19,32.89]).length).toBeGreaterThan(0);
    expect(hits({year:1943,month:2,day:1},[13.19,32.89])).toHaveLength(0);
    expect(hits({year:1943,month:5,day:13},[10.18,36.81])).toHaveLength(0);
    expect(hits({year:1944},[10.18,36.81])).toHaveLength(0);
  });
  it('preserves observed late-war dates without filling the entire year', () => {
    expect(hits({year:1945,month:3,day:1},[13.4,52.52]).length).toBeGreaterThan(0);
    expect(hits({year:1945,month:3,day:2},[13.4,52.52])).toHaveLength(0);
    for(const t of polity.territories) expect(activeAt(t.period,t.period.end!)).toBe(false);
  });
});
