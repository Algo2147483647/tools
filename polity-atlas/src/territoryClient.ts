import { unpackGeometry, packedBytes } from './geometryCodec';
import type { Geometry, TerritoryAsset } from './domain';
import type { MapLod } from './mapLod';
import type { TerritoryRequest, TerritoryResponse } from './territoryProtocol';

let displayedLevel: MapLod = '10km';
export function setDisplayedTerritoryLevel(level: MapLod) { displayedLevel = level; }
let worker: Worker | undefined, sequence = 0;
const requests = new Map<number, { resolve: (r: Extract<TerritoryResponse,{packed:unknown}>) => void; reject: (e: Error) => void }>();
function getWorker() {
 if (worker) return worker;
 const instance = new Worker(new URL('./territory.worker.ts', import.meta.url), {type:'module'});
 instance.onmessage = ({data}: MessageEvent<TerritoryResponse>) => {
  const request = requests.get(data.id); if (!request) return;
  requests.delete(data.id);
  if ('error' in data) request.reject(new Error(data.error)); else request.resolve(data);
 };
 const fail = () => {
  for (const request of requests.values()) request.reject(new Error('Territory worker failed'));
  requests.clear(); instance.terminate(); if(worker===instance) worker=undefined;
 };
 instance.onerror = fail; instance.onmessageerror = fail;
 return worker = instance;
}
function requestGeometry(url: string, level: MapLod, signal: AbortSignal) {
 return new Promise<Extract<TerritoryResponse,{packed:unknown}>>((resolve,reject) => {
  signal.throwIfAborted();
  const instance = getWorker(), id = ++sequence;
  const abort = () => { requests.delete(id); instance.postMessage({type:'cancel',id} satisfies TerritoryRequest); reject(new DOMException('Aborted','AbortError')); };
  const clean = () => signal.removeEventListener('abort',abort);
  requests.set(id,{resolve:r=>{clean();resolve(r);},reject:e=>{clean();reject(e);}});
  signal.addEventListener('abort',abort,{once:true});
  instance.postMessage({type:'prepare',id,url,level} satisfies TerritoryRequest);
 });
}
type Ready = { asset: TerritoryAsset; geometry: Geometry; bytes: number };
const ready = new Map<string,Ready>(); let bytes = 0;
const keyFor = (url:string,level:MapLod) => JSON.stringify([url,level]);
export function peekTerritoryGeometry(url:string,level:MapLod) { return ready.get(keyFor(url,level))?.geometry; }
export async function ensureTerritoryGeometry(url:string,level:MapLod,signal:AbortSignal) {
 signal.throwIfAborted();
 const key = keyFor(url,level), hit = ready.get(key);
 if(hit) { ready.delete(key);ready.set(key,hit);return hit; }
 const result = await requestGeometry(url,level,signal);
 signal.throwIfAborted();
 const value = {asset:result.asset,geometry:unpackGeometry(result.packed),bytes:packedBytes(result.packed)*4};
 const previous=ready.get(key);if(previous)bytes-=previous.bytes;
 ready.set(key,value);bytes+=value.bytes;
 while(bytes>64*1024*1024 && ready.size>1){const first=ready.keys().next().value!;bytes-=ready.get(first)!.bytes;ready.delete(first);}
 return value;
}
export async function loadTerritoryAsset(url:string,signal:AbortSignal) {
 let level = displayedLevel;
 let loaded = await ensureTerritoryGeometry(url,level,signal);
 while(level!==displayedLevel){level=displayedLevel;loaded=await ensureTerritoryGeometry(url,level,signal);}
 const initial = loaded.geometry;
 return {asset:loaded.asset,geometryAt:(requested:MapLod)=>{
  const geometry=peekTerritoryGeometry(url,requested);
  if(!geometry)throw new Error('Territory geometry has not been prepared: '+requested);
  return geometry;
 },get geometry(){return peekTerritoryGeometry(url,displayedLevel) ?? initial;}};
}
