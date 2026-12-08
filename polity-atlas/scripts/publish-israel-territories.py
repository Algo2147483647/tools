# Usage: python scripts/publish-israel-territories.py <external-source-cache>
from pathlib import Path
import json,hashlib,sys,shutil
from shapely.geometry import shape,mapping
from shapely.ops import unary_union
ROOT=Path(__file__).resolve().parents[1];CACHE=Path(sys.argv[1]).resolve();sys.path.insert(0,str(ROOT/'scripts'))
from territory_format import TerritoryConverter
from territory_junctions import junction_document
records=[]
def add(id,start,end,control,geo,sources):records.append({'id':id,'start':start,'end':end,'controlType':control,'sourceGeometry':geo,'sources':sources})
add('war1948-first-truce','1948-06-11','1948-07-09','military','june1948',['cia1948'])
add('war1948-october-front','1948-10-01','1948-10-15','military','october1948',['westpoint37'])
add('war1948-negev-enclaves','1948-10-01','1948-10-15','military','negev-oct1948',['westpoint37'])
add('armistice-core','1949-07-20',None,'direct','core',['natural-earth','ocha-boundaries','armistice1949'])
add('suez-war-sinai','1956-11-05','1956-12-03','military','sinai1956',['westpoint40','unef1'])
add('suez-war-gaza','1956-11-03','1957-03-08','military','gaza',['ocha-boundaries','unef1'])
add('six-day-war-gaza','1967-06-06','1994-05-18','military','gaza',['ocha-boundaries','gaza-jericho'])
add('six-day-war-west-bank','1967-06-08','1994-05-13','military','west-bank',['ocha-boundaries','gaza-jericho'])
add('east-jerusalem-military','1967-06-07','1967-06-28','military','east-jerusalem',['natural-earth','jerusalem1967'])
add('east-jerusalem-administration','1967-06-28',None,'direct','east-jerusalem',['natural-earth','jerusalem1967'])
add('latrun-and-jerusalem-former-no-mans-land','1967-06-07',None,'direct','latrun',['natural-earth'])
add('sinai-before-october-war','1967-06-09','1973-10-06','military','sinai-full',['natural-earth','westpoint42'])
add('golan-purple-line','1967-06-10','1973-10-06','military','golan1967',['natural-earth','westpoint11b'])
add('sinai-egyptian-bridgeheads','1973-10-13','1973-10-16','military','sinai-oct13',['westpoint12a'])
add('sinai-october-ceasefire','1973-10-24','1974-01-25','military','sinai-oct24',['westpoint13b'])
add('egypt-west-of-canal-bridgehead','1973-10-24','1974-01-25','military','west-canal-oct24',['westpoint13b'])
add('golan-october-ceasefire','1973-10-24','1974-06-06','military','golan1973',['westpoint11b','undof1974'])
add('sinai-first-disengagement','1974-03-05','1975-11-17','military','sinai1974',['sandia-sinai','unef2'])
add('golan-after-disengagement','1974-06-26','1981-12-14','military','golan-post1974',['natural-earth','undof1974','undof2024'])
add('sinai-second-disengagement','1976-02-22','1979-05-25','military','sinai1976',['sinai1975','unef2'])
add('sinai-el-arish-ras-muhammad','1980-01-25','1982-04-25','military','sinai1980',['peace1979','sinai-withdrawal1980'])
add('golan-israeli-civil-administration','1981-12-14',None,'direct','golan-post1974',['natural-earth','golan-law','undof2024'])
add('lebanon-september1982-maximum','1982-09-18','1982-09-29','military','lebanon-sep1982',['lebanon-jhu'])
add('lebanon-after-beirut-withdrawal','1982-09-29','1983-09-03','military','lebanon-sep29-1982',['lebanon-jhu'])
add('lebanon-awali-line','1983-09-04','1985-02-16','military','lebanon-awali1983',['lebanon-jhu'])
add('lebanon-security-zone','1985-06-10','2000-05-24','military','lebanon-zone1999',['lebanon-jhu','sandia-lebanon'])
# Jezzine was held through the SLA with Israeli advisers, and evacuated separately in 1999.
a=shape(json.loads((CACHE/'prepared/lebanon-zone1985.geojson').read_text()));b=shape(json.loads((CACHE/'prepared/lebanon-zone1999.geojson').read_text()));(CACHE/'prepared/jezzine.geojson').write_text(json.dumps(mapping(a.difference(b))))
add('lebanon-jezzine-sla','1985-06-10','1999-06-03','indirect','jezzine',['lebanon-jhu'])
add('west-bank-area-c','2000-03-21',None,'military','area-c',['geomolg-abc','redeployment2000'])
add('west-bank-area-b-shared-jurisdiction','2000-03-21',None,'contested','area-b',['geomolg-abc','redeployment2000'])
add('hebron-h2','2000-03-21',None,'military','hebron-h2',['geomolg-abc','redeployment2000'])
add('gaza-october2025-military-presence','2025-10-10',None,'military','gaza-yellow-line2025',['ocha-gaza2025','ocha-gaza2026'])
(CACHE/'stages.json').write_text(json.dumps(records,indent=2),encoding='utf8')
# The previous target is read ONLY to identify obsolete filenames for later cleanup. No old shape is opened.
target=ROOT/'public/data/israel.json';old=json.loads(target.read_text(encoding='utf8'));shutil.copy2(target,CACHE/'previous-israel-metadata-backup.json');oldrefs={t['geometry'] for p in old['polities'] for t in p['territories']}
converter=TerritoryConverter(ROOT/'public/basemap');print('Coast ready',flush=True)
converted={};audit={};folder=ROOT/'public/geometries'
for key in dict.fromkeys(r['sourceGeometry'] for r in records):
 rawtext=(CACHE/'prepared'/(key+'.geojson')).read_text();rawhash=hashlib.sha256(rawtext.encode()).hexdigest(); stamp=CACHE/(key+'.input-sha256'); cached=stamp.read_text().split() if stamp.exists() else []; prior=[folder/cached[1]] if len(cached)==2 and Path(cached[1]).name==cached[1] and (folder/cached[1]).exists() else []; 
 if prior and stamp.exists() and cached[0]==rawhash and json.loads(prior[0].read_text())['basemap']['version']==converter.index['version']:
  converted[key]='../geometries/'+prior[0].name;continue
 raw=shape(json.loads(rawtext))
 if key in ['area-c','area-b','hebron-h2']:
  doc,stats=converter.encode(raw);doc=converter.validate_document(doc)
 else:
  doc,stats,resolved=converter.convert(raw,.012)
 doc=junction_document(doc,{k:v['length']-1 for k,v in converter.index['lines'].items()})
 encoded=json.dumps(doc,separators=(',',':'));digest=hashlib.sha256(encoded.encode()).hexdigest()[:12];name=f'israel-rebuilt-{key}-{digest}.json';(folder/name).write_text(encoded+'\n',encoding='utf8');converted[key]='../geometries/'+name;audit[key]=stats
 stamp.write_text(rawhash+' '+name);print(key,name,flush=True)
def dt(s):return dict(zip(['year','month','day'],map(int,s.split('-'))))
territories=[{'id':r['id'],'period':{'start':dt(r['start']),'end':dt(r['end']) if r['end'] else None},'controlType':r['controlType'],'geometry':converted[r['sourceGeometry']]} for r in records]
new={'schemaVersion':1,'polities':[{'id':'israel','name':'State of Israel','color':'#5383b8','existence':{'start':dt('1948-05-14'),'end':None,'status':'ongoing'},'territories':territories}]}
target.write_text(json.dumps(new,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
(CACHE/'conversion-audit.json').write_text(json.dumps(audit,indent=2),encoding='utf8')
# Check every manifest reference before deleting superseded files; resolved paths must remain in this geometry folder.
manifest=json.loads((ROOT/'public/data/index.json').read_text());used=set()
for f in manifest['files']:
 for p in json.loads((ROOT/'public/data'/f).read_text(encoding='utf8'))['polities']:
  for t in p['territories']:used.add((ROOT/'public/data'/t['geometry']).resolve())
for ref in oldrefs:
 f=(target.parent/ref).resolve()
 if f.parent!=folder.resolve():raise ValueError('Unexpected old geometry location')
 if f not in used and f.exists():f.unlink()
print('Published',len(records),'records',len(converted),'geometries',flush=True)
