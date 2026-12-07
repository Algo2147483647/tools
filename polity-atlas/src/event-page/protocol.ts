import { z } from 'zod';

// Calendar-only dates and unzoned wall times use a neutral UTC plotting clock.
// This does not assert that an unzoned historical event happened in UTC.
export function parseTime(value: string): number {
  const m = /^([+-]?\d{4,6})(?:-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?)?)?)?$/.exec(value);
  if (!m) throw new Error(`Unrecognized time: ${value}`);
  const [,ys,ms,ds,hs,mins,ss,frac,zone] = m;
  const y=Number(ys), month=Number(ms??1), day=Number(ds??1), h=Number(hs??0), min=Number(mins??0), sec=Number(ss??0);
  const d=new Date(0); d.setUTCFullYear(y,month-1,day); d.setUTCHours(h,min,sec,Math.round(Number(frac??0)*1000));
  if (d.getUTCFullYear()!==y || d.getUTCMonth()!==month-1 || d.getUTCDate()!==day || h>23 || min>59 || sec>59) throw new Error(`Invalid date: ${value}`);
  let offset=0;
  if(zone && zone!=='Z') { const zh=Number(zone.slice(1,3)), zm=Number(zone.slice(4)); if(zh>23||zm>59)throw new Error(`Invalid timezone: ${value}`); offset=(zh*60+zm)*60000*(zone[0]==='+'?1:-1); }
  return d.getTime()-offset;
}
const date=z.string().refine(v=>{try{parseTime(v);return true;}catch{return false;}},'Invalid calendar time');
const time=z.discriminatedUnion('type',[
  z.object({type:z.literal('Point'),at:date}).strict(),
  z.object({type:z.literal('Period'),start:date,end:date.nullable()}).strict(),
]).refine(t=>t.type==='Point'||t.end===null||parseTime(t.end)>=parseTime(t.start),'Period ends before start');
const event=z.object({name:z.string().min(1),time,polity_ids:z.array(z.string().min(1)),notes:z.array(z.string()),space:z.object({type:z.literal('Point'),coordinates:z.tuple([z.number().min(-180).max(180),z.number().min(-90).max(90)])}).optional()}).strict();
const anchor=z.enum(['start','end']);
const edge=z.object({source:z.string(),target:z.string(),kind:z.enum(['sequence','dependency','reference','rendezvous','part-of']).default('reference'),value:z.union([z.string(),z.number(),z.boolean(),z.null()]).optional(),metadata:z.object({timeline:z.object({sourceAnchor:anchor.optional(),targetAnchor:anchor.optional(),sourceTime:z.string().optional(),targetTime:z.string().optional()}).strict().optional()}).passthrough().optional()}).strict();
export const eventFile=z.object({schemaVersion:z.literal(1),events:z.record(event)}).strict();
export const edgeFile=z.object({schemaVersion:z.literal(1),edges:z.record(edge)}).strict();
export type TimelineEvent=z.infer<typeof event> & {id:string};
export type TimelineEdge=z.infer<typeof edge> & {id:string};
export type Catalog={events:TimelineEvent[];edges:TimelineEdge[]};
export function mergeCatalog(eventFiles:unknown[],edgeFiles:unknown[]):Catalog {
  const events=new Map<string,TimelineEvent>(),edges=new Map<string,TimelineEdge>();
  for(const file of eventFiles)for(const [id,e] of Object.entries(eventFile.parse(file).events)){if(events.has(id))throw new Error(`Duplicate event ID: ${id}`);events.set(id,{id,...e});}
  for(const file of edgeFiles)for(const [id,e] of Object.entries(edgeFile.parse(file).edges)){if(edges.has(id))throw new Error(`Duplicate edge ID: ${id}`);if(!events.has(e.source)||!events.has(e.target))throw new Error(`Missing edge endpoint: ${id}`);edges.set(id,{id,...e});}
  return {events:[...events.values()],edges:[...edges.values()]};
}
export function selectPolity(catalog:Catalog,id:string):Catalog {
  const events=catalog.events.filter(e=>e.polity_ids.includes(id)),ids=new Set(events.map(e=>e.id));
  return {events,edges:catalog.edges.filter(e=>ids.has(e.source)&&ids.has(e.target))};
}
export type PolitySummary={id:string;name:string;color:string};
async function read(url:string,signal:AbortSignal){const r=await fetch(url,{signal});if(!r.ok)throw new Error(`Request failed (${r.status})：${url}`);return r.json();}
const filename=z.string().regex(/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.json$/);
export async function loadPage(signal:AbortSignal){
  const base=import.meta.env.BASE_URL;
  const [manifest,data]=await Promise.all([read(`${base}events/index.json`,signal),read(`${base}data/index.json`,signal)]);
  const m=z.object({schemaVersion:z.literal(1),eventFiles:z.array(filename),edgeFiles:z.array(filename)}).parse(manifest);
  const files=z.array(filename).parse(data.files);
  const [ef,rf,pf]=await Promise.all([Promise.all(m.eventFiles.map(f=>read(`${base}events/${f}`,signal))),Promise.all(m.edgeFiles.map(f=>read(`${base}events/${f}`,signal))),Promise.all(files.map(f=>read(`${base}data/${f}`,signal)))]);
  const polities=z.array(z.object({id:z.string(),name:z.string(),color:z.string().regex(/^#[0-9a-fA-F]{6}$/)})).parse(pf.flatMap(f=>f.polities));
  return {catalog:mergeCatalog(ef,rf),polities};
}
