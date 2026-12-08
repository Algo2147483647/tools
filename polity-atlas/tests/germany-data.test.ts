import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt } from '../src/domain';
import { sphericalGeometry } from '../src/geo';
const data = JSON.parse(readFileSync('public/data/deutsches-reich.json', 'utf8'));
const polity = resolvedDataset(data).polities[0];
const shapes = new Map(polity.territories.map(t => [t.id, sphericalGeometry(t.geometry)]));
const at = (date: string) => { const [year, month, day] = date.split('-').map(Number); return { year, month, day }; };
const hits = (date: string, point: [number, number]) => polity.territories.filter(t => activeAt(t.period, at(date)) && geoContains(shapes.get(t.id)!, point));
describe('Independently reconstructed German territory', () => {
  it('preserves identity and replaces the former imported geometry', () => {
    expect(polity.id).toBe('germany-nazi-government');
    expect(polity.name).toBe('Deutsches Reich');
    expect(polity.territories.length).toBeGreaterThan(100);
    for (const t of data.polities[0].territories) {
      expect(t.geometry).toMatch(/^\.\.\/geometries\/germany-rebuilt-/);
      expect(t.id).not.toMatch(/cliopatria|cshapes|vichy-indirect/);
    }
  });
  it('changes the core at expansion dates and distinguishes occupation', () => {
    expect(hits('1933-01-30', [13.405, 52.52]).map(t => t.controlType)).toEqual(['direct']);
    expect(hits('1937-01-01', [16.373, 48.208])).toHaveLength(0);
    expect(hits('1938-04-01', [16.373, 48.208]).map(t => t.controlType)).toEqual(['direct']);
    expect(hits('1938-11-01', [14.438, 50.075])).toHaveLength(0);
    expect(hits('1939-04-01', [14.438, 50.075]).map(t => t.controlType)).toEqual(['military']);
    expect(hits('1939-11-01', [21.012, 52.23]).map(t => t.controlType)).toEqual(['military']);
  });
  it('does not turn Vichy or Axis allies into German occupation prematurely', () => {
    expect(hits('1941-12-01', [2.35, 48.86])).toHaveLength(1);
    expect(hits('1941-12-01', [3.43, 46.13])).toHaveLength(0);
    expect(hits('1943-07-01', [7.262, 43.71])).toHaveLength(0);
    expect(hits('1943-07-01', [12.496, 41.903])).toHaveLength(0);
    expect(hits('1943-07-01', [19.04, 47.5])).toHaveLength(0);
    expect(hits('1944-04-01', [19.04, 47.5]).map(t => t.controlType)).toEqual(['military']);
  });
  it('excludes neutral capitals, Moscow and Leningrad from sampled fronts', () => {
    const excluded: [number, number][] = [[7.447,46.948],[18.069,59.329],[-3.704,40.417],[26.1,44.43],[37.618,55.752],[30.335,59.934]];
    for (const date of ['1941-12-01', '1942-11-18', '1943-07-01', '1944-06-15']) {
      for (const point of excluded) expect(hits(date, point), `${date}: ${point}`).toHaveLength(0);
    }
  });
  it('does not retain evacuated rear areas as coastal or map-frame fragments', () => {
    expect(hits('1944-09-15', [-0.58,44.84])).toHaveLength(0);
    expect(hits('1944-01-01', [9.11,39.22])).toHaveLength(0);
    expect(hits('1944-06-15', [33.52,44.6])).toHaveLength(0);
    expect(hits('1945-01-01', [22.48,58.25])).toHaveLength(0);
    expect(hits('1943-07-01', [30.52,50.45])).toHaveLength(1);
    expect(hits('1944-01-15', [30.52,50.45])).toHaveLength(0);
  });
  it('holds half-month observations and ends island occupation separately', () => {
    expect(hits('1945-03-01', [13.405,52.52])).toHaveLength(1);
    expect(hits('1945-03-02', [13.405,52.52])).toHaveLength(1);
    expect(hits('1945-02-01', [21.012,52.23])).toHaveLength(0);
    expect(hits('1945-05-09', [13.405,52.52])).toHaveLength(0);
    expect(hits('1945-05-15', [-2.2,49.72])).toHaveLength(1);
    expect(hits('1945-05-16', [-2.2,49.72])).toHaveLength(0);
    for (const t of polity.territories) expect(activeAt(t.period,t.period.end!)).toBe(false);
  });
});
