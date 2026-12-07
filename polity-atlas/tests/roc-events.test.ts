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
  const political=read('../docs/roc-political-events.sources.json');
  const ids=new Set(roc.events.map(e=>e.id));
  const data=read('../public/data/index.json');
  const polities=new Set(data.files.flatMap((f:string)=>datasetSchema.parse(read(`../public/data/${f}`)).polities.map(p=>p.id)));
  for(const id of new Set([...Object.keys(audit.events),...Object.keys(political.events)])){
    expect(ids.has(id),id).toBe(true);
    expect(roc.edges.some(e=>e.source===id||e.target===id),id).toBe(true);
  }
  for(const e of roc.events){
    expect(e.notes).toEqual([]);
    expect(e.polity_ids.every(p=>polities.has(p)),e.id).toBe(true);
    expect(e.name).toMatch(/[\u4e00-\u9fff]/);
  }
  expect(all.events.filter(e=>e.id==='whampoa')).toHaveLength(1);
  expect(all.events.some(e=>e.id==='roc-period')).toBe(false);
  for(const [id,evidence] of Object.entries(political.events)){
    const record=evidence as {sources:string[];dateBasis:string;polityBasis:string};
    expect(record.sources.length,id).toBeGreaterThan(0);
    expect(record.sources.every(s=>s.startsWith('https://')),id).toBe(true);
    expect(record.dateBasis.length,id).toBeGreaterThan(0);
    expect(record.polityBasis.length,id).toBeGreaterThan(0);
  }
  const byId=new Map(roc.events.map(e=>[e.id,e]));
  expect(byId.get('temporary-provisions')!.time).toEqual({type:'Point',at:'1948-04-18'});
  expect(byId.get('roc-temporary-provisions-promulgated')!.time).toEqual({type:'Point',at:'1948-05-10'});
  expect(byId.get('roc-constitution-effective')!.time).toEqual({type:'Point',at:'1947-12-25'});
  expect(byId.get('roc-japan-diplomatic-break')!.polity_ids).toEqual(['republic-of-china','japan-postwar']);
  expect(byId.get('roc-koo-wang-talks')!.polity_ids).toEqual(['republic-of-china','communist-party-of-china']);
  expect(byId.get('roc-dpp-founded')!.polity_ids).toEqual(['republic-of-china']);
  expect(byId.get('roc-lai-inauguration')!.name).not.toContain('政党轮替');
  for(const id of political.addedEdges){
    const edge=all.edges.find(e=>e.id===id);
    expect(edge,id).toBeDefined();
    expect(edge!.source in political.events || edge!.target in political.events,id).toBe(true);
  }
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
