"""Rebuild the dated ROC mainland observations from archived map scans.

Offline data preparation only; nothing here is imported by the application.
Requires Pillow, numpy, opencv-python-headless and shapely (2.x).
See docs/republic-of-china.md for source downloads and limitations.
"""
import argparse
from datetime import date, timedelta
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from shapely import make_valid
from shapely.geometry import MultiPolygon, Polygon, mapping
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]


def inverse(config, points):
    n, cx, cy, *coefficients = config['projection']
    x, y = points.T
    radius = np.hypot(x - cx, y - cy) / 1000
    longitude = config.get('lon0', 120) + np.degrees(np.arctan2(x - cx, y - cy)) / n
    return np.column_stack((longitude, np.polyval(coefficients, radius)))


def polygon_parts(geometry):
    if geometry.geom_type == 'Polygon':
        return [geometry]
    return [p for g in getattr(geometry, 'geoms', []) for p in polygon_parts(g)]


def ring(config, contour):
    points = cv2.approxPolyDP(contour, .8, True).reshape(-1, 2)
    if len(points) < 3:
        return None
    # Straight scan-frame edges become curves after georeferencing. Densify
    # BEFORE inversion instead of drawing a single invented geographic chord.
    dense = []
    for start, end in zip(points, np.roll(points, -1, axis=0)):
        steps = max(1, int(np.ceil(np.linalg.norm(end - start) / 4)))
        dense.extend(start + (end - start) * (j / steps) for j in range(steps))
    coordinates = inverse(config, np.asarray(dense)).round(5).tolist()
    return coordinates + [coordinates[0]]


def extract(config, cache, audit):
    path = cache / config['scan']
    if hashlib.sha256(path.read_bytes()).hexdigest() != config['sha256']:
        raise ValueError(f'Unexpected source scan: {path}')
    image = Image.open(path).convert('RGB')
    image.thumbnail(tuple(config['thumbnailBox']))
    if list(image.size) != config['imageSize']:
        raise ValueError('Unexpected working-image dimensions')
    pixels = np.asarray(image)
    rgb = cv2.medianBlur(pixels, config['medianKernel']).astype(float)
    red, green, blue = rgb.transpose(2, 0, 1)
    mask = ((green - red > 7) & (green - blue > config['greenBlueThreshold']) & (green > 100)).astype('uint8') * 255
    x0, y0, x1, y1 = config['rect']
    roi = np.zeros_like(mask)
    roi[y0:y1, x0:x1] = 255
    for x0, y0, x1, y1 in config['excludeRects']:
        roi[y0:y1, x0:x1] = 0
    mask &= roi
    kernel = np.ones((3, 3), np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
    contours, hierarchy = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    polygons, retained = [], []
    if hierarchy is None:
        raise ValueError('No control areas found')
    for i, contour in enumerate(contours):
        if hierarchy[0][i][3] != -1 or cv2.contourArea(contour) < config['minimumAreaPixels']:
            continue
        exterior = ring(config, contour)
        if exterior is None:
            continue
        retained.append(contour)
        holes = []
        j = hierarchy[0][i][2]
        while j != -1:
            # Keep red opposing-control enclaves. Blue inland waters and
            # printing inside a region do not interrupt its control area.
            if cv2.contourArea(contours[j]) >= 100:
                interior_mask = np.zeros_like(mask)
                cv2.drawContours(interior_mask, contours, j, 255, -1)
                selected = interior_mask != 0
                opposing = (red > green + 7) & (red > blue + 7)
                if np.mean(opposing[selected]) > .15:
                    interior = ring(config, contours[j])
                    if interior:
                        holes.append(interior)
                        retained.append(contours[j])
            j = hierarchy[0][j][0]
        polygons.extend(polygon_parts(make_valid(Polygon(exterior, holes))))
    geometry = MultiPolygon([orient(p, sign=1) for p in polygon_parts(make_valid(unary_union(polygons)))])
    if geometry.is_empty or not geometry.is_valid:
        raise ValueError('Invalid extracted geometry')
    if audit:
        audit.mkdir(parents=True, exist_ok=True)
        overlay = cv2.cvtColor(pixels, cv2.COLOR_RGB2BGR)
        cv2.drawContours(overlay, retained, -1, (255, 0, 0), 1)
        cv2.imwrite(str(audit / f"roc-{config['id']}.png"), overlay)
    start = date.fromisoformat(config['id'])
    historical = lambda d: dict(year=d.year, month=d.month, day=d.day)
    result = dict(id=f"mainland-{config['id']}", period=dict(start=historical(start), end=historical(start + timedelta(days=1))), controlType='military', geometry=mapping(geometry))
    print(result['id'], 'polygons:', len(geometry.geoms), 'valid:', geometry.is_valid)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache-dir', type=Path, required=True)
    parser.add_argument('--audit-dir', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT / 'public/data/republic-of-china.json')
    args = parser.parse_args()
    configs = json.loads((ROOT / 'scripts/roc-mainland-sources.json').read_text(encoding='utf-8'))
    records = [extract(c, args.cache_dir, args.audit_dir) for c in configs]
    dataset = json.loads(args.output.read_text(encoding='utf-8'))
    polity = next(p for p in dataset['polities'] if p['id'] == 'republic-of-china')
    replacing = {r['id'] for r in records}
    polity['territories'] = [r for r in polity['territories'] if r['id'] not in replacing] + records
    polity['territories'].sort(key=lambda r: tuple(r['period']['start'].get(k, 1) for k in ('year', 'month', 'day')))
    args.output.write_text(json.dumps(dataset, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
