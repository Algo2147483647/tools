"""Publish fresh German map reconstructions; never reuse former polity geometry.
Usage: python scripts/publish-germany-territories.py EXTERNAL_CACHE
"""
from pathlib import Path
from datetime import datetime
from concurrent.futures import ProcessPoolExecutor, as_completed
import json, hashlib, sys, shutil
from shapely.geometry import shape, Polygon
from shapely.ops import transform, unary_union
from pyproj import Transformer
from geometry_io import resolve_coast_geometry
from shapely import set_precision, make_valid
from territory_format import TerritoryConverter
from territory_junctions import junction_document
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads(p.read_text(encoding='utf8'))
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def dt(s):return dict(zip(('year','month','day'),map(int,s.split('-'))))
def init_converter():
 global converter,lengths
 converter=TerritoryConverter(ROOT/'public/basemap')
 lengths={k:v['length']-1 for k,v in converter.index['lines'].items()}
def convert_one(task):
 rawtext,cached=task
 g=set_precision(make_valid(shape(json.loads(rawtext)).simplify(.001,preserve_topology=True)),1e-7)
 doc,stats,_=converter.convert(g,.012)
 doc=junction_document(doc,lengths)
 write(Path(cached),doc)
 return stats

def main():
 C=Path(sys.argv[1]).resolve();target=ROOT/'public/data/deutsches-reich.json';folder=ROOT/'public/geometries'
 data=read(target);assert len(data['polities'])==1 and data['polities'][0]['id']=='germany-nazi-government'
 old=[(target.parent/t['geometry']).resolve() for t in data['polities'][0]['territories']]
 records=read(C/'germany-stages.json');assert len(records)>100
 version=read(ROOT/'public/basemap/coast-index.json')['version']
 estonia=unary_union([shape(f['geometry']) for f in read(C/'map-units.geojson')['features'] if f['properties']['GEOUNIT']=='Estonia'])
 metric=Transformer.from_crs(4326,3035,always_xy=True).transform
 publication_cache={}
 converted={};audits={};cache=C/'converted';cache.mkdir(exist_ok=True);pending={};hashes={}
 for r in records:
  rawtext=(C/'assembled'/(r['id']+'.geojson')).read_text(encoding='utf8')
  rawhash=hashlib.sha256((rawtext+version+'-v2').encode()).hexdigest();hashes[r['id']]=rawhash
  cached=cache/(rawhash+'.json')
  if not cached.exists():pending[rawhash]=(rawtext,str(cached))
 print('Converting',len(pending),'distinct fresh outlines',flush=True)
 if pending:
  with ProcessPoolExecutor(max_workers=4,initializer=init_converter) as pool:
   futures={pool.submit(convert_one,t):h for h,t in pending.items()}
   for i,f in enumerate(as_completed(futures)):
    audits[futures[f]]=f.result();print('Converted',i+1,'/',len(futures),flush=True)
 for r in records:
  doc=read(cache/(hashes[r['id']]+'.json'))
  if r['id'].startswith('continental-'):
   key=(hashes[r['id']],r['start']>='1944-12-01')
   if key not in publication_cache:
    coords=resolve_coast_geometry(doc,folder/'fresh-output.json')['coordinates'];kept=[]
    for item,c in zip(doc['polygons'],coords):
     polygon=Polygon(c[0],c[1:]);m=make_valid(transform(metric,polygon))
     if m.area<5e6 or m.buffer(-3000).is_empty:continue
     if key[1] and estonia.covers(polygon.representative_point()):continue
     kept.append(item)
    publication_cache[key]={**doc,'polygons':kept}
   doc=publication_cache[key]
  encoded=json.dumps(doc,separators=(',',':'));digest=hashlib.sha256(encoded.encode()).hexdigest()[:16]
  name='germany-rebuilt-'+digest+'.json'
  (folder/name).write_text(encoded+'\n',encoding='utf8');converted[r['id']]='../geometries/'+name
 backup=C/'backup'/datetime.now().strftime('%Y%m%d-%H%M%S');backup.mkdir(parents=True)
 shutil.copy2(target,backup/target.name)
 for f in old:
  if f.parent!=folder.resolve():raise ValueError('Unexpected previous geometry path')
  if f.exists():shutil.copy2(f,backup/f.name)
 data['polities'][0]['territories']=[dict(id=r['id'],period=dict(start=dt(r['start']),end=dt(r['end'])),controlType=r['controlType'],geometry=converted[r['id']]) for r in records]
 write(target,data);write(C/'conversion-audit.json',audits)
 manifest=read(ROOT/'public/data/index.json')
 used={(ROOT/'public/data'/t['geometry']).resolve() for f in manifest['files'] for p in read(ROOT/'public/data'/f)['polities'] for t in p['territories']}
 for f in set(old):
  if f.parent==folder.resolve() and f not in used and f.exists():f.unlink()
 print('Published',len(records),'records;',len(set(converted.values())),'geometries',flush=True)
if __name__=='__main__':main()
