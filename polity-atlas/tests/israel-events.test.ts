import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { mergeCatalog, selectPolity } from '../src/eventProtocol';
import { mapEventCatalog } from '../src/events';
import { datasetSchema } from '../src/domain';
import { layout } from '../src/event-page/layout';
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
it('recalls Israeli events, validates participants and draws relationships',()=>{
 const m=read('public/events/index.json');
 const files=m.eventFiles.map((f:string)=>read('public/events/'+f));
 const catalog=mergeCatalog(files,m.edgeFiles.map((f:string)=>read('public/events/'+f)));
 const selected=selectPolity(catalog,'israel');
 const polities=new Set(read('public/data/index.json').files.flatMap((f:string)=>datasetSchema.parse(read('public/data/'+f)).polities.map(p=>p.id)));
 const local=read('public/events/israel.events.json').events;
 expect(Object.keys(local)).toHaveLength(133);
 for(const e of selected.events){
  if(e.id in local) expect(e.name).not.toMatch(/[\u4e00-\u9fff]/);
  expect(e.notes).toEqual([]);
  expect(e.polity_ids.every(p=>polities.has(p)),e.id).toBe(true);
  expect(selected.edges.some(r=>r.source===e.id||r.target===e.id),e.id).toBe(true);
 }
 const mapped=mapEventCatalog(files).events.filter(e=>e.polityIds.includes('israel'));
 expect(mapped.map(e=>e.id).sort()).toEqual(selected.events.filter(e=>e.space).map(e=>e.id).sort());
 const drawing=layout(selected,Date.UTC(2026,11,8));
 expect(drawing.nodes).toHaveLength(selected.events.length);
 expect(drawing.edges.every(e=>!e.path.includes('NaN'))).toBe(true);
});
