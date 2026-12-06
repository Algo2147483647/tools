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
  Promise.all(references.map(async r=>{try{const loaded=await loadTerritoryAsset(r.territory.geometry,abort.signal);return {region:{...r,asset:loaded.asset,territory:{...r.territory,geometry:loaded.geometry}} as Region};}catch(e){return {error:String(e)};}})).then(results=>{
   if(!abort.signal.aborted)setState({references,regions:results.flatMap(r=>r.region?[r.region]:[]),error:results.flatMap(r=>r.error?[r.error]:[]).join('\n')});
  });return()=>abort.abort();
 },[references]);return state.references===references?state:{references,regions:[],error:''};
}
