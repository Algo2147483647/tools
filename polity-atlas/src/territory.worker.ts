import { buildTerritoryPlan } from './territoryGeometry';
import { prepareTerritory } from './territoryPrepare';
import { loadTerritorySource } from './territorySources';
import { packGeometry, type PackedGeometry } from './geometryCodec';
import { readTerritory, writeTerritory } from './territoryStore';
import type { TerritoryLevel } from './territoryLod';
import type { MapLod } from './mapLod';
import type { TerritoryAsset } from './domain';
let timer:ReturnType<typeof setTimeout>|undefined;
const writes=new Map<string,{hash:string;level:TerritoryLevel;packed:PackedGeometry}>();
type Job={id:number;type:'load';url:string}|{id:number;type:'render';asset:TerritoryAsset;level:TerritoryLevel;coastLevel:MapLod};
self.onmessage=async({data}:MessageEvent<Job>)=>{
 try{
  const loaded=await loadTerritorySource(data.type==='load'?data.url:data.asset.url);
  if(data.type==='load'){
   const {geometry}=await prepareTerritory(buildTerritoryPlan(loaded.document,loaded.source,'original'),'original');
   const packed=packGeometry(geometry);self.postMessage({id:data.id,type:'loaded',asset:loaded.asset,packed});return;
  }
  if(loaded.asset.hash!==data.asset.hash)throw new Error('Territory source changed; reload the dataset');
  const coastLevel=loaded.asset.hasCoast?data.coastLevel:'original';
  const hash=loaded.asset.hash+':'+coastLevel,mark=performance.now();
  const hit=await readTerritory(hash,data.level),readMs=performance.now()-mark;
  if(hit){self.postMessage({id:data.id,packed:hit,actual:data.level,source:'indexeddb',readMs,computeMs:0});return;}
  const plan=buildTerritoryPlan(loaded.document,loaded.source,coastLevel);
  const result=await prepareTerritory(plan,data.level),packed=packGeometry(result.geometry);
  self.postMessage({id:data.id,packed,actual:result.actual,source:'computed',computeMs:result.computeMs,readMs,reason:result.reason});
  if(data.level!=='original'){
   writes.set(hash+':'+data.level,{hash,level:data.level,packed});clearTimeout(timer);
   timer=setTimeout(async()=>{const pending=[...writes.values()];writes.clear();for(const w of pending){const start=performance.now(),saved=await writeTerritory(w.hash,w.level,w.packed);self.postMessage({type:'persisted',hash:w.hash,level:w.level,saved,writeMs:performance.now()-start});}},600);
  }
 }catch(e){self.postMessage({id:data.id,error:e instanceof Error?e.message:String(e)});}
};
