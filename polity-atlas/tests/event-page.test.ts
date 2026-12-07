import {defaults,sanitizeSettings} from '../src/event-page/settings';
import {zoomAt} from '../src/event-page/gestures';
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {mergeCatalog,selectPolity,parseTime,type Catalog} from '../src/event-page/protocol';
import {layout} from '../src/event-page/layout';
const read=(p:string)=>JSON.parse(readFileSync(new URL(`../public/events/${p}`,import.meta.url),'utf8'));
describe('independent historical event page',()=>{
  it('keeps researched political events connected, sourced, and anchored within their parent periods',()=>{
    const all=mergeCatalog([read('ccp.events.json')],[read('ccp.edges.json')]);
    const audit=JSON.parse(readFileSync(new URL('../docs/ccp-political-events.sources.json',import.meta.url),'utf8'));
    const byId=new Map(all.events.map(e=>[e.id,e]));
    const manifest=JSON.parse(readFileSync(new URL('../public/data/index.json',import.meta.url),'utf8'));
    const polityIds=new Set(manifest.files.flatMap((f:string)=>JSON.parse(readFileSync(new URL(`../public/data/${f}`,import.meta.url),'utf8')).polities.map((p:{id:string})=>p.id)));
    for(const [id,source] of Object.entries(audit.events)){
      const event=byId.get(id)!;expect(event,id).toBeDefined();
      expect(event.notes).toEqual([]);expect(event.polity_ids.every(p=>polityIds.has(p)),id).toBe(true);
      expect((source as {sources:string[]}).sources.length,id).toBeGreaterThan(0);
      expect(all.edges.some(e=>e.source===id||e.target===id),id).toBe(true);
    }
    for(const e of all.edges.filter(e=>e.kind==='part-of'&&e.metadata?.timeline?.targetTime)){
      const parent=byId.get(e.target)!;expect(parent.time.type,e.id).toBe('Period');
      if(parent.time.type==='Period'){
        const t=parseTime(e.metadata!.timeline!.targetTime!);
        expect(t,e.id).toBeGreaterThanOrEqual(parseTime(parent.time.start));
        if(parent.time.end!==null)expect(t,e.id).toBeLessThanOrEqual(parseTime(parent.time.end));
      }
    }
    expect(byId.has('prc-period')).toBe(false);
  });
  it('recalls early party activity without existence clipping; preserves multi-party events and internal edges',()=>{
    const all=mergeCatalog([read('ccp.events.json')],[read('ccp.edges.json')]);
    const c=selectPolity(all,'communist-party-of-china');
    expect(c.events.some(e=>e.id==='ccp')).toBe(true);
    expect(c.events.filter(e=>e.id==='whampoa')).toHaveLength(1);
    expect(selectPolity(all,'union-of-soviet-socialist-republics').events.some(e=>e.id==='whampoa')).toBe(true);
    const ids=new Set(c.events.map(e=>e.id));expect(c.edges.every(e=>ids.has(e.source)&&ids.has(e.target))).toBe(true);
    expect(selectPolity(all,'no-records')).toEqual({events:[],edges:[]});
  });
  it('rejects invalid dates and accepts precision, BCE, seconds and timezone offsets',()=>{
    expect(()=>parseTime('2023-02-29')).toThrow();expect(()=>parseTime('2024-01-01T25:00')).toThrow();
    expect(parseTime('2026-12-07 22:48:30')).toBe(parseTime('2026-12-07T22:48:30'));
    expect(parseTime('2026-12-07T22:48:30+08:00')).toBe(parseTime('2026-12-07T14:48:30Z'));
    expect(parseTime('-000001')).toBeLessThan(parseTime('0000'));
  });
  it('rejects duplicate IDs and dangling endpoints',()=>{
    const f=read('ccp.events.json');expect(()=>mergeCatalog([f,f],[])).toThrow(/Duplicate/);
    expect(()=>mergeCatalog([f],[{schemaVersion:1,edges:{bad:{source:'missing',target:'ccp'}}}])).toThrow(/Missing/);
  });
  it('lays out the complete catalog with finite geometry and independent label collision avoidance',()=>{
    const c=mergeCatalog([read('ccp.events.json')],[read('ccp.edges.json')]);const d=layout(c,Date.UTC(2026,11,7));
    expect(d.nodes).toHaveLength(c.events.length);expect(d.edges).toHaveLength(c.edges.length);
    expect(d.nodes.every(n=>[n.x,n.y,n.endY,n.labelX,n.labelY].every(Number.isFinite))).toBe(true);
    expect(d.edges.every(e=>!e.path.includes('NaN'))).toBe(true);
    for(let i=0;i<d.nodes.length;i++)for(let j=i+1;j<d.nodes.length;j++){
      const a=d.nodes[i],b=d.nodes[j];const overlap=a.labelX-6<b.labelX+b.width+6&&b.labelX-6<a.labelX+a.width+6&&a.labelY-15<b.labelY+29&&b.labelY-15<a.labelY+29;
      expect(overlap,`${a.id}/${b.id}`).toBe(false);
    }
  },20000);
  it('supports an isolated point and reports invalid explicit anchors',()=>{
    const c:Catalog={events:[{id:'a',name:'A',time:{type:'Point',at:'1921'},notes:[],polity_ids:['p']},{id:'b',name:'B',time:{type:'Period',start:'1920',end:null},notes:[],polity_ids:['p']}],edges:[{id:'ab',source:'a',target:'b',kind:'part-of',metadata:{timeline:{sourceTime:'1910'}}}]};
    expect(layout(c).warnings.some(w=>w.includes('sourceTime'))).toBe(true);
    expect(layout({...c,events:[c.events[0]],edges:[]}).nodes).toHaveLength(1);
  });
  it('keeps leaders straight and relation routes independent of label widths',()=>{
    const c=mergeCatalog([read('ccp.events.json')],[read('ccp.edges.json')]);
    const a=layout(c,Date.UTC(2026,11,7));
    const b=layout(c,Date.UTC(2026,11,7),defaults,Object.fromEntries(c.events.map(e=>[e.id,{width:600,title:e.name}])));
    expect(a.edges.map(e=>e.path)).toEqual(b.edges.map(e=>e.path));
    expect(a.nodes.every(n=>n.leaderPath===`M ${n.x} ${n.y} L ${n.labelX-6} ${n.labelY}`)).toBe(true);
  });
  it('preserves camera anchors and clamps invalid settings',()=>{
    const c={x:-100,y:-200,scale:2},z=zoomAt(c,1.5,320,240);
    expect((320-z.x)/z.scale).toBe((320-c.x)/c.scale);
    expect((240-z.y)/z.scale).toBe((240-c.y)/c.scale);
    expect(sanitizeSettings({spacing:-5,orientation:'invalid',fontSize:0}).spacing).toBe(defaults.spacing);
    expect(sanitizeSettings({fontSize:0}).fontSize).toBe(8);
  });
  it('transposes temporal anchors for horizontal layout and honors pins',()=>{
    const c=mergeCatalog([read('ccp.events.json')],[read('ccp.edges.json')]);
    const v=layout(c,Date.UTC(2026,11,7));const h=layout(c,Date.UTC(2026,11,7),{...defaults,orientation:'horizontal'});
    expect(h.nodes.map(n=>n.x)).toEqual(v.nodes.map(n=>n.y));
    expect(h.nodes.map(n=>n.y)).toEqual(v.nodes.map(n=>n.x));
    expect(layout(c,Date.UTC(2026,11,7),defaults,{}, {ccp:500}).nodes.find(n=>n.id==='ccp')?.x).toBe(500);
  });
});
