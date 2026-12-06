import { useEffect, useState } from 'react';
import type { Region, RegionReference } from './domain';
import { loadTerritoryAsset } from './territoryClient';
export function resolveGeometryPath(reference:string,datasetURL:string){
 const url=new URL(reference,datasetURL);if(!['http:','https:'].includes(url.protocol)||url.origin!==new URL(datasetURL).origin)throw new Error('Geometry must use a same-origin relative path');return url.href;
}
export function useResolvedRegions(references:RegionReference[]){
 const [state,setState]=useState<{references:RegionReference[];regions:Region[];error:string}>({references:[],regions:[],error:''});
 useEffect(()=>{
  const abort=new AbortController();
  const resolved=new Map<number,Region>(), errors=new Map<number,string>();
  const publish=()=>setState({references,regions:Array.from(resolved.keys()).sort((a,b)=>a-b).map(i=>resolved.get(i)!),error:Array.from(errors.values()).join('\n')});
  references.forEach((r,i)=>{
   loadTerritoryAsset(r.territory.geometry,abort.signal).then(loaded=>{
    if(abort.signal.aborted)return;
    resolved.set(i,{...r,asset:loaded.asset,geometryAt:loaded.geometryAt,territory:{...r.territory,get geometry(){return loaded.geometry;}}});
    publish();
   },e=>{
    if(abort.signal.aborted)return;
    errors.set(i,String(e));publish();
   });
  });
  return()=>abort.abort();
 },[references]);
 return state.references===references?state:{references,regions:[],error:''};
}
