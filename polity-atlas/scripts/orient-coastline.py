"""Orient each complete coastline cycle counterclockwise on WGS84."""
import json
from collections import defaultdict
from pathlib import Path
from pyproj import Geod

path = Path(__file__).resolve().parents[1] / 'public/basemap/coastline.geojson'
data = json.loads(path.read_bytes())
geod = Geod(ellps='WGS84')
lines = []
ends = defaultdict(list)

def key(p):
    return (180 if p[0] == -180 else p[0], p[1])

for feature in data['features']:
    g = feature['geometry']
    for line in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):
        i = len(lines)
        lines.append(line)
        for point in (line[0], line[-1]):
            ends[key(point)].append(i)
assert all(len(v)==2 for v in ends.values())
seen = set()
changed = cycles = 0
for i, line in enumerate(lines):
    if i in seen:
        continue
    start = at = key(line[0])
    ring, pieces = [], []
    while True:
        seen.add(i)
        line = lines[i]
        reverse = key(line[0]) != at
        coords = line[::-1] if reverse else line
        assert key(coords[0]) == at
        ring.extend(coords if not ring else coords[1:])
        pieces.append((i, reverse))
        at = key(coords[-1])
        if at == start:
            break
        i, = (j for j in ends[at] if j not in seen)
    area = geod.polygon_area_perimeter(*zip(*ring))[0]
    assert area != 0
    for j, reverse in pieces:
        if reverse != (area < 0):
            lines[j].reverse()
            changed += 1
    cycles += 1
if changed:
    path.write_bytes(json.dumps(data,separators=(',',':')).encode())
print(cycles,'cycles;',changed,'lines reversed')
