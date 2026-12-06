import { resolvedDataset } from './resolvedDataset';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { activeAt, mergeDatasets } from '../src/domain';
const read = (file: string) => resolvedDataset(JSON.parse(readFileSync(`public/data/${file}`, 'utf8')));
const polity = read('iran.json').polities[0];
it('registers Iran once with seven continuous original-source intervals', () => {
  const manifest = JSON.parse(readFileSync('public/data/index.json', 'utf8'));
  expect(mergeDatasets(manifest.files.map((f:string)=>JSON.parse(readFileSync('public/data/'+f,'utf8')))).filter(p => p.id === polity.id)).toHaveLength(1);
  expect(polity.territories).toHaveLength(7);
  for (let year = 1979; year <= 2026; year++) expect(polity.territories.filter(t => activeAt(t.period, {year,month:7,day:1}))).toHaveLength(1);
  expect(polity.territories.at(-1)?.period).toEqual({start:{year:2006},end:null});
});
it('starts at proclamation and does not end with Khomeini tenure', () => {
  expect(activeAt(polity.existence, {year:1979,month:3,day:31})).toBe(false);
  expect(activeAt(polity.existence, {year:1979,month:4,day:1})).toBe(true);
  expect(activeAt(polity.existence, {year:1990})).toBe(true);
  for (const t of polity.territories) if(t.period.end) expect(activeAt(t.period,t.period.end)).toBe(false);
});
