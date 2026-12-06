import {loadTerritorySource} from './territorySources';
import {buildTerritoryPlan} from './territoryGeometry';
import {loadSimplifier,prepareTerritoryNow} from './territoryPrepare';
import {packGeometry,unpackGeometry} from './geometryCodec';
import {readTerritory,writeTerritory} from './territoryStore';
import type {Geometry} from './domain';
import type {MapLod} from './mapLod';

let displayedLevel:MapLod='10km';
export function setDisplayedTerritoryLevel(level:MapLod){displayedLevel=level;}
type Source=Awaited<ReturnType<typeof loadTerritorySource>>;
const prepared=new WeakMap<Source,Map<MapLod,Geometry>>();
export async function loadTerritoryAsset(url:string,signal:AbortSignal){
 const [loaded,engine]=await Promise.all([loadTerritorySource(url),loadSimplifier()]);
 signal.throwIfAborted();
 const {asset,document,source}=loaded;
 let existing=prepared.get(loaded);
 if(!existing){existing=new Map();prepared.set(loaded,existing);}
 const cache=existing;
 const hash=(level:MapLod)=>asset.hash+':'+(asset.hasCoast?level:'original');
 const initial=displayedLevel;
 if(initial!=='original'&&!cache.has(initial)){
  const hit=await Promise.race([readTerritory(hash(initial),initial),new Promise<undefined>(r=>setTimeout(r,20))]);
  if(hit&&!cache.has(initial))cache.set(initial,unpackGeometry(hit));
 }
 signal.throwIfAborted();
 const geometryAt=(level:MapLod)=>{
  let geometry=cache.get(level);
  if(!geometry){
   const plan=buildTerritoryPlan(document,source,asset.hasCoast?level:'original');
   geometry=prepareTerritoryNow(plan,level,engine).geometry;
   cache.set(level,geometry);
   if(level!=='original')void writeTerritory(hash(level),level,packGeometry(geometry));
  }
  return geometry;
 };
 return {asset,geometryAt,get geometry(){return geometryAt(displayedLevel);}};
}
