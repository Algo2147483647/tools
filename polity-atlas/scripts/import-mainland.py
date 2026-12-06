"""Rebuild the archived geoBoundaries ADM3 geometry without changing live data.

python scripts/import-mainland.py --cache PATH
"""
import argparse
import hashlib
import json
from pathlib import Path
from geometry_io import read_geometry
from shapely import make_valid, get_num_coordinates
from shapely.geometry import shape, mapping, MultiPolygon, Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from pyproj import Geod

ROOT = Path(__file__).resolve().parents[1]

def parts(g):
    if g.geom_type == 'Polygon':
        return [g]
    return [p for c in getattr(g, 'geoms', []) for p in parts(c)]

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path, required=True)
    args = parser.parse_args()
    cfg = json.loads((ROOT/'scripts/mainland-sources.json').read_text(encoding='utf8'))
    def read(key):
        source = cfg['sources'][key]
        raw = (args.cache/source['file']).read_bytes()
        if hashlib.sha256(raw).hexdigest() != source['sha256']:
            raise ValueError('Source checksum mismatch: '+key)
        return json.loads(raw.decode('utf-8-sig'))
    source = read('adm3')['features']
    merged = unary_union([make_valid(shape(f['geometry'])) for f in source])
    countries = read('countries')['features']
    # Preserve the detailed source coast. Only subtract other countries' land;
    # intersecting China's coarse whole-country polygon would lose that detail.
    neighbors = [make_valid(shape(f['geometry'])) for f in countries
                 if f['properties']['ADMIN'] not in ('China', 'Hong Kong S.A.R.', 'Macao S.A.R')]
    neighbors = [g for g in neighbors if g.intersects(merged)]
    mainland = merged.difference(unary_union(neighbors))
    hk = unary_union([shape(f['geometry']) for f in read('hongKong')['features']])
    target = ROOT/'public/data/chinese-communist-polity.json'
    data = json.loads(target.read_text(encoding='utf8'))
    records = data['polities'][0]['territories']
    sar = [shape(read_geometry(t['geometry'], target)) for t in records if t['id'] in ('hong-kong', 'macao')]
    assert len(sar) == 2
    mainland = mainland.difference(unary_union([hk]+sar))
    mainland = MultiPolygon([orient(p) for p in parts(make_valid(mainland))])
    assert mainland.is_valid
    for name, pt in cfg['insidePoints'].items():
        assert mainland.covers(Point(pt)), name
    for name, pt in cfg['outsidePoints'].items():
        assert not mainland.covers(Point(pt)), name
    assert all(mainland.intersection(g).area < 1e-10 for g in sar)
    start = dict(year=1999, month=12, day=20)
    archive = ROOT/'archives'
    archive.mkdir(exist_ok=True)
    feature = dict(type='Feature', id='mainland-1999-present',
                   properties=dict(polityId=data['polities'][0]['id'], period=dict(start=start, end=None),
                                   controlType='unknown', license='ODbL-1.0'), geometry=mapping(mainland))
    (archive/'mainland-adm3.geojson').write_text(json.dumps(dict(type='FeatureCollection', features=[feature]),
                                              ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf8')
    geod = Geod(ellps='WGS84')
    report = dict(sourceFeatures=len(source), sourceCoordinates=int(get_num_coordinates(merged)),
                  outputCoordinates=int(get_num_coordinates(mainland)),
                  areaKm2=sum(abs(geod.geometry_area_perimeter(p)[0]) for p in mainland.geoms)/1e6,
                  valid=mainland.is_valid, insideChecks=len(cfg['insidePoints']), outsideChecks=len(cfg['outsidePoints']))
    (ROOT/'scripts/mainland-audit.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf8')
    print(json.dumps(report))

if __name__ == '__main__':
    main()
