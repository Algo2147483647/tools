import { packedBytes, unpackGeometry } from './geometryCodec';
import type { Geometry, TerritoryAsset } from './domain';
import type { TerritoryLevel } from './territoryLod';
import type { MapLod } from './mapLod';
import { territoryCacheKey } from './territoryStore';
export type TerritoryResult={geometry:Geometry;actual:TerritoryLevel;source:string;computeMs:number;readMs:number;reason?:string};
export type LoadedAsset={asset:TerritoryAsset;geometry:Geometry};
type Command={type:'load';url:string}|{type:'render';asset:TerritoryAsset;level:TerritoryLevel;coastLevel:MapLod};
type Value=TerritoryResult|LoadedAsset;
type Subscriber={signal:AbortSignal;resolve:(v:Value)=>void;reject:(e:Error)=>void;abort:()=>void};
type Job={id:number;key:string;command:Command;subscribers:Set<Subscriber>};
const pending=new Map<string,Job>(),queue:Job[]=[];
const caches={load:new Map<string,{value:Value;bytes:number}>(),render:new Map<string,{value:Value;bytes:number}>()};
const totals={load:0,render:0},LIMIT=64*1024*1024;
let worker:Worker|undefined,active:Job|undefined,sequence=0;
const persistence=new Map<string,{saved:boolean;writeMs:number}>(),listeners=new Set<()=>void>();
export function watchPersistence(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
export const renderHash=(asset:TerritoryAsset,coastLevel:MapLod)=>asset.hash+':'+(asset.hasCoast?coastLevel:'original');
export const persistenceProfile=(asset:TerritoryAsset,coastLevel:MapLod,level:TerritoryLevel)=>persistence.get(territoryCacheKey(renderHash(asset,coastLevel),level));
function settle(job:Job,error?:Error,value?:Value){
 pending.delete(job.key);
 for(const sub of job.subscribers){sub.signal.removeEventListener('abort',sub.abort);if(error)sub.reject(error);else sub.resolve(value!);}
 job.subscribers.clear();
}
function pump(){
 if(active)return;
 while(queue.length&&!queue[0].subscribers.size){pending.delete(queue.shift()!.key);}
 active=queue.shift();if(!active)return;
 if(!worker){
  worker=new Worker(new URL('./territory.worker.ts',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{
   if(data.type==='persisted'){persistence.set(territoryCacheKey(data.hash,data.level),{saved:data.saved,writeMs:data.writeMs});if(persistence.size>100)persistence.delete(persistence.keys().next().value!);for(const listener of listeners)listener();return;}
   const job=active;if(!job||job.id!==data.id)return;active=undefined;
   if(data.error)settle(job,new Error(data.error));
   else{
    const geometry=unpackGeometry(data.packed);
    const value:Value=job.command.type==='load'?{asset:data.asset,geometry}:{geometry,actual:data.actual,source:data.source,readMs:data.readMs,computeMs:data.computeMs,reason:data.reason};
    const bytes=packedBytes(data.packed)*4,kind=job.command.type,cache=caches[kind];
    if(bytes<=LIMIT){totals[kind]-=cache.get(job.key)?.bytes??0;cache.delete(job.key);cache.set(job.key,{value,bytes});totals[kind]+=bytes;while(totals[kind]>LIMIT){const first=cache.keys().next().value!;totals[kind]-=cache.get(first)!.bytes;cache.delete(first);}}
    settle(job,undefined,value);
   }pump();
  };
  worker.onerror=e=>{if(active)settle(active,new Error(e.message));active=undefined;worker?.terminate();worker=undefined;pump();};
 }
 worker.postMessage({id:active.id,...active.command});
}
function request(command:Command,key:string,signal:AbortSignal):Promise<Value>{
 if(signal.aborted)return Promise.reject(new DOMException('Cancelled','AbortError'));
 const cache=caches[command.type],hit=cache.get(key);
 if(hit){cache.delete(key);cache.set(key,hit);return Promise.resolve(command.type==='render'?{...hit.value,source:'memory',computeMs:0,readMs:0}:hit.value);}
 return new Promise((resolve,reject)=>{
  let job=pending.get(key);if(!job){job={id:++sequence,key,command,subscribers:new Set()};pending.set(key,job);queue.push(job);}
  const target=job;const subscriber:Subscriber={signal,resolve,reject,abort:()=>{target.subscribers.delete(subscriber);reject(new DOMException('Cancelled','AbortError'));}};
  target.subscribers.add(subscriber);signal.addEventListener('abort',subscriber.abort,{once:true});pump();
 });
}
export function loadTerritoryAsset(url:string,signal:AbortSignal){return request({type:'load',url},'load:'+url,signal) as Promise<LoadedAsset>;}
export function requestTerritory(asset:TerritoryAsset,level:TerritoryLevel,coastLevel:MapLod,signal:AbortSignal){return request({type:'render',asset,level,coastLevel},territoryCacheKey(renderHash(asset,coastLevel),level),signal) as Promise<TerritoryResult>;}
