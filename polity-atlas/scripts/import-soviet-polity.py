"""Reproducible, conservative Soviet control atlas. See docs/soviet-polity.md.

Source archives and the intermediate GeoJSON audit stay outside public/.
No front lines are interpolated and no modern country is added as a proxy
for the area controlled by an invading army.
"""
import argparse
import hashlib
import json
import zipfile
from datetime import date
from pathlib import Path

from shapely import make_valid, normalize
from shapely.geometry import MultiPolygon, box, mapping, shape
from shapely.ops import unary_union
from territory_export import write_dataset

ROOT = Path(__file__).resolve().parents[1]
PINS = {
    'cliopatria.zip': '20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003',
    'cshapes.geojson': '384b1ea90b9419f30a858d7ec237c85a22c60d1b35b5f85f215a1204f9989d42',
    'ne-admin1.geojson': '22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5',
}


def parts(g):
    return [g] if g.geom_type == 'Polygon' else [p for c in getattr(g, 'geoms', []) for p in parts(c)]


def clean(g):
    return MultiPolygon([p for p in parts(make_valid(g)) if p.area > 1e-7])


def stamp(s):
    d = date.fromisoformat(s)
    return dict(year=d.year, month=d.month, day=d.day)


def conversion_version():
    h = hashlib.sha256()
    for path in [ROOT / 'public/basemap/coast-index.json', *[
            ROOT / 'scripts' / name for name in
            ['territory_export.py', 'territory_format.py', 'territory_junctions.py']]]:
        h.update(path.read_bytes())
    return h.hexdigest()


def geometry_key(g):
    return hashlib.sha256(normalize(shape(g)).wkb).hexdigest()


def cached_publish(data, target, audit):
    """Reuse only content-verified conversions of exactly the same input."""
    path = audit / 'converted-inputs.json'
    cache = json.loads(path.read_text(encoding='utf8')) if path.exists() else {}
    version = conversion_version()
    entries = cache.get('entries', {}) if cache.get('version') == version else {}
    keys = {}
    for p in data['polities']:
        for t in p['territories']:
            key = geometry_key(t['geometry'])
            keys[t['id']] = key
            hit = entries.get(key)
            if hit:
                f = (target.parent / hit['geometry']).resolve()
                if (f.parent == (ROOT / 'public/geometries').resolve() and f.exists()
                        and hashlib.sha256(f.read_bytes()).hexdigest() == hit['sha256']):
                    t['geometry'] = hit['geometry']
    write_dataset(data, target)
    # The shared exporter validates v1 before converting to v2. At fractional
    # coast junctions that last conversion can introduce a zero-area crossing.
    # Validate the actual shipped v2 rings, not only the intermediate geometry.
    from geometry_io import resolve_coast_geometry
    from territory_format import TerritoryConverter
    from territory_junctions import junction_document
    from shapely.validation import explain_validity
    documents, repairs, converter = {}, [], None
    for p in data['polities']:
        for t in p['territories']:
            ref = t['geometry']
            if ref in documents:
                continue
            f = (target.parent / ref).resolve()
            doc = json.loads(f.read_text(encoding='utf8'))
            g = shape(resolve_coast_geometry(doc, f))
            if g.is_valid:
                documents[ref] = ref
                continue
            original = make_valid(g)
            reason = explain_validity(g)
            if converter is None:
                converter = TerritoryConverter(ROOT / 'public/basemap')
            for attempt in range(4):
                intermediate, _ = converter.encode(make_valid(g))
                intermediate = converter.validate_document(intermediate)
                doc = junction_document(intermediate, {k: v['length'] - 1 for k, v in converter.index['lines'].items()})
                g = shape(resolve_coast_geometry(doc, f))
                if g.is_valid:
                    break
            if not g.is_valid:
                raise ValueError('Invalid published v2 topology: ' + ref)
            difference = original.symmetric_difference(g).area
            if difference > 1e-7:
                raise ValueError('Topology repair changed the historical footprint: ' + ref)
            documents[ref] = doc
            repairs.append(dict(record=t['id'], reason=reason, symmetricDifferenceSquareDegrees=difference))
    if repairs:
        for p in data['polities']:
            for t in p['territories']:
                t['geometry'] = documents[t['geometry']]
        write_dataset(data, target)
    (audit / 'published-topology.json').write_text(json.dumps(dict(
        uniqueGeometries=len(documents), allValid=True, repairs=repairs), indent=2), encoding='utf8')
    for p in data['polities']:
        for t in p['territories']:
            f = target.parent / t['geometry']
            entries[keys[t['id']]] = dict(geometry=t['geometry'], sha256=hashlib.sha256(f.read_bytes()).hexdigest())
    path.write_text(json.dumps(dict(version=version, entries=entries)), encoding='utf8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--audit', type=Path, required=True)
    parser.add_argument('--prepare-only', action='store_true')
    args = parser.parse_args()
    if args.audit.resolve().is_relative_to((ROOT / 'public').resolve()):
        raise ValueError('Intermediate audit must be outside public/')
    args.audit.mkdir(parents=True, exist_ok=True)

    def read(name):
        raw = (args.cache / name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != PINS[name]:
            raise ValueError('Source checksum mismatch: ' + name)
        return raw

    read('cliopatria.zip')
    with zipfile.ZipFile(args.cache / 'cliopatria.zip') as z:
        fs = json.loads(z.read(next(n for n in z.namelist() if n.endswith('.geojson'))))['features']
    cs = json.loads(read('cshapes.geojson'))['features']
    adm = json.loads(read('ne-admin1.geojson'))['features']
    tuva = make_valid(shape(next(f['geometry'] for f in adm if f['properties'].get('iso_3166_2') == 'RU-TY')))

    def country(code, at='1946-01-01'):
        day = tuple(map(int, at.split('-')))
        for f in cs:
            p = f['properties']
            a = (p['gwsyear'], p['gwsmonth'], p['gwsday'])
            b = (p['gweyear'], p['gwemonth'], p['gweday'])
            if p['gwcode'] == code and a <= day <= b:
                return make_valid(shape(f['geometry']))
        raise ValueError((code, at))

    sov = {}
    for f in fs:
        p = f['properties']
        if (p['Name'] == 'Union of Soviet Socialist Republics'
                or p['Name'] == 'Republics of the Soviet Union'
                or (p['Name'] == 'Russian Republic' and p['FromYear'] in [1918, 1919])):
            for year in range(p['FromYear'], p['ToYear'] + 1):
                sov[year] = (make_valid(shape(f['geometry'])), p)
    if sorted(sov) != list(range(1918, 1992)):
        raise ValueError('Unexpected Soviet source coverage')

    # Country masks partition existing source footprints. They never add a
    # whole foreign country to the USSR merely because troops were present.
    foreign = {
        'iran': country(630), 'afghanistan': country(700),
        'china': country(710), 'korea': country(731),
        'germany': country(265), 'austria': country(305),
        'poland': country(290), 'romania': country(360),
        'bulgaria': country(355), 'hungary': country(310),
        'czechoslovakia': country(315), 'norway': country(385),
        'denmark': country(390), 'mongolia': country(712),
    }
    outside = unary_union(list(foreign.values()))
    baltic = {name: country(code, '1939-01-01') for name, code in [('estonia', 366), ('latvia', 367), ('lithuania', 368)]}
    finland = country(375, '1939-01-01')
    romania_pre = country(360, '1939-01-01')
    kaliningrad = make_valid(shape(next(f['geometry'] for f in adm if f['properties'].get('iso_3166_2') == 'RU-KGD')))
    japanese_gains = sov[1946][0].difference(sov[1944][0]).intersection(box(140, 40, 180, 55))
    transcarpathia = country(315, '1938-01-01').difference(country(315))
    records, provenance = [], []

    def add(id, start, end, g, control, basis, precision='annual generalized footprint'):
        if start >= end:
            return
        g = clean(g)
        if g.is_empty:
            return
        records.append(dict(id=id, period=dict(start=stamp(start), end=stamp(end)), controlType=control, geometry=mapping(g)))
        provenance.append(dict(id=id, start=start, end=end, controlType=control, basis=basis, precision=precision))

    # Stable areas are not needlessly duplicated every year. The following
    # cut points capture changes of source geometry, control or chronology.
    cuts = {f'{y}-01-01' for y, (_, p) in sov.items() if y == p['FromYear']}
    cuts |= {'1992-01-01', '1939-10-06', '1939-11-15', '1940-03-14',
             '1940-06-15', '1940-06-17', '1940-07-04', '1940-08-03',
             '1940-08-05', '1940-08-06', '1944-10-11', '1945-09-03',
             '1945-05-09', '1946-01-22', '1946-02-02', '1946-04-07',
             '1991-09-06', '1991-12-21', '1991-12-26'}
    cuts = sorted(cuts)
    for start, end in zip(cuts, cuts[1:]):
        if start >= '1991-12-21':
            continue  # The surviving union institutions are not a land polygon.
        year = int(start[:4])
        raw, p = sov[year]
        year_outside = outside
        if year <= 1944:
            # The 1945 Polish border is only a partition mask. In 1939–44
            # Bialystok and other subsequently returned land belonged to the
            # Soviet-administered footprint, not postwar Poland.
            year_outside = outside.difference(foreign['poland'].intersection(sov[1940][0]))
        core = raw.difference(year_outside).difference(tuva)
        if year >= 1944:
            if start < '1946-04-07':
                core = core.difference(kaliningrad)
            if start < '1946-02-02':
                core = core.difference(japanese_gains)
            if start < '1946-01-22':
                core = core.difference(transcarpathia)
        # Delay source additions until occupation/cession actually occurred.
        if year == 1940:
            for name, area in baltic.items():
                core = core.difference(area)
            ceded_finland = core.intersection(finland)
            ceded_romania = core.intersection(romania_pre)
            core = core.difference(finland).difference(romania_pre)
            if start >= '1940-03-14':
                core = core.union(ceded_finland)
            if start >= '1940-07-04':
                core = core.union(ceded_romania)
        # 1991 source still includes the Baltic states: clip their restored
        # state polygons after recognition, without pretending bases vanished.
        if start >= '1991-09-06':
            core = core.difference(unary_union([country(c, '1991-10-01') for c in [366, 367, 368]]))
        control = 'unknown' if year <= 1923 else 'direct'
        add('core-' + start, start, end, core, control,
            f"Cliopatria {p['Name']} {p['FromYear']}–{p['ToYear']}; foreign/Tuva masks subtracted")
        if start >= '1944-10-11':
            add('tuva-direct-' + start, start, end, raw.intersection(tuva), 'direct', 'Tuva incorporation 1944-10-11; modern Tuva partition mask', 'approximate historical partition')

    # Occupied eastern Poland, separate from the unchanged 1936–1939 core.
    gains = sov[1940][0].difference(sov[1936][0]).intersection(country(290, '1939-01-01'))
    gains = gains.difference(country(368, '1940-01-01'))
    add('eastern-poland-occupation', '1939-10-06', '1939-11-15', gains, 'military', 'Cliopatria 1940 minus 1936, clipped to prewar Poland; post-campaign observation')
    add('eastern-poland-incorporated', '1939-11-15', '1940-01-01', gains, 'direct', 'Same footprint after incorporation into Soviet republics')
    for name, area, start, end in [
        ('konigsberg', kaliningrad, '1945-05-09', '1946-04-07'),
        ('south-sakhalin-kurils', japanese_gains, '1945-09-03', '1946-02-02'),
        ('transcarpathia', transcarpathia, '1945-05-09', '1946-01-22'),
    ]:
        add(name + '-military-administration', start, end,
            sov[1946][0].intersection(area).difference(outside), 'military',
            'Post-campaign source footprint; military administration before establishment of Soviet oblast',
            'generalized postwar area; no campaign advance reconstruction')
    for name, (occupation, incorporated) in {
        'lithuania': ('1940-06-15', '1940-08-03'),
        'latvia': ('1940-06-17', '1940-08-05'),
        'estonia': ('1940-06-17', '1940-08-06'),
    }.items():
        g = sov[1940][0].intersection(baltic[name])
        add(name + '-occupation', occupation, incorporated, g, 'military', 'Cliopatria 1940 intersected with prewar state; occupation chronology')
        add(name + '-incorporated', incorporated, '1941-01-01', g, 'direct', 'De facto Soviet administration; not a recognition-of-sovereignty claim')

    # Foreign source components have independent dates and types. Missing
    # wartime observations remain gaps rather than full-country inventions.
    windows = {
        'iran': ('1941-09-17', '1946-03-24'),
        'afghanistan': ('1979-12-27', '1988-05-15'),
        'china': ('1945-09-03', '1946-03-01'),
        'korea': ('1945-09-03', '1948-09-09'),
        'germany': ('1945-05-09', '1949-10-07'),
        'austria': ('1945-05-09', '1946-01-01'),
        'poland': ('1944-07-22', '1947-01-01'),
        'romania': ('1944-09-12', '1947-01-01'),
        'bulgaria': ('1944-09-09', '1947-01-01'),
        'hungary': ('1945-04-05', '1947-01-01'),
        'czechoslovakia': ('1945-05-09', '1945-12-01'),
    }
    seen = set()
    for year, (raw, p) in sov.items():
        key = (p['Name'], p['FromYear'], p['ToYear'])
        if key in seen:
            continue
        seen.add(key)
        for name, (lower, upper) in windows.items():
            # In these years intersections are only mismatched border
            # slivers. Explicit post-campaign reconstructions below replace
            # them; they must not coexist with those records.
            if ((name == 'china' and p['FromYear'] == 1945)
                    or (name == 'korea' and p['FromYear'] in [1945, 1948])
                    or (name == 'germany' and p['FromYear'] == 1949)
                    or (name == 'iran' and p['FromYear'] == 1941)):
                continue
            start, end = max(f"{p['FromYear']}-01-01", lower), min(f"{p['ToYear']+1}-01-01", upper)
            g = raw.intersection(foreign[name])
            if name == 'poland' and p['FromYear'] <= 1944:
                g = g.difference(sov[1940][0])
            if name == 'korea':
                g = g.intersection(box(-180, 38, 180, 90))
            add(name + '-military-' + str(p['FromYear']), start, end, g, 'military', f"Cliopatria {p['FromYear']}–{p['ToYear']} component; dated conservative coverage cap")

    # The 1946 Far East source depicts the post-1945-campaign situation.
    # Use it only after Japanese surrender, never before the Soviet invasion.
    for name in ['china', 'korea']:
        g = sov[1946][0].intersection(foreign[name])
        if name == 'korea':
            g = g.intersection(box(-180, 38, 180, 90))
        add(name + '-post-surrender-1945', '1945-09-03', '1946-01-01', g,
            'military', '1946 source footprint used as post-campaign reconstruction; not advance front lines')
    add('iran-post-campaign-1941', '1941-09-17', '1942-01-01',
        sov[1942][0].intersection(foreign['iran']), 'military',
        '1942 source northern occupation footprint used only after the 1941 campaign')
    add('germany-occupation-1949', '1949-01-01', '1949-10-07',
        sov[1948][0].intersection(foreign['germany']), 'military',
        '1948 source occupation footprint carried to establishment of GDR')
    # Preserve the documented north-Korean occupation through the founding
    # of DPRK, but do not assign its whole territory to the USSR thereafter.
    add('korea-occupation-1948', '1948-01-01', '1948-09-09',
        sov[1947][0].intersection(foreign['korea']).intersection(box(-180, 38, 180, 90)),
        'military', '1947 footprint carried to creation of DPRK; December troop withdrawal does not define a whole-country area')
    # Independent complete island occupation (Danish civil administration
    # persisted; military control is therefore explicitly distinguished).
    add('bornholm-occupation', '1945-05-09', '1946-04-05',
        foreign['denmark'].intersection(box(14.5, 54.8, 15.3, 55.4)), 'military',
        'CShapes Danish island; Bornholm Museum arrival/departure dates', 'dated island occupation')

    # The postwar Austrian component is an occupation-zone footprint, not
    # Austria as a whole. Vienna's four sectors are too fine for this source;
    # omit the entire city instead of colouring all sectors Soviet.
    vienna = unary_union([shape(f['geometry']) for f in adm
                          if f['properties'].get('iso_3166_2') == 'AT-9'])
    add('austria-soviet-zone', '1946-01-01', '1955-07-27',
        sov[1946][0].intersection(foreign['austria']).difference(vienna), 'military',
        'Cliopatria 1946 Austrian component; Vienna omitted; capped at State Treaty entry into force', 'generalized occupation zone')

    # Only an explicitly subordinate example is included. Neither NATO-like
    # alliance membership nor Soviet aid alone licenses an indirect polygon.
    gdr = country(265, '1950-01-01')
    add('gdr-indirect', '1949-10-07', '1989-11-09', gdr, 'indirect',
        'Soviet-established East German state; endpoint is a conservative end of mapped dependency, not troop departure', 'generalized state envelope')
    add('tuva-indirect', '1924-01-01', '1944-10-11',
        sov[1924][0].intersection(tuva), 'indirect',
        'Soviet-dependent Tuvan republic; first stable post-civil-war source used; modern partition mask',
        'approximate dependent-state envelope; 1921–1923 not reconstructed')
    add('chukotka-antimeridian', '1924-01-01', '1991-12-21',
        country(365, '1924-01-01').intersection(box(-180, 60, -169, 70)), 'direct',
        'CShapes 1924 eastern Chukotka: Cliopatria source is truncated at +180 longitude',
        'post-civil-war state footprint; excludes Wrangel and the unresolved early civil-war interval')
    add('hungary-post-intervention', '1956-11-15', '1957-05-27',
        country(310, '1956-11-15'), 'military',
        'Post-suppression country envelope; UN Special Committee findings on Soviet occupation',
        'post-campaign national envelope, not street fighting or complete absence of resistance')
    add('hungary-kadar-dependency', '1957-05-27', '1989-10-23',
        country(310, '1957-05-27'), 'indirect',
        'Soviet-supported government after the 1957 forces agreement; capped at republic proclamation',
        'generalized state dependency; not exclusive Soviet civil administration')
    czech_control = sov[1969][0].intersection(foreign['czechoslovakia'])
    add('czechoslovakia-post-invasion', '1968-08-27', '1968-11-01',
        czech_control, 'military',
        'Cliopatria 1969 component, used after Moscow Protocol; not backdated to invasion night',
        'post-campaign occupation envelope')
    add('czechoslovakia-normalization-dependency', '1968-11-01', '1989-11-17',
        czech_control, 'indirect',
        'After October 1968 basing agreement; capped at Velvet Revolution start, not troop withdrawal',
        'generalized Soviet-imposed political dependency; 1990–1991 source full-country coverage rejected')

    # The UI centres the first active region. Put the continental core before
    # long-lived detached islands and dependencies, then retain time order.
    records.sort(key=lambda t: (not t['id'].startswith('core-'), tuple(t['period']['start'].values()), t['id']))
    data = dict(schemaVersion=1, polities=[dict(
        id='union-of-soviet-socialist-republics', name='Soviet polity (Russia / USSR)', color='#b84444',
        existence=dict(start=stamp('1917-11-07'), end=stamp('1991-12-26'), status='ended'),
        territories=records)])
    (args.audit / 'source-polygons.json').write_text(json.dumps(data), encoding='utf8')
    provenance.sort(key=lambda t: (t['start'], t['id']))
    (ROOT / 'scripts/soviet-provenance.json').write_text(json.dumps(dict(
        sourceSHA256=PINS, records=provenance), ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    if not args.prepare_only:
        cached_publish(data, ROOT / 'public/data/union-of-soviet-socialist-republics.json', args.audit)
    print(f'Prepared {len(records)} records; published={not args.prepare_only}', flush=True)


if __name__ == '__main__':
    main()
