"""Publish imported source geometries through the single territory format."""
import hashlib,json,re,secrets,string
from pathlib import Path
from shapely.geometry import shape
from territory_format import TerritoryConverter
from territory_junctions import junction_document
ROOT=Path(__file__).resolve().parents[1]
_converter=None

def write_dataset(data,target,junction_tolerance=.12):
    global _converter
    target=Path(target);folder=ROOT/'public/geometries';folder.mkdir(exist_ok=True)
    old=json.loads(target.read_text(encoding='utf8')) if target.exists() else {'polities':[]}
    existing={(p['id'],t['id']):t['geometry'] for p in old['polities'] for t in p['territories'] if isinstance(t['geometry'],str)}
    by_content={}
    for f in folder.glob('*.json'):
        raw=json.loads(f.read_text(encoding='utf8'));by_content[hashlib.sha256(json.dumps(raw,sort_keys=True,separators=(',',':')).encode()).hexdigest()]=f.name
    for polity in data['polities']:
        for territory in polity['territories']:
            geometry=territory['geometry']
            if isinstance(geometry,str):continue
            if geometry.get('type')=='TerritoryGeometry':
                if _converter is None:_converter=TerritoryConverter(ROOT/'public/basemap')
                document=geometry if geometry.get('schemaVersion')==2 else _converter.validate_document(geometry)
            else:
                if _converter is None:_converter=TerritoryConverter(ROOT/'public/basemap')
                g=shape(geometry);document,_,_=_converter.convert(g,junction_tolerance)
            if document['schemaVersion']==1:
                document=junction_document(document,{k:v['length']-1 for k,v in _converter.index['lines'].items()})
            encoded=json.dumps(document,sort_keys=True,separators=(',',':'));digest=hashlib.sha256(encoded.encode()).hexdigest()
            name=by_content.get(digest)
            if not name:
                stem=re.sub('[^a-z0-9]+','-',(polity['name']+'-'+territory['id']).lower()).strip('-')[:150]
                while True:
                    name=stem+'-'+''.join(secrets.choice(string.ascii_lowercase+string.digits) for _ in range(6))+'.json'
                    if not (folder/name).exists():break
                (folder/name).write_text(encoded+'\n',encoding='utf8');by_content[digest]=name
            territory['geometry']='../geometries/'+name
    target.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    # Remove only superseded files formerly referenced by this dataset.
    manifest=json.loads((ROOT/'public/data/index.json').read_text(encoding='utf8'));used=set()
    for file in manifest['files']:
        f=ROOT/'public/data'/file
        for p in json.loads(f.read_text(encoding='utf8'))['polities']:
            used.update((f.parent/t['geometry']).resolve() for t in p['territories'])
    for previous in existing.values():
        f=(target.parent/previous).resolve()
        if f.parent==folder.resolve() and f not in used and f.exists():f.unlink()
