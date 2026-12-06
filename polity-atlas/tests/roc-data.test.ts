import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { activeAt, dayNumber, dateFromDayNumber } from '../src/domain';
const polity = resolvedDataset(JSON.parse(readFileSync('public/data/republic-of-china.json','utf8'))).polities[0];
const mainland=polity.territories.filter(t=>t.id.startsWith('mainland-'));
describe('ROC Cliopatria coverage',()=>{
 it('keeps one polity, 27 source intervals and eight curated island records',()=>{
  expect(polity.id).toBe('republic-of-china');expect(mainland).toHaveLength(27);
  expect(polity.territories.filter(t=>!t.id.startsWith('mainland-'))).toHaveLength(8);
  expect(mainland.every(t=>t.id.startsWith('mainland-cliopatria-'))).toBe(true);
 });
 it('covers every day of 1912–1949 exactly once, including 1916 and the former single-day gaps',()=>{
  const start=dayNumber({year:1912}),end=dayNumber({year:1950});
  for(let n=start;n<end;n++){
   const d=dateFromDayNumber(n);if(mainland.filter(t=>activeAt(t.period,d)).length!==1)throw new Error(JSON.stringify(d));
  }
  expect(mainland.some(t=>activeAt(t.period,{year:1950}))).toBe(false);
  expect(mainland.every(t=>!activeAt(t.period,t.period.end!))).toBe(true);
 });
 it('preserves the postwar island dates and Taiping withdrawal gap',()=>{
  const taiwan=polity.territories.find(t=>t.id==='taiwan-postwar')!;
  expect(activeAt(taiwan.period,{year:1945,month:10,day:24})).toBe(false);
  expect(activeAt(taiwan.period,{year:1945,month:10,day:25})).toBe(true);
  const taiping=polity.territories.filter(t=>t.id.startsWith('taiping-'));
  expect(taiping.some(t=>activeAt(t.period,{year:1951}))).toBe(false);
  expect(taiping.some(t=>activeAt(t.period,{year:1956,month:7,day:21}))).toBe(true);
 });
});
