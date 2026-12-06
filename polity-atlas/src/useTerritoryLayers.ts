import { useEffect, useMemo, useState } from 'react';
import type { MultiLineString } from 'geojson';
import type { Region } from './domain';
import { sphericalGeometry } from './geo';
import { requestTerritory,watchPersistence,persistenceProfile,renderHash,type TerritoryResult } from './territoryClient';
import type { TerritoryLevel } from './territoryLod';
import type { MapLod } from './mapLod';
export function useTerritoryLayers(regions:Region[],selected:string,level:TerritoryLevel,coastLevel:MapLod,invalidate:()=>void){
 const [results,setResults]=useState(new Map<string,TerritoryResult>()),[revision,setRevision]=useState(0);
 useEffect(()=>invalidate(),[results,revision,invalidate]);
 useEffect(()=>watchPersistence(()=>{setRevision(v=>v+1);invalidate();}),[invalidate]);
 useEffect(()=>{
  const abort=new AbortController();
  for(const r of regions){const key=(renderHash(r.asset,coastLevel)+':'+level);requestTerritory(r.asset,level,coastLevel,abort.signal).then(result=>{
   if(!abort.signal.aborted){setResults(old=>new Map(old).set(key,result));invalidate();}
  }).catch(e=>{if(!abort.signal.aborted){setResults(old=>new Map(old).set(key,{geometry:{type:'MultiPolygon',coordinates:[]},actual:level,source:'error',computeMs:0,readMs:0,reason:String(e)}));invalidate();}});}
  return()=>abort.abort();
 },[regions,level,coastLevel,invalidate]);
 useEffect(()=>{const keys=new Set(regions.map(r=>(renderHash(r.asset,coastLevel)+':'+level)));setResults(old=>new Map([...old].filter(([k])=>keys.has(k))));},[regions,coastLevel,level]);
 return useMemo(()=>{
  const profile:Record<string,unknown>[]=[];
  const layers=[...regions].sort((a,b)=>Number(a.polityId===selected)-Number(b.polityId===selected)).map(r=>{
   const result=results.get((renderHash(r.asset,coastLevel)+':'+level));
   const geometry=result?.geometry??sphericalGeometry(r.territory.geometry);
   profile.push({id:r.key,target:level,coastLevel:r.asset.hasCoast?coastLevel:undefined,actual:result?.actual??'original',source:result?.source??'pending',computeMs:result?.computeMs??0,readMs:result?.readMs??0,reason:result?.reason,persistence:result&&persistenceProfile(r.asset,coastLevel,result.actual)});
   const lines:MultiLineString={type:'MultiLineString',coordinates:geometry.type==='Polygon'?geometry.coordinates:geometry.coordinates.flat()};return {...r,geometry,lines};
  });
  return {layers,profile,ready:regions.every(r=>results.has((renderHash(r.asset,coastLevel)+':'+level)))};
 },[regions,selected,results,level,coastLevel,revision]);
}
