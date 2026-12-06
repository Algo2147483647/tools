import { assembleTerritoryPlan, buildTerritoryPlan, validateTerritoryDocument, type CoastSource } from '../src/territoryGeometry';
import { readFileSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { datasetSchema, geometrySchema, type Geometry } from '../src/domain';
const sources=new Map<string,CoastSource>(),geometries=new Map<string,Geometry>();
export function readTerritory(file:string){
 if(process.env.POLITY_GEOMETRY_DIRECTORY)file=resolve(process.env.POLITY_GEOMETRY_DIRECTORY,basename(file));
 const hit=geometries.get(file);if(hit)return hit;
 const doc=validateTerritoryDocument(JSON.parse(readFileSync(file,'utf8'))),indexPath=process.env.POLITY_GEOMETRY_DIRECTORY?resolve('public/basemap/coast-index.json'):resolve(dirname(file),doc.basemap.file);
 if(!sources.has(indexPath)){
  const index=JSON.parse(readFileSync(indexPath,'utf8')),coast=JSON.parse(readFileSync(resolve(dirname(indexPath),index.file),'utf8'));
  sources.set(indexPath,{index,lines:Object.fromEntries(Object.entries(index.lines).map(([id,v])=>{const info=v as {feature:number;part:number};const g=coast.features[info.feature].geometry;return [id,g.type==='LineString'?g.coordinates:g.coordinates[info.part]];}))});
 }
 const geometry=geometrySchema.parse(assembleTerritoryPlan(buildTerritoryPlan(doc,sources.get(indexPath)!,'original')));geometries.set(file,geometry);return geometry;
}
export function resolvedDataset(value:unknown){
 const data=datasetSchema.parse(value);return {...data,polities:data.polities.map(p=>({...p,territories:p.territories.map(t=>({...t,geometry:readTerritory(resolve('public/data',t.geometry))}))}))};
}
