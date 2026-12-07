import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { expect, it } from 'vitest';
import { assembleTerritoryPlan, buildTerritoryPlan, validateTerritoryDocument, type CoastSource } from '../src/territoryGeometry';
import { mapLevels } from '../src/mapLod';
const data=JSON.parse(readFileSync('public/data/communist-party-of-china.json','utf8'));
const file=resolve('public/data',data.polities[0].territories.find((t:{id:string})=>t.id==='mainland-1999-present').geometry);
const doc=validateTerritoryDocument(JSON.parse(readFileSync(file,'utf8')));
const indexFile=resolve(dirname(file),doc.basemap.file),index=JSON.parse(readFileSync(indexFile,'utf8'));
const raw=JSON.parse(readFileSync(resolve(dirname(indexFile),index.file),'utf8'));
export const coastSource:CoastSource={index,lines:Object.fromEntries(Object.entries(index.lines).map(([id,v])=>{const x=v as {feature:number;part:number};const g=raw.features[x.feature].geometry;return [id,g.type==='LineString'?g.coordinates:g.coordinates[x.part]];}))};
for(const level of mapLevels)it(`assembles mainland at ${level}`,()=>{const g=assembleTerritoryPlan(buildTerritoryPlan(doc,coastSource,level));expect(g.coordinates.length).toBeGreaterThan(0);});
import { prepareTerritory } from '../src/territoryPrepare';
import { packGeometry } from '../src/geometryCodec';
import { coastCoordinates } from '../src/territoryGeometry';
it('keeps shared coastal paths while validating derived mainland geometry',async()=>{
 for(const level of mapLevels)for(const inland of ['10km','2km','0.5km','original'] as const){const plan=buildTerritoryPlan(doc,coastSource,level);const r=await prepareTerritory(plan,inland);expect(r.actual).toBe(inland);expect(packGeometry(r.geometry).coordinates.length).toBeGreaterThan(0);}
},30000);
it('rejects incompatible versions and invalid positions',()=>{
 expect(()=>buildTerritoryPlan({...doc,basemap:{...doc.basemap,version:'wrong'}},coastSource,'original')).toThrow('version');
 expect(()=>coastCoordinates({type:'coast',lineId:'coast-278-0',from:{segment:999999,fraction:0},to:{segment:1,fraction:0},direction:'reverse'},coastSource,'original')).toThrow('range');
});

it('resolves fractions, reverse traversal and wrapped closed coast ranges',()=>{
 const source:CoastSource={index:{schemaVersion:1,version:'v',lodVersion:'l',file:'c',lines:{a:{feature:0,part:0,closed:true,length:5}},levels:{'10km':{a:[[0,1,2,3,4]]}}},lines:{a:[[100,20],[110,20],[110,30],[100,30],[100,20]]}};
 const part={type:'coast' as const,lineId:'a',from:{segment:3,fraction:.5},to:{segment:1,fraction:.5},direction:'forward' as const,wrap:true};
 expect(coastCoordinates(part,source,'original')).toEqual([[100,25],[100,20],[110,20],[110,25]]);
 expect(coastCoordinates({...part,from:part.to,to:part.from,direction:'reverse'},source,'10km')).toEqual([[110,25],[110,20],[100,20],[100,25]]);
 expect(coastCoordinates({type:'coast',lineId:'a',whole:true,direction:'forward'},source,'5km')).toBeNull();
});
