"""Import unmodified Cliopatria geometry for the United States and Confederacy."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHA256 = '20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003'


def import_polity(features, name, polity_id, color, start, end, first, last):
    territories = []
    covered = set()
    for feature in features:
        p = feature['properties']
        if p['Type'] != 'POLITY' or p['Name'] != name:
            continue
        lo, hi = max(first, p['FromYear']), min(last, p['ToYear'])
        if lo > hi:
            continue
        covered.update(range(lo, hi + 1))
        # Source years are inclusive. Application intervals are [start, end).
        begin = start if lo == start['year'] else {'year': lo}
        finish = end if end and hi == end['year'] else {'year': hi + 1}
        territories.append({
            'id': f'cliopatria-{lo}-{hi}',
            'period': {'start': begin, 'end': finish},
            'controlType': 'unknown',
            'geometry': feature['geometry'],
        })
    if covered != set(range(first, last + 1)):
        raise ValueError(f'Incomplete coverage for {name}')
    territories.sort(key=lambda t: t['period']['start']['year'])
    return {
        'id': polity_id, 'name': name, 'color': color,
        'existence': {'start': start, 'end': end, 'status': 'ended' if end else 'ongoing'},
        'territories': territories,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True)
    args = parser.parse_args()
    if hashlib.sha256(args.source.read_bytes()).hexdigest() != SHA256:
        raise ValueError('Source checksum mismatch')
    with zipfile.ZipFile(args.source) as archive:
        data = json.loads(archive.read(next(n for n in archive.namelist() if n.endswith('.geojson'))))
    specs = [
        ('united-states.json', 'United States of America', 'united-states', '#416c9c',
         {'year': 1776, 'month': 7, 'day': 4}, None, 1776, 2024),
        ('confederate-states.json', 'Confederate States of America', 'confederate-states', '#a65c45',
         {'year': 1861, 'month': 2, 'day': 4}, {'year': 1865, 'month': 5, 'day': 5}, 1861, 1865),
    ]
    for filename, *spec in specs:
        polity = import_polity(data['features'], *spec)
        if polity['id'] == 'united-states':
            # Display the final source footprint through the present without
            # claiming new observations after the source's 2024 cutoff.
            polity['territories'][-1]['period']['end'] = None
        (ROOT / 'public/data' / filename).write_text(
            json.dumps({'schemaVersion': 1, 'polities': [polity]}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
        print(f"{filename}: {len(polity['territories'])} intervals")


if __name__ == '__main__':
    main()
