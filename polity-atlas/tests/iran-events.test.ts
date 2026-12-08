import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {mergeCatalog,selectPolity} from '../src/event-page/protocol';
import {layout} from '../src/event-page/layout';
import {datasetSchema} from '../src/domain';
const read=(path:string)=>JSON.parse(readFileSync(new URL(`../${path}`,import.meta.url),'utf8'));
it('loads the Iranian history through the manifest with registered participants and sourced Chinese names',()=>{
  const manifest=read('public/events/index.json');
  const catalog=mergeCatalog(manifest.eventFiles.map((f:string)=>read(`public/events/${f}`)),manifest.edgeFiles.map((f:string)=>read(`public/events/${f}`)));
  const data=read('public/data/index.json');
  const polities=new Set(data.files.flatMap((f:string)=>datasetSchema.parse(read(`public/data/${f}`)).polities.map(p=>p.id)));
  const iran=selectPolity(catalog,'islamic-republic-of-iran');
  const audit=read('docs/iran-political-events.sources.json');
  expect(iran.events.filter(e=>e.id in audit.events).length).toBe(Object.keys(audit.events).length);
  for(const e of iran.events){
    if(e.id in audit.events) expect(e.name).toMatch(/[\u4e00-\u9fff]/);
    expect(e.notes).toEqual([]);
    expect(e.polity_ids.every(p=>polities.has(p)),e.id).toBe(true);
    if(e.id in audit.events) expect(audit.events[e.id].sources.length,e.id).toBeGreaterThan(0);
    expect(iran.edges.some(r=>r.source===e.id||r.target===e.id),e.id).toBe(true);
  }
  expect(iran.events.some(e=>e.id==='iran-revolution')).toBe(true);
  const nuclear=iran.events.find(e=>e.id==='iran-jcpoa')!;
  expect(nuclear.polity_ids).toContain('russian-federation');
  expect(nuclear.polity_ids).not.toContain('union-of-soviet-socialist-republics');
  expect(nuclear.polity_ids).toContain('federal-republic-of-germany');
  expect(nuclear.polity_ids).not.toContain('germany-nazi-government');
  const drawing=layout(iran,Date.UTC(2026,11,7));
  expect(drawing.nodes).toHaveLength(iran.events.length);
  expect(drawing.edges).toHaveLength(iran.edges.length);
  expect(drawing.nodes.every(n=>[n.x,n.y,n.endY,n.labelX,n.labelY].every(Number.isFinite))).toBe(true);
  expect(drawing.edges.every(e=>!e.path.includes('NaN'))).toBe(true);
});
