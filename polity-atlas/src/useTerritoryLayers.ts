import {useMemo,useEffect,useState} from 'react';
import type {Region,Geometry} from './domain';
import type {MapLod} from './mapLod';
import type {DrawLayer} from './mapRenderer';
import {ensureTerritoryGeometry,peekTerritoryGeometry,setDisplayedTerritoryLevel} from './territoryClient';

function layersFor(regions:Region[], selected:string, geometries:Geometry[]):DrawLayer[] {
 return regions.map((r,i)=>({...r,geometry:geometries[i],lines:{type:'MultiLineString' as const,coordinates:geometries[i].type==='Polygon'?geometries[i].coordinates:geometries[i].coordinates.flat()}}))
  .sort((a,b)=>Number(a.polityId===selected)-Number(b.polityId===selected));
}
export function useTerritoryLayers(regions:Region[],selected:string,level:MapLod,invalidate:()=>void){
 const [committed,setCommitted]=useState<{regions:Region[];selected:string;level:MapLod;layers:DrawLayer[]}>({regions:[],selected:'',level:'10km',layers:[]});
 const [error,setError]=useState('');
 const immediate=useMemo(()=>{
  const geometries=regions.map(r=>peekTerritoryGeometry(r.asset.url,level));
  return geometries.every((g):g is Geometry=>!!g)?{regions,selected,level,layers:layersFor(regions,selected,geometries as Geometry[])}:null;
 },[regions,selected,level]);
 useEffect(()=>{
  const abort=new AbortController();setError('');
  if(immediate){setCommitted(immediate);return;}
  Promise.all(regions.map(r=>ensureTerritoryGeometry(r.asset.url,level,abort.signal))).then(results=>{
   if(!abort.signal.aborted)setCommitted({regions,selected,level,layers:layersFor(regions,selected,results.map(r=>r.geometry))});
  },e=>{if(!abort.signal.aborted)setError(String(e));});
  return()=>abort.abort();
 },[regions,selected,level,immediate]);
 const result=immediate??committed;
 // Keep the coast and territory levels together while the worker prepares another level.
 useEffect(()=>{setDisplayedTerritoryLevel(result.level);invalidate();},[result,invalidate]);
 const layers=useMemo(()=>{
  const visible=new Set(regions.map(r=>r.polityId));
  return result.layers.every(r=>visible.has(r.polityId))?result.layers:result.layers.filter(r=>visible.has(r.polityId));
 },[result,regions]);
 const profile=useMemo(()=>layers.map(r=>({id:r.key,target:level,actual:result.level,coastLevel:r.asset.hasCoast?result.level:undefined,source:'worker'})),[layers,level,result.level]);
 return {layers,profile,level:result.level,pending:result.level!==level||result.regions!==regions,error};
}
