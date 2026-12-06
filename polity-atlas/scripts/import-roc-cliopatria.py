"""Import the ROC mainland-era annual geometries; retain separately curated island records."""
import argparse,hashlib,json,zipfile
from pathlib import Path
from geometry_io import read_geometry
from shapely.geometry import shape,mapping,MultiPolygon,box
from shapely.geometry.polygon import orient
from shapely import make_valid
ROOT=Path(__file__).resolve().parents[1]
def parts(g):
 if g.geom_type=='Polygon':return [g]
 return [p for c in getattr(g,'geoms',[]) for p in parts(c)]
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--source',type=Path,required=True);args=parser.parse_args()
 config=json.loads((ROOT/'scripts/roc-cliopatria.json').read_text())
 if hashlib.sha256(args.source.read_bytes()).hexdigest()!=config['sha256']:raise ValueError('Source checksum mismatch')
 with zipfile.ZipFile(args.source) as z:
  data=json.loads(z.read(next(n for n in z.namelist() if n.endswith('.geojson'))))
 target=ROOT/'public/data/republic-of-china.json';output=json.loads(target.read_text());polity=output['polities'][0]
 islands=[t for t in polity['territories'] if not t['id'].startswith('mainland-')]
 footprints=[shape(read_geometry(t['geometry'], target)) for t in islands];records=[];covered=set()
 for f in data['features']:
  p=f['properties'];start=max(1912,p['FromYear']);end=min(1949,p['ToYear'])
  if p['Wikidata'] not in config['geometryEntityIds'] or start>end:continue
  g=make_valid(shape(f['geometry']));polygons=parts(g);largest=max(polygons,key=lambda p:p.area)
  # Preserve mainland and Hainan; remove detached components in the Taiwan/Penghu
  # region or matching separately curated island groups, avoiding duplicate fills.
  retained=[orient(poly) for poly in polygons if poly==largest or (not box(119.3,21.5,123,26).covers(poly.representative_point()) and not any(poly.intersects(footprint) for footprint in footprints))]
  records.append(dict(id=f'mainland-cliopatria-{start}-{end}',period=dict(start=dict(year=start),end=dict(year=end+1)),controlType='unknown',geometry=mapping(MultiPolygon(retained))))
  covered.update(range(start,end+1))
 if covered!=set(range(1912,1950)):raise ValueError('Incomplete source coverage: '+str(sorted(set(range(1912,1950))-covered)))
 polity['territories']=sorted(records+islands,key=lambda t:tuple(t['period']['start'].get(k,1) for k in ['year','month','day']))
 target.write_text(json.dumps(output,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
 print(f'Imported {len(records)} mainland intervals, 1912–1949; retained {len(islands)} island records')
if __name__=='__main__':main()
