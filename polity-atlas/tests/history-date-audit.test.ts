import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {mergeCatalog,parseTime} from '../src/event-page/protocol';
const read=(p:string)=>JSON.parse(readFileSync(new URL(`../${p}`,import.meta.url),'utf8'));
it('keeps the date audit consistent with the catalog and relation anchors',()=>{
 const m=read('public/events/index.json');
 const c=mergeCatalog(m.eventFiles.map((f:string)=>read(`public/events/${f}`)),m.edgeFiles.map((f:string)=>read(`public/events/${f}`)));
 const byId=new Map(c.events.map(e=>[e.id,e]));
 const audit=read('docs/china-events-date-audit.json');
 for(const [id,value] of Object.entries(audit.events)){
  const r=value as {name:string;time:unknown;sources:string[];dateBasis:string};
  const e=byId.get(id)!;expect(e,id).toBeDefined();
  expect(e.name,id).toBe(r.name);expect(e.time,id).toEqual(r.time);
  expect(r.sources.length,id).toBeGreaterThan(0);expect(r.dateBasis.length,id).toBeGreaterThan(0);
 }
 for(const e of c.events.filter(e=>e.polity_ids.some(p=>['republic-of-china','communist-party-of-china'].includes(p)))){
  const times=e.time.type==='Point'?[e.time.at]:[e.time.start,e.time.end];
  if(times.some(t=>t!==null&&t.length<10))expect(audit.remainingCoarseDates[e.id]?.reason,e.id).toBeTruthy();
 }
 for(const e of c.edges){
  for(const side of ['source','target'] as const){
   const t=e.metadata?.timeline?.[`${side}Time`];if(!t)continue;
   const node=byId.get(e[side])!;
   if(node.time.type==='Period'){
    expect(parseTime(t),e.id).toBeGreaterThanOrEqual(parseTime(node.time.start));
    if(node.time.end!==null)expect(parseTime(t),e.id).toBeLessThanOrEqual(parseTime(node.time.end));
   }
  }
 }
 expect(byId.get('ccp')!.time).toEqual({type:'Point',at:'1921-07-23'});
 expect(byId.get('whampoa')!.name).toContain('典礼');
 expect(byId.get('washington-conference')!.time).toEqual({type:'Period',start:'1921-11-12',end:'1922-02-06'});
 const jan=c.edges.find(e=>e.source==='january-power-seizure'&&e.kind==='part-of')!;
 expect(jan.metadata!.timeline!.targetTime).toBe('1967-01-06');
 expect(byId.has('roc-period')).toBe(false);expect(byId.has('prc-period')).toBe(false);
});
