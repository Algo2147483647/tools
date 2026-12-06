import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt } from '../src/domain';
import { sphericalGeometry } from '../src/geo';
const p = resolvedDataset(JSON.parse(readFileSync('public/data/chinese-communist-polity.json', 'utf8'))).polities[0];

it('loads the detailed mainland from the Macao handover with no interval overlap', () => {
  const old = p.territories.find(t => t.id === 'extent-1992-1999')!;
  const modern = p.territories.find(t => t.id === 'mainland-1999-present')!;
  expect(activeAt(old.period, {year:1999,month:12,day:19})).toBe(true);
  expect(activeAt(modern.period, {year:1999,month:12,day:20})).toBe(true);
  expect(activeAt(old.period, {year:2000})).toBe(false);
  expect(activeAt(modern.period, {year:2000})).toBe(true);
  expect(modern.period.end).toBeNull();
  expect(activeAt(old.period, {year:1999,month:12,day:20})).toBe(false);
  expect(modern.geometry).toEqual(JSON.parse(readFileSync('archives/mainland-adm3.geojson', 'utf8')).features[0].geometry);
});

it('preserves the detailed geometry in a separate GeoJSON archive', () => {
  const archive = JSON.parse(readFileSync('archives/mainland-adm3.geojson', 'utf8'));
  expect(archive.type).toBe('FeatureCollection');
  expect(archive.features).toHaveLength(1);
  const g = sphericalGeometry(archive.features[0].geometry);
  for (const point of [[116.4,39.9],[91.13,29.65],[87.62,43.82],[110.3,20.03]] as [number,number][]) expect(geoContains(g,point)).toBe(true);
  for (const point of [[121.5,25],[118.32,24.44],[119.94,26.15],[114.16,22.28],[113.55,22.19],[93.62,27.1],[91.86,27.58],[123,30]] as [number,number][]) expect(geoContains(g,point)).toBe(false);
});
