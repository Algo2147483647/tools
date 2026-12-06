import type { Geometry } from './domain';
import type { MapLod } from './mapLod';
type Position = number[];
type Location = { segment: number; fraction: number };
export type CoastPart = { type: 'coast'; lineId: string; whole?: boolean; from?: Location; to?: Location; direction: 'forward' | 'reverse'; wrap?: boolean };
type BoundaryPart = { type: 'boundary'; coordinates?: Position[]; interiorCoordinates?: Position[] };
type Anchor = Location & {lineId:string};
type Ring = {coordinates:Position[]} | {island:string} | {cuts:{start:Anchor;end:Anchor;interior:Position[];back?:boolean}[]};
export type TerritoryDocument = { type: 'TerritoryGeometry'; schemaVersion: 2; basemap: { file: string; version: string }; polygons: { outer: Ring; holes: Ring[] }[] };
export type CoastIndex = { schemaVersion: 1; version: string; lodVersion: string; file: string; lines: Record<string, { feature: number; part: number; closed: boolean; length: number }>; levels: Record<string, Record<string, number[][]>> };
export type CoastSource = { index: CoastIndex; lines: Record<string, Position[]> };
export type TerritoryPlan = { coast: boolean; coordinates: Position[] }[][][];
const near = (a: Position, b: Position) => Math.abs((a[0]-b[0]+540)%360-180) < 1e-7 && Math.abs(a[1]-b[1]) < 1e-7;
export function validateTerritoryDocument(raw: unknown): TerritoryDocument {
  const d = raw as TerritoryDocument;
  if(d?.type!=='TerritoryGeometry'||d.schemaVersion!==2||!Array.isArray(d.polygons))throw new Error('Invalid territory document');
  return d;
}
const sharedPaths = new WeakMap<CoastSource,{entries:Map<string,{points:Position[]|null;bytes:number}>;bytes:number}>();
export function coastCoordinates(part:CoastPart,source:CoastSource,level:MapLod):Position[]|null {
  let cache=sharedPaths.get(source);if(!cache){cache={entries:new Map(),bytes:0};sharedPaths.set(source,cache);}
  const key=level+':'+JSON.stringify(part),hit=cache.entries.get(key);
  if(hit){cache.entries.delete(key);cache.entries.set(key,hit);return hit.points;}
  const points=resolveCoastCoordinates(part,source,level),bytes=(points?.length??0)*64+key.length*2;
  if(bytes<=16*1024*1024){cache.entries.set(key,{points,bytes});cache.bytes+=bytes;while(cache.bytes>16*1024*1024){const first=cache.entries.keys().next().value!;cache.bytes-=cache.entries.get(first)!.bytes;cache.entries.delete(first);}}
  return points;
}
function resolveCoastCoordinates(part: CoastPart, source: CoastSource, level: MapLod): Position[] | null {
  const info = source.index.lines[part.lineId], line = source.lines[part.lineId];
  if (!info || !line) throw new Error(`Unknown coast line: ${part.lineId}`);
  const n = line.length - 1;
  const at = (i: number) => line[info.closed ? ((i % n)+n)%n : i];
  const runs = level === 'original' ? [Array.from({length:line.length},(_,i)=>i)] : source.index.levels[level]?.[part.lineId] ?? [];
  if (!runs.length) return null;
  if (part.whole) {
    if (!info.closed) throw new Error('Whole coast reference must be closed');
    if (!runs.length) return null; // The basemap omits this island at this level.
    const run = runs.find(r => r.at(-1)!-r[0]===n);
    if (!run) throw new Error('Basemap level does not retain the complete island');
    const points = run.map(at); return part.direction==='reverse' ? [...points].reverse() : points;
  }
  const value = (p: Location) => { if(p.segment>n || p.segment===n && p.fraction!==0) throw new Error('Coast position out of range');return p.segment+p.fraction; };
  let a=value(part.from!),b=value(part.to!);
  const reverse=part.direction==='reverse';if(reverse)[a,b]=[b,a];
  if(part.wrap){if(!info.closed)throw new Error('Only closed coastlines can wrap');b+=n;}
  if(b<a || b-a>n)throw new Error('Invalid coast interval direction');
  // Map original addresses onto the same retained vertices that the basemap draws.
  const candidates=runs.flatMap(r=>info.closed && r.at(-1)!-r[0]===n ? [[...new Set([...r.map(i=>i-n),...r,...r.map(i=>i+n)])].sort((a,b)=>a-b)] : info.closed?[r,r.map(i=>i+n),r.map(i=>i-n)]:[r]);
  // The basemap can trim a redundant endpoint when aligning coast and land.
  // Clamp the address to that displayed endpoint; never add a new baseline edge.
  if (!info.closed && candidates.length===1) { const r=candidates[0];a=Math.max(r[0],Math.min(a,r.at(-1)!));b=Math.max(r[0],Math.min(b,r.at(-1)!)); }
  const run=candidates.find(r=>r[0]<=a+1e-8&&r.at(-1)!>=b-1e-8);
  if(!run)throw new Error(`Coast interval unavailable at ${level}: ${part.lineId}`);
  const interpolate=(x:number)=>{
    let i=0;while(i<run.length-2&&run[i+1]<x)i++;
    const f=(x-run[i])/(run[i+1]-run[i]),p=at(run[i]),q=at(run[i+1]);
    let dx=q[0]-p[0];if(dx>180)dx-=360;if(dx< -180)dx+=360;
    let lon=p[0]+dx*f;if(lon>180)lon-=360;if(lon< -180)lon+=360;
    return [lon,p[1]+(q[1]-p[1])*f];
  };
  const points=[interpolate(a),...run.filter(i=>i>a+1e-8&&i<b-1e-8).map(at),interpolate(b)];
  return reverse?points.reverse():points;
}
const adjacency = new WeakMap<CoastSource,{next:Map<string,string>;prev:Map<string,string>}>();
function coastLinks(source:CoastSource){
  let links=adjacency.get(source);
  if(!links){
    const key=(p:Position)=>(p[0]===-180?180:p[0])+','+p[1];
    const starts=new Map(Object.entries(source.lines).map(([id,l])=>[key(l[0]),id]));
    const next=new Map<string,string>(),prev=new Map<string,string>();
    for(const [id,l] of Object.entries(source.lines)){
      const n=starts.get(key(l.at(-1)!));if(n){next.set(id,n);prev.set(n,id);}
    }
    links={next,prev};adjacency.set(source,links);
  }
  return links;
}
function expand(r:Ring,source:CoastSource):(BoundaryPart|CoastPart)[]{
  if('coordinates' in r)return [{type:'boundary',coordinates:r.coordinates}];
  const links=coastLinks(source);
  const walk=(start:Anchor,end:Anchor,back=false,full=false):CoastPart[]=>{
    const parts:CoastPart[]=[],direction=back?'reverse':'forward';
    let id=start.lineId,from:Location=start;
    for(let step=0;step<=links.next.size;step++){
      const info=source.index.lines[id],n=info.length-1;
      const delta=end.segment+end.fraction-from.segment-from.fraction;
      const same=id===end.lineId,wrap=back?delta>0:delta<0;
      if(same&&(!full||step>0||info.closed)&&(info.closed||!wrap)){
        parts.push({type:'coast',lineId:id,direction,from,to:end,wrap,whole:full&&info.closed});return parts;
      }
      parts.push({type:'coast',lineId:id,direction,from,to:{segment:back?0:n,fraction:0}});
      id=(back?links.prev:links.next).get(id)!;
      if(!id)break;
      from={segment:back?source.index.lines[id].length-1:0,fraction:0};
    }
    throw new Error('Coast junctions are on different rings');
  };
  if('island' in r){const a={lineId:r.island,segment:0,fraction:0};return walk(a,a,false,true);}
  return r.cuts.flatMap((c,i): (BoundaryPart|CoastPart)[]=>[
    {type:'boundary',interiorCoordinates:c.interior},...walk(c.end,r.cuts[(i+1)%r.cuts.length].start,c.back)
  ]);
}
export function buildTerritoryPlan(document: TerritoryDocument, source: CoastSource, level: MapLod): TerritoryPlan {
  if(document.basemap.version!==source.index.version)throw new Error('Basemap version mismatch');
  const ring=(r:Ring)=>{
    const parts=expand(r,source);
    const coordinates=parts.map(s=>s.type==='coast'?coastCoordinates(s,source,level):s.coordinates??null);
    if(parts.some((s,i)=>s.type==='coast'&&!coordinates[i]))return null;
    const resolved = parts.map((s,i)=>{
      if(s.type==='boundary'&&!s.coordinates){const prev=coordinates[(i+parts.length-1)%parts.length],next=coordinates[(i+1)%parts.length];if(!prev||!next)throw new Error('Inland boundary requires adjacent coast anchors');coordinates[i]=[prev.at(-1)!,...s.interiorCoordinates!,next[0]];}
      return {coast:s.type==='coast',coordinates:coordinates[i]!};
    });
    return resolved.reduce((n,p)=>n+p.coordinates.length-1,0)<3 ? null : resolved;
  };
  return document.polygons.flatMap(p=>{const outer=ring(p.outer);return outer?[[outer,...p.holes.map(ring).filter((r):r is NonNullable<typeof r>=>r!==null)]]:[];});
}
export function assembleTerritoryPlan(plan: TerritoryPlan): Geometry {
  const coordinates=plan.map(p=>p.map(parts=>{
    const ring:Position[]=[];
    for(const part of parts){const pts=part.coordinates;if(!pts.length)continue;if(ring.length&&!near(ring.at(-1)!,pts[0]))throw new Error('Disconnected boundary segments: '+JSON.stringify([ring.at(-1),pts[0]]));ring.push(...(ring.length?pts.slice(1):pts));}
    if(ring.length<4||!near(ring[0],ring.at(-1)!))throw new Error('Unclosed boundary ring: '+JSON.stringify([ring.length,ring[0],ring.at(-1)]));ring[ring.length-1]=ring[0];return ring;
  }));
  return {type:'MultiPolygon',coordinates};
}
