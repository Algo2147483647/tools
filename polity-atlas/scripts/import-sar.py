"""Build separate SAR land records from HAD districts, GSHHG coastline and geoBoundaries OSM data.

Usage: python scripts/import-sar.py --cache PATH
The cache contains hk-districts.json, chn-adm3.geojson and gshhg.zip.
"""
import argparse
import hashlib
import json
from pathlib import Path
from geometry_io import read_geometry
from shapely import make_valid
from shapely.geometry import shape, mapping, box, MultiPolygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]

def polygons(g):
    if g.geom_type == 'Polygon':
        return [g]
    return [p for child in getattr(g, 'geoms', []) for p in polygons(child)]

def encoded(g):
    return mapping(MultiPolygon([orient(p) for p in polygons(make_valid(g))]))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path, required=True)
    args = parser.parse_args()
    read = lambda name: json.loads((args.cache / name).read_text(encoding='utf-8-sig'))
    hk = unary_union([make_valid(shape(f['geometry'])) for f in read('hk-districts.json')['features']])
    import io, zipfile, shapefile
    raw = (args.cache/'gshhg.zip').read_bytes()
    assert hashlib.sha256(raw).hexdigest() == '8dbbe7e071e77e9e75f2d639239099ebca8d5c16d6a07df8169729d49f15cf41'
    bounds = box(113.50, 22.05, 114.51, 22.58)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        prefix = next(n[:-4] for n in z.namelist() if n.endswith('/f/GSHHS_f_L1.shp'))
        reader = shapefile.Reader(shp=io.BytesIO(z.read(prefix+'.shp')), shx=io.BytesIO(z.read(prefix+'.shx')), dbf=io.BytesIO(z.read(prefix+'.dbf')))
        land = unary_union([make_valid(shape(s.__geo_interface__)).intersection(bounds) for s in reader.iterShapes(bbox=list(bounds.bounds))])
    # Select the four named OSM Macao divisions by stable source IDs, not bbox.
    mac_ids = {'62558664B36300803449517', '62558664B22080335511958'}
    mac_features = [f for f in read('chn-adm3.geojson')['features'] if f['properties']['shapeID'] in mac_ids or any(n in f['properties']['shapeName'] for n in ('São Francisco Xavier', 'Nossa Senhora do Carmo'))]
    assert len(mac_features) == 4
    mac = unary_union([make_valid(shape(f['geometry'])) for f in mac_features])
    hk_land, mac_land = hk.intersection(land), mac
    # Basic guards catch missing coastlines, inverted coast directions and water fills.
    from pyproj import Geod
    geod = Geod(ellps='WGS84')
    area = lambda g: sum(abs(geod.geometry_area_perimeter(orient(p))[0]) for p in polygons(g))/1e6
    assert 900 < area(hk_land) < 1300, area(hk_land)
    assert 20 < area(mac_land) < 50, area(mac_land)
    target = ROOT / 'public/data/chinese-communist-polity.json'
    data = json.loads(target.read_text(encoding='utf8'))
    territories = data['polities'][0]['territories']
    territories[:] = [t for t in territories if t['id'] not in ('hong-kong', 'macao')]
    # Remove the entire SAR administrative footprints, including water, from
    # all source records so they cannot appear before handover or overlap later.
    masks = unary_union([hk, mac])
    for t in territories:
        g = shape(read_geometry(t['geometry'], target))
        if g.intersects(masks):
            t['geometry'] = encoded(g.difference(masks))
    for id, date, geometry in [('hong-kong', dict(year=1997, month=7, day=1), hk_land), ('macao', dict(year=1999, month=12, day=20), mac_land)]:
        territories.append(dict(id=id, period=dict(start=date, end=None), controlType='unknown', geometry=encoded(geometry)))
    target.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf8')
    provenance = dict(files={n: hashlib.sha256((args.cache/n).read_bytes()).hexdigest() for n in ['hk-districts.json','chn-adm3.geojson','gshhg.zip']}, areaKm2=dict(hongKong=area(hk_land), macao=area(mac_land)))
    (ROOT / 'scripts/sar-sources.json').write_text(json.dumps(provenance, indent=2)+'\n', encoding='utf8')
    print(json.dumps(provenance))

if __name__ == '__main__':
    main()
