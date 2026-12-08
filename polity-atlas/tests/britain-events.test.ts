import { readFileSync } from 'node:fs';
import { expect,it } from 'vitest';
import { mergeCatalog,selectPolity } from '../src/eventProtocol';
import { mapEventCatalog } from '../src/events';
import { mergeDatasets } from '../src/domain';
import { layout } from '../src/event-page/layout';
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
it('loads English British events with registered participants and valid graph relationships',()=>{
 const m=read('public/events/index.json');const files=m.eventFiles.map((f:string)=>read('public/events/'+f));
 const catalog=mergeCatalog(files,m.edgeFiles.map((f:string)=>read('public/events/'+f)));
 const ids=new Set(mergeDatasets(read('public/data/index.json').files.map((f:string)=>read('public/data/'+f))).map(p=>p.id));
 const local=read('public/events/britain.events.json').events;
 expect(Object.keys(local)).toHaveLength(194);
 for(const e of catalog.events.filter(e=>e.id in local)){
  expect(e.name).not.toMatch(/[\u4e00-\u9fff]/);
  expect(e.notes).toEqual([]);
  expect(e.polity_ids.every(p=>ids.has(p)),e.id).toBe(true);
  expect(catalog.edges.some(r=>r.source===e.id||r.target===e.id),e.id).toBe(true);
 }
 for(const pid of ['kingdom-of-england','kingdom-of-great-britain','united-kingdom']){
  const selection=selectPolity(catalog,pid);
  const drawing=layout(selection,Date.UTC(2026,11,8));
  expect(drawing.nodes).toHaveLength(selection.events.length);
  expect(drawing.edges.every(e=>!e.path.includes('NaN'))).toBe(true);
  const mapped=mapEventCatalog(files).events.filter(e=>e.polityIds.includes(pid));
  expect(mapped.map(e=>e.id).sort()).toEqual(selection.events.filter(e=>e.space).map(e=>e.id).sort());
 }
 expect(local['uk-landing'].time.at).toBe('1688-11-15');
 expect(local['uk-union1707'].time.at).toBe('1707-05-12');
 expect(local['uk-lloyd-george'].time.at).toBe('1916-12-07');
 expect(local['uk-imf'].name).toContain('letter of intent');
 expect(local['uk-scottish-claim'].polity_ids).toEqual(['kingdom-of-scotland']);
 expect(local['uk-glencoe'].polity_ids).toEqual(['kingdom-of-scotland']);
 expect(local['uk-iran-zone'].polity_ids).toContain('imperial-iran');
});
