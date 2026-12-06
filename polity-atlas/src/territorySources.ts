import { validateTerritoryDocument, type TerritoryDocument, type CoastIndex, type CoastSource } from './territoryGeometry';
import type { TerritoryAsset } from './domain';
export const sha256=async(bytes:BufferSource)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
export function resolveAssetPath(file:string,owner:string){
 const url=new URL(file,owner);if(url.origin!==new URL(owner).origin||!['http:','https:'].includes(url.protocol))throw new Error('Territory paths must use the same origin');return url.href;
}
const sources=new Map<string,Promise<CoastSource>>();
async function loadSource(url:string):Promise<CoastSource>{
 if(!sources.has(url))sources.set(url,(async()=>{
  const res=await fetch(url);if(!res.ok)throw new Error(`Coast index HTTP ${res.status}`);const index:CoastIndex=await res.json();if(index.schemaVersion!==1)throw new Error('Unsupported coast index');
  const r=await fetch(resolveAssetPath(index.file,url));if(!r.ok)throw new Error(`Coast source HTTP ${r.status}`);const bytes=await r.arrayBuffer();if(await sha256(bytes)!==index.version)throw new Error('Basemap version mismatch');
  const raw=JSON.parse(new TextDecoder().decode(bytes));
  return {index,lines:Object.fromEntries(Object.entries(index.lines).map(([id,v])=>{const g=raw.features[v.feature].geometry;return [id,g.type==='LineString'?g.coordinates:g.coordinates[v.part]];}))};
 })().catch(e=>{sources.delete(url);throw e;}));return sources.get(url)!;
}
export type LoadedTerritory={asset:TerritoryAsset;document:TerritoryDocument;source:CoastSource;bytes:number};
const assets=new Map<string,LoadedTerritory>();let total=0;const LIMIT=64*1024*1024;
export async function loadTerritorySource(url:string){
 const hit=assets.get(url);if(hit){assets.delete(url);assets.set(url,hit);return hit;}
 const response=await fetch(url);if(!response.ok)throw new Error(`Territory HTTP ${response.status}: ${url}`);
 const text=await response.text(),document=validateTerritoryDocument(JSON.parse(text));
 const hasCoast=document.polygons.some(p=>[p.outer,...p.holes].some(r=>!('coordinates' in r)));
 const source=hasCoast?await loadSource(resolveAssetPath(document.basemap.file,url)):{index:{schemaVersion:1 as const,version:document.basemap.version,lodVersion:'none',file:'',lines:{},levels:{}},lines:{}};
 if(source.index.version!==document.basemap.version)throw new Error('Territory references a different basemap version');
 const hash=await sha256(new TextEncoder().encode(text+source.index.version+source.index.lodVersion));
 const loaded={asset:{url,hash,hasCoast},document,source,bytes:text.length*4};
 if(loaded.bytes<=LIMIT){assets.set(url,loaded);total+=loaded.bytes;while(total>LIMIT){const key=assets.keys().next().value!;total-=assets.get(key)!.bytes;assets.delete(key);}}
 return loaded;
}
