"""Publish prepared, independently reconstructed British territories.
Usage: python scripts/publish-britain-territories.py EXTERNAL_CACHE
"""
from pathlib import Path
import json, hashlib, sys
from shapely.geometry import shape
ROOT=Path(__file__).resolve().parents[1]; CACHE=Path(sys.argv[1]).resolve()
sys.path.insert(0,str(ROOT/'scripts'))
from territory_format import TerritoryConverter
from territory_junctions import junction_document
def read(p):return json.loads(p.read_text(encoding='utf8'))
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def dt(s):return dict(zip(['year','month','day'],map(int,s.split('-'))))
records=[]
def add(polity,id,start,end,control,geo):
 records.append(dict(polity=polity,id=id,start=start,end=end,controlType=control,sourceGeometry=geo))
ENG='kingdom-of-england';GB='kingdom-of-great-britain';UK='united-kingdom'
add(ENG,'england-wales-after-glorious-revolution','1688-11-15','1707-05-12','direct','england-wales')
add(ENG,'ireland-after-limerick','1691-10-13','1707-05-12','indirect','ireland')
add(GB,'england-wales','1707-05-12','1801-01-01','direct','england-wales')
for id,start,end in [('before-1715','1707-05-12','1715-09-17'),('between-risings','1716-03-01','1745-08-30'),('after-culloden','1746-05-01','1801-01-01')]:
 add(GB,'scotland-'+id,start,end,'direct','scotland')
add(GB,'ireland-before-1798-rebellion','1707-05-12','1798-05-23','indirect','ireland')
add(GB,'ireland-after-1798-rebellion','1798-10-01','1801-01-01','indirect','ireland')
add(UK,'great-britain','1801-01-01',None,'direct','great-britain')
add(UK,'ireland-before-easter-rising','1801-01-01','1916-04-24','direct','ireland')
add(UK,'ireland-after-easter-rising','1916-05-01','1919-01-21','direct','ireland')
add(UK,'northern-ireland','1921-05-03',None,'direct','northern-ireland')
add(UK,'cork-harbour-retained-fortifications','1919-01-21','1938-07-11','military','cork-treaty-forts')
add(UK,'berehaven-retained-lonehort-fort','1919-01-21','1938-09-29','military','berehaven-lonehort-fort')
add(UK,'lough-swilly-retained-fortifications','1919-01-21','1938-10-03','military','swilly-fortifications')
add(UK,'cologne-zone-1923-snapshot','1923-12-31','1926-01-31','military','cologne1923')
add(UK,'faroe-islands-occupation','1940-04-13','1945-05-13','military','faroes')
add(UK,'iceland-before-us-command','1940-05-10','1942-04-22','military','iceland')
add(UK,'iran-southwestern-occupation-zone','1941-09-08','1946-03-02','military','iran-southwest1941')
add(UK,'carinthia-after-yugoslav-withdrawal','1945-05-22','1955-07-27','military','carinthia')
add(UK,'east-tyrol','1945-05-22','1955-07-27','military','east-tyrol')
add(UK,'styria-initial-british-sector','1945-05-09','1945-07-02','military','styria-may1945')
add(UK,'styria-after-soviet-handover','1945-07-24','1955-07-27','military','styria-excluding-ausseerland')
add(UK,'ausseerland-after-us-handover','1948-09-14','1955-07-27','military','ausseerland')
add(UK,'vienna-british-sector','1945-09-01','1955-07-27','military','vienna-british')
add(UK,'vienna-joint-four-power-centre','1945-09-01','1955-07-27','military','vienna-joint-centre')
add(UK,'germany-british-zone-after-bremen-settlement','1947-04-01','1949-04-23','military','germany-post1947')
add(UK,'germany-after-dutch-border-transfers','1949-04-23','1949-09-21','military','germany-after-dutch-transfers')
add(UK,'germany-reserved-occupation-powers','1949-09-21','1955-05-05','indirect','germany-after-dutch-transfers')
add(UK,'trieste-zone-a-anglo-american-administration','1947-09-15','1954-10-26','military','trieste-zone-a')
add(UK,'berlin-british-sector-historical-outline','1945-09-01','1989-04-01','military','berlin-british1945')
add(UK,'berlin-british-sector-1989-snapshot','1989-04-01','1990-10-03','military','berlin-british-1989')
add(UK,'iraq-british-led-multinational-south-east','2003-07-12','2004-06-28','military','iraq-mnd-se')

converter=TerritoryConverter(ROOT/'public/basemap');print('Coast ready',flush=True)
converted={};audit={};folder=ROOT/'public/geometries'
inland={'carinthia','east-tyrol','styria-may1945','styria-excluding-ausseerland','ausseerland','vienna-british','vienna-joint-centre','cologne1923','berlin-british-1989','berlin-british1945','cork-treaty-forts','berehaven-lonehort-fort','swilly-fortifications'}
for key in dict.fromkeys(r['sourceGeometry'] for r in records):
 rawtext=(CACHE/'prepared'/(key+'.geojson')).read_text(encoding='utf8')
 rawhash=hashlib.sha256(rawtext.encode()).hexdigest();stamp=CACHE/(key+'.input-sha256')
 cached=stamp.read_text().split() if stamp.exists() else []
 old=folder/cached[1] if len(cached)==2 and Path(cached[1]).name==cached[1] else None
 if old and old.exists() and cached[0]==rawhash and read(old)['basemap']['version']==converter.index['version']:
  converted[key]='../geometries/'+old.name;continue
 raw=shape(json.loads(rawtext))
 if key in inland:doc,stats=converter.encode(raw);doc=converter.validate_document(doc)
 else:doc,stats,resolved=converter.convert(raw,.012)
 doc=junction_document(doc,{k:v['length']-1 for k,v in converter.index['lines'].items()})
 encoded=json.dumps(doc,separators=(',',':'));digest=hashlib.sha256(encoded.encode()).hexdigest()[:12]
 name=f'britain-rebuilt-{key}-{digest}.json';(folder/name).write_text(encoded+'\n',encoding='utf8')
 converted[key]='../geometries/'+name;audit[key]=stats;stamp.write_text(rawhash+' '+name)
 print(key,name,flush=True)

# Move existing identities without changing any other polity or opening its geometry.
identities={}
for filename in ['wartime-polities.json','united-states-event-participants.json','britain-event-participants.json']:
 path=ROOT/'public/data'/filename;data=read(path)
 for p in data['polities']:
  if p['id'] in [ENG,GB,UK]:identities[p['id']]=p
 retained=[p for p in data['polities'] if p['id'] not in [ENG,GB,UK]]
 if len(retained)!=len(data['polities']):data['polities']=retained;write(path,data)
target=ROOT/'public/data/britain.json'
if target.exists():identities.update({p['id']:p for p in read(target)['polities']})
assert set(identities)=={ENG,GB,UK}
identities[ENG]['existence']['end']=dt('1707-05-12')
identities[GB]['existence']['start']=dt('1707-05-12')
for pid,p in identities.items():
 p['color']='#b35c67'
 p['territories']=[{'id':r['id'],'period':{'start':dt(r['start']),'end':dt(r['end']) if r['end'] else None},'controlType':r['controlType'],'geometry':converted[r['sourceGeometry']]} for r in records if r['polity']==pid]
write(target,{'schemaVersion':1,'polities':[identities[p] for p in [ENG,GB,UK]]})
manifest=read(ROOT/'public/data/index.json')
if 'britain.json' not in manifest['files']:manifest['files'].append('britain.json')
write(ROOT/'public/data/index.json',manifest)
write(CACHE/'stages.json',records);write(CACHE/'conversion-audit.json',audit)
# Prune only this reconstruction's unreferenced output files after publication.
used={(ROOT/'public/data'/t['geometry']).resolve() for f in manifest['files'] for p in read(ROOT/'public/data'/f)['polities'] for t in p['territories']}
for file in folder.glob('britain-rebuilt-*.json'):
 if file.resolve().parent!=folder.resolve():raise ValueError('Unexpected output location')
 if file.resolve() not in used:file.unlink()
print('Published',len(records),'records;',len(converted),'geometries',flush=True)
