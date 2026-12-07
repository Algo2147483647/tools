"""Rebuild Israel from independent sources; keep downloads outside the repository.

Requires numpy, shapely, pyproj, pymupdf and requests. Historical map traces and
their calibration points are in prepare-israel-territories.py. No old Israeli
geometry is an input. See docs/israel.md for coverage and accuracy limitations.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import zipfile

import requests

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--cache', type=Path, required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
cache = args.cache.resolve()
if cache.is_relative_to(root):
    parser.error('Use an external cache directory, outside the project.')
cache.mkdir(parents=True, exist_ok=True)
manifest = json.loads((root / 'scripts/israel-territory-sources.json').read_text())
for source in manifest['inputs']:
    target = cache / source['file']
    if not target.exists():
        response = requests.get(source['url'], timeout=180)
        response.raise_for_status()
        data = response.content
        if 'zipMember' in source:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                matches = [n for n in archive.namelist() if Path(n).name == source['zipMember']]
                if len(matches) != 1:
                    raise ValueError('Ambiguous source archive')
                data = archive.read(matches[0])
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    if hashlib.sha256(target.read_bytes()).hexdigest() != source['sha256']:
        raise ValueError(f'Source changed: {source["file"]}; review before rebuilding')
for script in ['prepare-israel-territories.py', 'publish-israel-territories.py']:
    subprocess.run([sys.executable, str(root / 'scripts' / script), str(cache)], check=True)
