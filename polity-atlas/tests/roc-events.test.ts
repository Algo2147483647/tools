import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {mergeCatalog,parseTime,selectPolity} from '../src/event-page/protocol';
import {layout} from '../src/event-page/layout';
import {datasetSchema} from '../src/domain';
const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
it('recalls the complete migrated ROC selection without duplicate events or dangling participants',()=>{
  const manifest=read('../public/events/index.json');
  const all=mergeCatalog(manifest.eventFiles.map((f:string)=>read(`../public/events/${f}`)),manifest.edgeFiles.map((f:string)=>read(`../public/events/${f}`)));
  const roc=selectPolity(all,'republic-of-china');
  const audit=read('../docs/roc-events.migration.json');
  const ids=new Set(roc.events.map(e=>e.id));
  const data=read('../public/data/index.json');
  const polities=new Set(data.files.flatMap((f:string)=>datasetSchema.parse(read(`../public/data/${f}`)).polities.map(p=>p.id)));
  for(const id of Object.keys(audit.events)){
    expect(ids.has(id),id).toBe(true);
    expect(roc.edges.some(e=>e.source===id||e.target===id),id).toBe(true);
  }
  for(const e of roc.events){
    expect(e.notes).toEqual([]);
    expect(e.polity_ids.every(p=>polities.has(p)),e.id).toBe(true);
    expect(e.name).toMatch(/[\u4e00-\u9fff]/);
  }
  expect(all.events.filter(e=>e.id==='whampoa')).toHaveLength(1);
  expect(roc.events.find(e=>e.id==='whampoa')!.polity_ids).toContain('communist-party-of-china');
  expect(roc.events.find(e=>e.id==='china-enters-ww1')!.polity_ids).toContain('german-empire');
  expect(roc.events.find(e=>e.id==='china-enters-ww1')!.polity_ids).not.toContain('germany-nazi-government');
  expect(roc.events.find(e=>e.id==='washington-conference')!.polity_ids).toHaveLength(9);
  for(const edge of roc.edges){
    for(const side of ['source','target'] as const){
      const time=edge.metadata?.timeline?.[`${side}Time`];
      if(!time)continue;
      const event=roc.events.find(e=>e.id===edge[side])!;
      if(event.time.type==='Period'){
        expect(parseTime(time),edge.id).toBeGreaterThanOrEqual(parseTime(event.time.start));
        if(event.time.end!==null)expect(parseTime(time),edge.id).toBeLessThanOrEqual(parseTime(event.time.end));
      }
    }
  }
  const drawing=layout(roc,Date.UTC(2026,11,8));
  expect(drawing.nodes).toHaveLength(roc.events.length);
  expect(drawing.edges).toHaveLength(roc.edges.length);
  expect(drawing.nodes.every(n=>[n.x,n.y,n.endY,n.labelX,n.labelY].every(Number.isFinite))).toBe(true);
  expect(drawing.edges.every(e=>!e.path.includes('NaN'))).toBe(true);
});
