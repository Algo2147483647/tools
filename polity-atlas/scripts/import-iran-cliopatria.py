"""Import the Islamic Republic of Iran with unchanged Cliopatria geometry."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path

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
                       and f['properties']['Name'] == 'Islamic Republic of Iran'), key=lambda f: f['properties']['FromYear'])
    territories = []
    next_year = 1979
    for f in features:
        p = f['properties']
        if p['FromYear'] != next_year:
            raise ValueError('Gap or overlap in source')
        next_year = p['ToYear'] + 1
        territories.append({
            'id': f"cliopatria-{p['FromYear']}-{p['ToYear']}",
            'period': {'start': {'year': 1979, 'month': 4, 'day': 1} if p['FromYear'] == 1979 else {'year': p['FromYear']}, 'end': {'year': next_year}},
            'controlType': 'unknown', 'geometry': f['geometry'],
        })
    if len(territories) != 7 or next_year != 2025:
        raise ValueError('Unexpected source coverage')
    territories[-1]['period']['end'] = None
    polity = {
        'id': 'islamic-republic-of-iran', 'name': 'Islamic Republic of Iran', 'color': '#927049',
        'existence': {'start': {'year': 1979, 'month': 4, 'day': 1}, 'end': None, 'status': 'ongoing'},
        'territories': territories,
    }
    (ROOT / 'public/data/iran.json').write_text(json.dumps({'schemaVersion': 1, 'polities': [polity]}, separators=(',', ':')) + '\n', encoding='utf8')
    print('Imported 7 unchanged Iran geometries; final record has an open end.')


if __name__ == '__main__':
    main()
