"""Offline source geometry import. Dates/identity policy lives in germany-cliopatria.json."""
import argparse
from datetime import date
import hashlib
import json
from pathlib import Path
import zipfile
from shapely import make_valid
from shapely.geometry import shape, mapping, MultiPolygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]

def parts(g):
    if g.geom_type == 'Polygon':
        return [g]
    return [p for child in getattr(g, 'geoms', []) for p in parts(child)]

def stamp(s):
    d = date.fromisoformat(s)
    return dict(year=d.year, month=d.month, day=d.day)

def iso(d):
    return date(d['year'], d.get('month', 1), d.get('day', 1)).isoformat()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path, required=True)
    args = parser.parse_args()
    cfg = json.loads((ROOT / 'scripts/germany-cliopatria.json').read_text())
    def read(name, digest):
        raw = (args.cache / name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError('Source checksum mismatch: ' + name)
        return raw
    source = cfg['source']
    read(source['archive'], source['sha256'])
    with zipfile.ZipFile(args.cache / source['archive']) as z:
        features = json.loads(z.read(next(n for n in z.namelist() if n.endswith('.geojson'))))['features']
    masks = cfg['countryMasks']
    countries = json.loads(read(masks['file'], masks['sha256']))['features']
    libya = make_valid(shape(next(f['geometry'] for f in countries if f['properties']['ADMIN'] == 'Libya')))
    africa = unary_union([make_valid(shape(f['geometry'])) for f in countries if f['properties']['CONTINENT'] == 'Africa'])
    records = []
    def add(id, start, end, geometry, control):
        if start >= end:
            return
        polygons = [orient(p) for p in parts(make_valid(geometry)) if p.area > 1e-9]
        if not polygons:
            return
        records.append(dict(id=id, period=dict(start=stamp(start), end=stamp(end)),
                            controlType=control, geometry=mapping(MultiPolygon(polygons))))
    baseline = {}
    for rule in cfg['baseline']:
        for f in features:
            p = f['properties']
            if p['Name'] != rule['name']:
                continue
            if 'from' in rule and (p['FromYear'], p['ToYear']) != (rule['from'], rule['to']):
                continue
            if 'minYear' in rule and not rule['minYear'] <= p['FromYear'] <= rule['maxYear']:
                continue
            y = p['FromYear']
            start = rule.get('start', f'{y}-01-01')
            end = rule.get('end', f"{p['ToYear'] + 1}-01-01")
            g = make_valid(shape(f['geometry']))
            baseline[y] = g
            add(f'cliopatria-{y}-europe', start, end, g.difference(africa), rule['controlType'])
            north = g.intersection(africa)
            if not north.is_empty:
                # Do not carry the annual African footprint beyond the Axis defeat.
                add(f'cliopatria-{y}-libya', max(start, '1941-02-12'), min(end, '1943-01-23'), north.intersection(libya), 'military')
                add(f'cliopatria-{y}-africa', max(start, '1941-02-12'), min(end, '1943-05-13'), north.difference(libya), 'military')
    rule = cfg['indirect']
    for f in features:
        p = f['properties']
        if p['Name'] != rule['name'] or p['FromYear'] > 1942 or p['ToYear'] < 1940:
            continue
        for y in range(max(1940, p['FromYear']), min(1942, p['ToYear']) + 1):
            g = make_valid(shape(f['geometry'])).difference(baseline[y])
            add(f'vichy-indirect-{y}', max(rule['start'], f'{y}-01-01'), min(rule['end'], f'{y+1}-01-01'), g, 'indirect')
    fallback = cfg['fallback']
    previous = json.loads(read(fallback['file'], fallback['sha256']))['polities'][0]
    for t in previous['territories']:
        start = max(iso(t['period']['start']), fallback['start'])
        end = iso(t['period']['end'])
        if start < end:
            add(t['id'], start, end, shape(t['geometry']), t['controlType'])
    records.sort(key=lambda t: (iso(t['period']['start']), t['id']))
    polity = dict(cfg['polity'], territories=records)
    (ROOT / 'public/data/deutsches-reich.json').write_text(json.dumps(dict(schemaVersion=1, polities=[polity]), ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf8')
    print(f'Imported {len(records)} records')

if __name__ == '__main__':
    main()
