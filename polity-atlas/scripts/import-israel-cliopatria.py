"""Import Cliopatria with conservative, documented Sinai chronology repairs."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path
from shapely.geometry import shape, mapping, Point

ROOT = Path(__file__).resolve().parents[1]
SHA256 = '20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True)
    args = parser.parse_args()
    if hashlib.sha256(args.source.read_bytes()).hexdigest() != SHA256:
        raise ValueError('Source checksum mismatch')
    with zipfile.ZipFile(args.source) as archive:
        data = json.loads(archive.read(next(n for n in archive.namelist() if n.endswith('.geojson'))))
    features = sorted((f for f in data['features'] if f['properties']['Type'] == 'POLITY'
                       and f['properties']['Wikidata'] == 'Q801'), key=lambda f: f['properties']['FromYear'])
    if len(features) != 14:
        raise ValueError('Unexpected Israel source record count')
    territories = []
    next_year = 1948
    for f in features:
        p = f['properties']
        if p['FromYear'] != next_year:
            raise ValueError('Source contains a gap or overlap')
        next_year = p['ToYear'] + 1
        territories.append({
            'id': f"cliopatria-{p['FromYear']}-{p['ToYear']}",
            'period': {
                'start': {'year': 1948, 'month': 5, 'day': 14} if p['FromYear'] == 1948 else {'year': p['FromYear']},
                'end': {'year': next_year},
            },
            'controlType': 'unknown',
            'geometry': f['geometry'],
        })
    if next_year != 2025:
        raise ValueError('Unexpected final source year')
    # Isolate Sinai from the source itself, not from a fabricated frontier.
    # The 1973 outline excludes Sinai; the connected extra component in the
    # 1967/1976 outlines containing central Sinai is the same polygon.
    by_year = {f['properties']['FromYear']: shape(f['geometry']) for f in features}
    difference = by_year[1976].difference(by_year[1973])
    parts = list(difference.geoms) if hasattr(difference, 'geoms') else [difference]
    sinai = next(p for p in parts if p.covers(Point(33.8, 29.5)))
    if not sinai.covers(Point(34.25, 28.0)) or not by_year[1967].covers(sinai):
        raise ValueError('Unexpected Sinai component')
    corrected = []
    for t in territories:
        if t['id'] != 'cliopatria-1976-1982':
            corrected.append(t)
            continue
        geometry = mapping(shape(t['geometry']).difference(sinai))
        corrected.extend([
            dict(t, id='sinai-repair-1976-1982', geometry=geometry,
                 period={'start': {'year': 1976}, 'end': {'year': 1982, 'month': 4, 'day': 25}}),
            dict(t, id='sinai-withdrawal-1982', geometry=geometry,
                 period={'start': {'year': 1982, 'month': 4, 'day': 25}, 'end': {'year': 1983}}),
        ])
    # Restore the pre-war footprint only until the war starts. Later phased
    # withdrawal boundaries are unresolved; leave Sinai-specific gaps instead
    # of projecting the entire occupied peninsula through 1982.
    corrected.append({
        'id': 'sinai-prewar-1973',
        'period': {'start': {'year': 1973}, 'end': {'year': 1973, 'month': 10, 'day': 6}},
        'controlType': 'military', 'geometry': mapping(sinai),
    })
    territories = sorted(corrected, key=lambda t: tuple(t['period']['start'].get(k, 1) for k in ('year', 'month', 'day')))
    # As with the US, carry the final source shape forward for current display.
    # This does not assert observations beyond the source cutoff in 2024.
    territories[-1]['period']['end'] = None
    polity = {
        'id': 'israel', 'name': 'State of Israel', 'color': '#667e4b',
        'existence': {'start': {'year': 1948, 'month': 5, 'day': 14}, 'end': None, 'status': 'ongoing'},
        'territories': territories,
    }
    (ROOT / 'public/data/israel.json').write_text(
        json.dumps({'schemaVersion': 1, 'polities': [polity]}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
    print(f'Imported {len(territories)} records with Sinai repairs; withdrawal-stage gaps remain documented.')


if __name__ == '__main__':
    main()
