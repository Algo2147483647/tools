import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { activeAt } from '../src/domain';
import { geoContains } from 'd3-geo';
import { sphericalGeometry } from '../src/geo';
const p = resolvedDataset(JSON.parse(readFileSync('public/data/chinese-communist-polity.json', 'utf8'))).polities[0];
const hk = p.territories.find(t => t.id === 'hong-kong')!;
const mac = p.territories.find(t => t.id === 'macao')!;
it('activates each SAR exactly on its handover day', () => {
  expect(activeAt(hk.period, { year: 1997, month: 6, day: 30 })).toBe(false);
  expect(activeAt(hk.period, { year: 1997, month: 7, day: 1 })).toBe(true);
  expect(activeAt(mac.period, { year: 1999, month: 12, day: 19 })).toBe(false);
  expect(activeAt(mac.period, { year: 1999, month: 12, day: 20 })).toBe(true);
  expect(hk.period.end).toBeNull(); expect(mac.period.end).toBeNull();
});
it('keeps central Hong Kong and Macao in their own records and excludes adjacent sea', () => {
  expect(geoContains(sphericalGeometry(hk.geometry), [114.16, 22.28])).toBe(true);
  expect(geoContains(sphericalGeometry(mac.geometry), [113.55, 22.19])).toBe(true);
  expect(geoContains(sphericalGeometry(hk.geometry), [114.25, 22.15])).toBe(false);
  expect(geoContains(sphericalGeometry(mac.geometry), [113.62, 22.15])).toBe(false);
  for (const t of p.territories.filter(t => t !== hk && t !== mac)) {
    expect(geoContains(sphericalGeometry(t.geometry), [114.16, 22.28])).toBe(false);
    expect(geoContains(sphericalGeometry(t.geometry), [113.55, 22.19])).toBe(false);
  }
});
