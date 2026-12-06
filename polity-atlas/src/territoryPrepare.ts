import initGeos from 'geos-wasm';
import { geojsonToGeosGeom, geosGeomToGeojson } from 'geos-wasm/helpers';
import { assembleTerritoryPlan, type TerritoryPlan } from './territoryGeometry';
import { geoArea } from 'd3-geo';
import { territoryTolerance, type TerritoryLevel } from './territoryLod';
import type { Geometry } from './domain';
let engine:ReturnType<typeof initGeos>|undefined;
export async function prepareTerritory(plan:TerritoryPlan, requested:TerritoryLevel){
 const start=performance.now(),geos=await(engine??=initGeos());
 const finish=(geometry:Geometry,actual:TerritoryLevel)=>({geometry:(() => {
    const orient=(rings:number[][][])=>rings.map((r,i)=>(geoArea({type:'Polygon',coordinates:[r]})>2*Math.PI)===(i===0)?r.slice().reverse():r);
    return geometry.type==='Polygon'?{...geometry,coordinates:orient(geometry.coordinates)}:{...geometry,coordinates:geometry.coordinates.map(orient)};
  })(),actual,reason:'',computeMs:performance.now()-start});
 const level=requested;
  const simplified=plan.map(p=>p.map(r=>r.map(part=>{
   if(part.coast||part.coordinates.length<3||level==='original'||part.coordinates.some((p,i)=>Math.abs(p[1])>80||(i>0&&Math.abs(p[0]-part.coordinates[i-1][0])>180)))return part;
   const sy=6371000*Math.PI/180,sx=sy*Math.cos(part.coordinates.reduce((s,p)=>s+p[1],0)/part.coordinates.length*Math.PI/180);
   let input=0,output=0;
   try{input=geojsonToGeosGeom({type:'LineString',coordinates:part.coordinates.map(p=>[p[0]*sx,p[1]*sy])},geos);output=geos.GEOSTopologyPreserveSimplify(input,territoryTolerance[level]);
    const g=geosGeomToGeojson(output,geos) as {type:'LineString';coordinates:number[][]};
    const coordinates=g.coordinates.map(p=>[p[0]/sx,p[1]/sy]);coordinates[0]=part.coordinates[0];coordinates[coordinates.length-1]=part.coordinates.at(-1)!;return {...part,coordinates};
   }finally{if(input)geos.GEOSGeom_destroy(input);if(output)geos.GEOSGeom_destroy(output);}
  })));
  for(let p=0;p<simplified.length;p++)for(let r=0;r<simplified[p].length;r++)if(simplified[p][r].reduce((n,s)=>n+s.coordinates.length-1,0)<3)simplified[p][r]=plan[p][r];
  const geometry=assembleTerritoryPlan(simplified);let ptr=0;
  try{ptr=geojsonToGeosGeom(geometry,geos);if(geos.GEOSisValid(ptr)===1)return finish(geometry,level);
   {
    // Coarse basemap chords may collapse narrow land or cross an inland hole.
    // Node those intersections without changing the basemap's displayed lines.
    const fixed=geos.GEOSMakeValid(ptr);if(!fixed)throw new Error('Cannot resolve coast topology');
    try{
     const raw=geosGeomToGeojson(fixed,geos);
     const parts=(g:typeof raw):number[][][][]=>g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:g.type==='GeometryCollection'?g.geometries.flatMap(parts):[];
     const restored:Geometry={type:'MultiPolygon',coordinates:parts(raw)};
     const check=geojsonToGeosGeom(restored,geos);try{if(geos.GEOSisValid(check)!==1)throw new Error('Invalid coast geometry after assembly');}finally{geos.GEOSGeom_destroy(check);}
     return finish(restored,level);
    }finally{geos.GEOSGeom_destroy(fixed);}
   }
  }finally{if(ptr)geos.GEOSGeom_destroy(ptr);}
}
