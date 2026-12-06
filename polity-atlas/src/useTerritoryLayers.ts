import {useMemo,useEffect} from 'react';
import type {MultiLineString} from 'geojson';
import type {Region} from './domain';
import type {MapLod} from './mapLod';

export function useTerritoryLayers(regions:Region[],selected:string,level:MapLod,invalidate:()=>void){
 const result=useMemo(()=>{
  const layers=[...regions].sort((a,b)=>Number(a.polityId===selected)-Number(b.polityId===selected)).map(r=>{
   const geometry=r.geometryAt(level);
   const lines:MultiLineString={type:'MultiLineString',coordinates:geometry.type==='Polygon'?geometry.coordinates:geometry.coordinates.flat()};
   return {...r,geometry,lines};
  });
  const profile=layers.map(r=>({id:r.key,target:level,actual:level,coastLevel:r.asset.hasCoast?level:undefined,source:'memory'}));
  return {layers,profile};
 },[regions,selected,level]);
 useEffect(()=>invalidate(),[result,invalidate]);
 return result;
}
