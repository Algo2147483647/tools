"""Publish the reviewed external US rebuild; leave every other polity intact."""
import argparse, hashlib, json, shutil
from datetime import datetime
from pathlib import Path
from shapely.geometry import shape
from geometry_io import read_geometry

ROOT=Path(__file__).resolve().parents[1]

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--stage',type=Path,required=True)
    parser.add_argument('--accept-documented-gaps',action='store_true')
    args=parser.parse_args();stage=args.stage.resolve()
    if stage.is_relative_to(ROOT):raise ValueError('Stage must be outside project')
    source=stage/'public/data/united-states.json'
    report=json.loads((stage/'audit/validation.json').read_text(encoding='utf8'))
    if report['failed'] or hashlib.sha256(source.read_bytes()).hexdigest()!=report['datasetSHA256']:raise ValueError('Staged validation mismatch')
    if not report.get('historicalCompleteness') and not args.accept_documented_gaps:raise ValueError('Explicit acceptance of documented gaps required')
    data=json.loads(source.read_text(encoding='utf8'))
    if [p['id'] for p in data['polities']]!=['united-states']:raise ValueError('Unexpected polity identity')
    manifest=ROOT/'public/data/index.json'
    if 'united-states.json' not in json.loads(manifest.read_text(encoding='utf8'))['files']:raise ValueError('US is not registered')
    protected={f:f.read_bytes() for f in (ROOT/'public/data').glob('*.json') if f.name!='united-states.json'}
    live_index=json.loads((ROOT/'public/basemap/coast-index.json').read_text(encoding='utf8'))
    geos={}
    for t in data['polities'][0]['territories']:
        f=(source.parent/t['geometry']).resolve()
        if f.parent!=(stage/'public/geometries').resolve():raise ValueError('Geometry escapes staging')
        if f.name in geos:continue
        doc=json.loads(f.read_text(encoding='utf8'))
        if doc['schemaVersion']!=2 or doc['basemap']['version']!=live_index['version']:raise ValueError('Basemap mismatch')
        if not shape(read_geometry(t['geometry'],source)).is_valid:raise ValueError('Invalid geometry')
        dest=ROOT/'public/geometries'/f.name
        if dest.exists() and dest.read_bytes()!=f.read_bytes():raise ValueError('Filename collision')
        geos[f.name]=f
    target=ROOT/'public/data/united-states.json'
    old=json.loads(target.read_text(encoding='utf8'))
    oldrefs={(target.parent/t['geometry']).resolve() for p in old['polities'] for t in p['territories']}
    folder=(ROOT/'public/geometries').resolve()
    if any(f.parent!=folder for f in oldrefs):raise ValueError('Old reference escapes geometry directory')
    backup=stage/'backup'/('published-'+datetime.now().strftime('%Y%m%d-%H%M%S'))
    (backup/'geometries').mkdir(parents=True)
    shutil.copy2(target,backup/target.name)
    for f in oldrefs:shutil.copy2(f,backup/'geometries'/f.name)
    for name,f in geos.items():shutil.copy2(f,folder/name)
    shutil.copyfile(source,target)
    used=set()
    for f in (ROOT/'public/data').glob('*.json'):
        for p in json.loads(f.read_text(encoding='utf8')).get('polities',[]):
            used.update((f.parent/t['geometry']).resolve() for t in p['territories'] if isinstance(t.get('geometry'),str))
    removed=[]
    for f in oldrefs-used:
        if f.exists():f.unlink();removed.append(f.name)
    if any(f.read_bytes()!=raw for f,raw in protected.items()):raise ValueError('An unrelated dataset changed during publication; investigate concurrent work')
    result=dict(records=len(data['polities'][0]['territories']),geometries=len(geos),removedOldGeometries=len(removed),backup=str(backup),otherDatasetsUnchanged=True,manifestUnchanged=True,historicalCompleteness=False,documentedGapsAccepted=True)
    (stage/'audit/publication.json').write_text(json.dumps(result,indent=2),encoding='utf8')
    print(json.dumps(result))

if __name__=='__main__':main()
