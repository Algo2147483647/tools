import initGeos from 'geos-wasm';
import { geojsonToGeosGeom, geosGeomToGeojson } from 'geos-wasm/helpers';
import { assembleTerritoryPlan, type TerritoryPlan } from './territoryGeometry';
import { geoArea } from 'd3-geo';
import { toleranceMeters } from './mapLod';
import type { TerritoryLevel } from './territoryLod';
import type { Geometry } from './domain';
let engine:ReturnType<typeof initGeos>|undefined;
export function loadSimplifier(){return engine??=initGeos();}
export async function prepareTerritory(plan:TerritoryPlan, requested:TerritoryLevel){
 return prepareTerritoryNow(plan,requested,requested==='original'?undefined:await loadSimplifier());
}
export function prepareTerritoryNow(plan:TerritoryPlan, requested:TerritoryLevel, geos?:Awaited<ReturnType<typeof initGeos>>){
 const start=performance.now();
 const finish=(geometry:Geometry,actual:TerritoryLevel)=>({geometry:(() => {
    const orient=(rings:number[][][])=>rings.map((r,i)=>(geoArea({type:'Polygon',coordinates:[r]})>2*Math.PI)===(i===0)?r.slice().reverse():r);
    return geometry.type==='Polygon'?{...geometry,coordinates:orient(geometry.coordinates)}:{...geometry,coordinates:geometry.coordinates.map(orient)};
  })(),actual,reason:'',computeMs:performance.now()-start});
 if(requested==='original')return finish(assembleTerritoryPlan(plan),requested);
 if(!geos)throw new Error('Missing line simplifier');
 const level=requested;
  const simplified=plan.map(p=>p.map(r=>r.map(part=>{
   if(part.coast||part.coordinates.length<3||part.coordinates.some((p,i)=>Math.abs(p[1])>80||(i>0&&Math.abs(p[0]-part.coordinates[i-1][0])>180)))return part;
   const sy=6371000*Math.PI/180,sx=sy*Math.cos(part.coordinates.reduce((s,p)=>s+p[1],0)/part.coordinates.length*Math.PI/180);
   let input=0,output=0;
   try{input=geojsonToGeosGeom({type:'LineString',coordinates:part.coordinates.map(p=>[p[0]*sx,p[1]*sy])},geos);output=geos.GEOSTopologyPreserveSimplify(input,toleranceMeters(level));
    const g=geosGeomToGeojson(output,geos) as {type:'LineString';coordinates:number[][]};
    const coordinates=g.coordinates.map(p=>[p[0]/sx,p[1]/sy]);coordinates[0]=part.coordinates[0];coordinates[coordinates.length-1]=part.coordinates.at(-1)!;return {...part,coordinates};
   }finally{if(input)geos.GEOSGeom_destroy(input);if(output)geos.GEOSGeom_destroy(output);}
  })));
  for(let p=0;p<simplified.length;p++)for(let r=0;r<simplified[p].length;r++)if(simplified[p][r].reduce((n,s)=>n+s.coordinates.length-1,0)<3)simplified[p][r]=plan[p][r];
  return finish(assembleTerritoryPlan(simplified),level);
}
