import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt, mergeDatasets, type HistoricalDate } from '../src/domain';
import { sphericalGeometry } from '../src/geo';
import { resolvedDataset } from './resolvedDataset';
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
const data=resolvedDataset(read('public/data/britain.json'));
const uk=data.polities.find(p=>p.id==='united-kingdom')!;
const date=(s:string):HistoricalDate=>{const [year,month,day]=s.split('-').map(Number);return {year,month,day};};
const has=(pid:string,day:string,point:[number,number])=>data.polities.find(p=>p.id===pid)!.territories.some(t=>activeAt(t.period,date(day))&&geoContains(sphericalGeometry(t.geometry),point));
it('preserves separate historical identities and registers them once',()=>{
 const all=mergeDatasets(read('public/data/index.json').files.map((f:string)=>read('public/data/'+f)));
 for(const id of ['kingdom-of-england','kingdom-of-great-britain','united-kingdom'])expect(all.filter(p=>p.id===id)).toHaveLength(1);
 expect(has('kingdom-of-england','1695-01-01',[-.1276,51.5072])).toBe(true);
 expect(has('kingdom-of-england','1695-01-01',[-3.1883,55.9533])).toBe(false);
 expect(has('kingdom-of-great-britain','1707-05-11',[-3.1883,55.9533])).toBe(false);
 expect(has('kingdom-of-great-britain','1707-05-12',[-3.1883,55.9533])).toBe(true);
 expect(has('united-kingdom','1900-01-01',[-6.2603,53.3498])).toBe(true);
 expect(has('united-kingdom','1923-01-01',[-6.2603,53.3498])).toBe(false);
 expect(has('united-kingdom','1923-01-01',[-5.9301,54.5973])).toBe(true);
 for(const p of [[77.2,28.6],[-5.35,36.14],[-58.4,-51.7],[9.73,52.37]] as [number,number][])
  expect(has('united-kingdom','1900-01-01',p)).toBe(false);
});
it('ends military control at actual handovers, not last troop departure',()=>{
 expect(has('united-kingdom','1942-04-21',[-21.90,64.14])).toBe(true);
 expect(has('united-kingdom','1942-04-22',[-21.90,64.14])).toBe(false);
 expect(has('united-kingdom','1950-01-01',[9.99,53.55])).toBe(true);
 expect(has('united-kingdom','1950-01-01',[8.80,53.08])).toBe(false);
 expect(has('united-kingdom','1950-01-01',[10.93,53.29])).toBe(false);
 expect(has('united-kingdom','1948-01-01',[5.9007,51.0138])).toBe(true);
 expect(has('united-kingdom','1950-01-01',[5.9007,51.0138])).toBe(false);
 expect(has('united-kingdom','1950-01-01',[6.162,51.873])).toBe(false);
 expect(has('united-kingdom','1950-01-01',[5.9614,51.033])).toBe(true);
 expect(has('united-kingdom','1955-05-05',[9.99,53.55])).toBe(false);
 expect(has('united-kingdom','1947-01-01',[13.783,47.609])).toBe(false);
 expect(has('united-kingdom','1948-09-14',[13.783,47.609])).toBe(true);
 expect(has('united-kingdom','1955-07-27',[15.4395,47.0707])).toBe(false);
 expect(has('united-kingdom','2004-06-27',[47.7835,30.5085])).toBe(true);
 expect(has('united-kingdom','2004-06-28',[47.7835,30.5085])).toBe(false);
});
it('distinguishes occupied city sectors and excludes West Staaken',()=>{
 for(const year of ['1950-01-01','1989-07-01']){
  expect(has('united-kingdom',year,[13.205,52.535])).toBe(true);
  expect(has('united-kingdom',year,[13.127,52.535])).toBe(false);
  expect(has('united-kingdom',year,[13.405,52.52])).toBe(false);
 }
 expect(has('united-kingdom','1989-07-01',[13.16,52.53])).toBe(true);
 expect(has('united-kingdom','1990-10-03',[13.205,52.535])).toBe(false);
 expect(has('united-kingdom','1950-01-01',[16.312,48.185])).toBe(true);
 expect(has('united-kingdom','1950-01-01',[16.25,48.17])).toBe(false);
 expect(has('united-kingdom','1950-01-01',[16.49,48.16])).toBe(false);
});
it('uses bounded military facilities instead of treating treaty port towns as British',()=>{
 const cork=uk.territories.find(t=>t.id==='cork-harbour-retained-fortifications')!;
 expect(activeAt(cork.period,date('1938-07-10'))).toBe(true);
 expect(activeAt(cork.period,date('1938-07-11'))).toBe(false);
 expect(has('united-kingdom','1930-01-01',[-8.294,51.85])).toBe(false);
 expect(uk.territories.every(t=>!['claimed','unknown'].includes(t.controlType))).toBe(true);
});
