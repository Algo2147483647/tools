"""Offline reconstruction; source cache is external to the application.

Requires numpy, Pillow, OpenCV, pyproj and shapely 2.x. See
docs/deutsches-reich.md for coverage, source licences and reproduction.
"""
import argparse
from datetime import date, timedelta
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from pyproj import Transformer
from shapely import make_valid, set_precision
from shapely.geometry import Polygon, MultiPolygon, shape, mapping, box
from shapely.geometry.polygon import orient
from shapely.ops import transform, unary_union

ROOT = Path(__file__).resolve().parents[1]


def parts(g):
    if g.geom_type == 'Polygon':
        return [g]
    return [p for c in getattr(g, 'geoms', []) for p in parts(c)]


def clean(g):
    return MultiPolygon([orient(p) for p in parts(make_valid(g)) if p.area > .00001])


def d(s):
    a = date.fromisoformat(s)
    return dict(year=a.year, month=a.month, day=a.day)


def feature_record(id, start, end, geometry, control='military'):
    g = clean(set_precision(make_valid(clean(geometry)), 0.00001))
    if g.is_empty:
        raise ValueError(f'Empty geometry: {id}')
    # JSON round-trip leaves ordinary numbers, never numpy scalars.
    geo = json.loads(json.dumps(mapping(g)), parse_float=lambda n: round(float(n), 5))
    return dict(id=id, period=dict(start=d(start), end=d(end)), controlType=control, geometry=geo)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--audit', type=Path, required=True)
    args = parser.parse_args()
    args.audit.mkdir(parents=True, exist_ok=True)
    config = json.loads((ROOT / 'scripts/deutsches-reich-sources.json').read_text())
    raw = (args.cache / 'cshapes.geojson').read_bytes()
    if hashlib.sha256(raw).hexdigest() != config['cshapes']['sha256']:
        raise ValueError('Unexpected CShapes release')
    features = json.loads(raw)['features']

    def country(code, at):
        for f in features:
            p = f['properties']
            start = (p['gwsyear'], p['gwsmonth'], p['gwsday'])
            end = (p['gweyear'], p['gwemonth'], p['gweday'])
            if p['gwcode'] == code and start <= at <= end:
                return make_valid(shape(f['geometry']))
        raise ValueError((code, at))

    pre = country(255, (1937, 1, 1))
    expanded = country(255, (1938, 10, 10))
    austria = country(305, (1938, 3, 13))
    # The modern Czech footprint is only a partition mask; the exterior comes
    # from the contemporary CShapes Czechoslovak polygon, not a modern claim.
    czech = country(316, (2000, 1, 1))
    protectorate = country(315, (1939, 3, 16)).intersection(czech).difference(expanded)
    denmark = country(390, (1940, 4, 9)).intersection(box(7, 54, 16, 58))
    bornholm = denmark.intersection(box(14.5, 54.8, 15.3, 55.4))
    norway = country(385, (1940, 6, 10)).intersection(box(4, 57, 32, 72))
    # A dated coverage cutoff is not an assertion that every region was lost
    # on that date. Later front observations are deliberately not forward-filled.
    cutoff = '1944-06-06'
    records = [
        feature_record('core-after-saar-return', '1935-03-01', '1939-09-07', pre, 'direct'),
        feature_record('core-after-saar-offensive', '1939-11-01', cutoff, pre, 'direct'),
        feature_record('austria-annexed', '1938-03-13', cutoff, austria, 'direct'),
        feature_record('sudeten-occupation-completed', '1938-10-10', cutoff, expanded.difference(pre), 'direct'),
        feature_record('bohemia-moravia-occupied', '1939-03-16', cutoff, protectorate),
        feature_record('denmark-occupied', '1940-04-09', '1945-05-05', denmark.difference(bornholm)),
        feature_record('bornholm-occupied', '1940-04-10', '1945-05-09', bornholm),
        feature_record('luxembourg-occupied', '1940-05-10', cutoff, country(212, (1940, 5, 10))),
        # Use June 22 for the Dutch polygon, after resistance in Zeeland ended;
        # do not equate the May 14 surrender with control of every island.
        feature_record('netherlands-post-campaign', '1940-06-22', cutoff, country(210, (1940, 6, 22))),
        feature_record('belgium-post-campaign', '1940-06-22', cutoff, country(211, (1940, 6, 22))),
        feature_record('norway-post-campaign', '1940-06-10', '1944-10-07', norway),
    ]
    forward = Transformer.from_crs('EPSG:4326', config['projection'], always_xy=True)
    inverse = Transformer.from_crs(config['projection'], 'EPSG:4326', always_xy=True)
    audits = []
    for source in config['maps']:
        path = args.cache / source['scan']
        if hashlib.sha256(path.read_bytes()).hexdigest() != source['sha256']:
            raise ValueError(f'Unexpected scan {path}')
        im = Image.open(path).convert('RGB')
        im.thumbnail((1200, 1200))
        rgb = np.asarray(im)
        gcp = np.asarray(source['gcps'])
        east, north = forward.transform(gcp[:, 0], gcp[:, 1])
        design = np.column_stack([east, north, np.ones(len(east))])
        affine, *_ = np.linalg.lstsq(design, gcp[:, 2:4], rcond=None)
        errors = np.linalg.norm(design @ affine - gcp[:, 2:4], axis=1)
        if errors.max() > source['maxResidualPixels']:
            raise ValueError(f'Unacceptable georeferencing residual: {source["date"]}: {errors}')
        inv_affine = np.linalg.inv(affine[:2])

        def to_geo(xy):
            en = (xy - affine[2]) @ inv_affine
            lon, lat = inverse.transform(en[:, 0], en[:, 1])
            return np.column_stack([lon, lat])

        blurred = cv2.medianBlur(rgb, 5).astype(float)
        r, g, b = blurred.transpose(2, 0, 1)
        mask = ((r > 230) & (g > 230) & (b > 225) & (r - g > -6)).astype('uint8') * 255
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        mask[:3] = mask[-3:] = 0
        mask[:, :3] = mask[:, -3:] = 0
        contours, hierarchy = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)

        def ring(contour):
            a = cv2.approxPolyDP(contour, .8, True).reshape(-1, 2)
            dense = []
            for p, q in zip(a, np.roll(a, -1, axis=0)):
                n = max(1, int(np.ceil(np.linalg.norm(q - p) / 4)))
                dense.extend(p + (q - p) * i / n for i in range(n))
            return to_geo(np.asarray(dense))

        polygons = []
        for i, contour in enumerate(contours):
            if hierarchy[0][i][3] != -1 or cv2.contourArea(contour) < 500:
                continue
            holes = []
            child = hierarchy[0][i][2]
            while child != -1:
                if cv2.contourArea(contours[child]) > 80:
                    interior = np.zeros_like(mask)
                    cv2.drawContours(interior, contours, child, 255, -1)
                    selected = interior > 0
                    # Text and unit arrows are ink, not territorial enclaves.
                    opposing = (r - g > 20) & (r > 100)
                    if np.mean(opposing[selected]) > .4:
                        holes.append(ring(contours[child]))
                child = hierarchy[0][child][0]
            polygons.extend(parts(make_valid(Polygon(ring(contour), holes))))
        observed = unary_union(polygons)
        allowed = [expanded, austria, czech, denmark, norway]
        for code in [210, 211, 212, 290, 366, 367, 368]:
            allowed.append(country(code, (1938, 1, 1)))
        # East-front coverage is deliberately restricted to north of 50 N;
        # the atlas does not distinguish Romanian from German occupied Ukraine.
        allowed.append(country(365, (1940, 7, 1)).intersection(box(-10, 50, 180, 85)))
        if source['date'] >= '1944-01-01':
            allowed += [country(220, (1944, 1, 1)), country(325, (1944, 1, 1)), country(310, (1944, 1, 1))]
        # Source borders and coastlines are generalized; use them only to mask
        # land and distinguish occupied countries from independent Axis allies.
        result = clean(observed.intersection(unary_union(allowed)))
        # Continuous records already cover parts of a dated observation. Store
        # only its additional area, avoiding darker double-filled overlaps.
        def stamp(value):
            return date(value['year'], value['month'], value['day'])
        observed_on = date.fromisoformat(source['date'])
        covered = [shape(t['geometry']) for t in records
                   if stamp(t['period']['start']) <= observed_on < stamp(t['period']['end'])]
        result = clean(result.difference(unary_union(covered)))
        # The surrender of German troops in Italy took effect May 2; the
        # 1 May atlas is still an observation, not a subsequent continuation.
        records.append(feature_record('front-' + source['date'], source['date'], (observed_on + timedelta(days=1)).isoformat(), result))
        audit = rgb.copy()
        for poly in parts(result):
            for contour in [poly.exterior, *poly.interiors]:
                lonlat = np.asarray(contour.coords)
                e, n = forward.transform(lonlat[:, 0], lonlat[:, 1])
                xy = np.column_stack([e, n, np.ones(len(e))]) @ affine
                cv2.polylines(audit, [xy.round().astype('int32')], True, (0, 80, 255), 1)
        Image.fromarray(audit).save(args.audit / (source['date'] + '.png'))
        audits.append(dict(date=source['date'], rmsPixels=float(np.sqrt(np.mean(errors ** 2))), maxPixels=float(errors.max()), polygons=len(result.geoms)))
    records.sort(key=lambda t: (t['period']['start']['year'], t['period']['start']['month'], t['period']['start']['day'], t['id']))
    polity = dict(id='germany-nazi-government', name='Deutsches Reich', color='#64717e',
                  existence=dict(start=d('1933-01-30'), end=d('1945-05-23'), status='ended'), territories=records)
    (ROOT / 'public/data/deutsches-reich.json').write_text(json.dumps(dict(schemaVersion=1, polities=[polity]), ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    (args.audit / 'calibration.json').write_text(json.dumps(audits, indent=2))
    print(json.dumps(dict(records=len(records), calibration=audits), indent=2))


if __name__ == '__main__':
    main()
