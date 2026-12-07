import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt, mergeDatasets } from '../src/domain';
import { sphericalGeometry } from '../src/geo';
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const israel = resolvedDataset(read('public/data/israel.json')).polities[0];
const contains = (year:number, month:number, day:number, point:[number,number]) => israel.territories.some(t => activeAt(t.period,{year,month,day}) && geoContains(sphericalGeometry(t.geometry),point));
describe('Independent Israeli territorial reconstruction', () => {
 it('loads unique polity and independently reconstructed geometries', () => {
  const all=mergeDatasets(read('public/data/index.json').files.map((f:string)=>read('public/data/'+f)));
  expect(all.filter(p=>p.id==='israel')).toHaveLength(1);
  const raw=read('public/data/israel.json').polities[0];
  expect(raw.territories).toHaveLength(31);
  for(const t of raw.territories) expect(t.geometry).toMatch(/israel-rebuilt-/);
  for(const t of israel.territories) if(t.period.end) expect(activeAt(t.period,t.period.end)).toBe(false);
 });
 it('does not back-project later armistice boundaries into the 1948 war', () => {
  expect(contains(1948,6,15,[34.95,29.56])).toBe(false);
  expect(contains(1950,1,1,[34.95,29.56])).toBe(true);
  expect(contains(1950,1,1,[34.78,32.08])).toBe(true);
  expect(contains(1950,1,1,[35.21,31.90])).toBe(false);
 });
 it('separates Sinai conquest, phased withdrawals and final evacuation', () => {
  expect(contains(1967,6,10,[34.62,29.05])).toBe(true);
  expect(contains(1980,2,1,[34.62,29.05])).toBe(true);
  expect(contains(1982,4,25,[34.62,29.05])).toBe(false);
  expect(contains(1972,1,1,[31.24,30.04])).toBe(false);
  const pre=israel.territories.find(t=>t.id==='sinai-before-october-war')!;
  expect(activeAt(pre.period,{year:1973,month:10,day:6})).toBe(false);
 });
 it('keeps Area A out of Israeli control layers and ends the Lebanon security zone', () => {
  expect(contains(2020,1,1,[35.204,31.903])).toBe(false);
  expect(contains(1990,1,1,[35.59,33.36])).toBe(true);
  expect(contains(2000,5,24,[35.59,33.36])).toBe(false);
 });
});
