"""Build a staged US control dataset; never writes the live project data.

Annual source observations remain annual. See the coverage ledger for gaps.
"""
import argparse, hashlib, json, shutil, sys, zipfile
from pathlib import Path
from datetime import date
from shapely import make_valid, normalize
from shapely.geometry import shape, mapping, box, MultiPolygon
from shapely.ops import unary_union

PINS = {
 'cliopatria.zip':'20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003',
 'ne-countries.geojson':'239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255',
 'ne-admin1.geojson':'22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5',
 'ne-map-units.geojson':'57da82be755f4afccd8f3b14251bb2752f5df1395f47d2d86f817470c4a48862',
}
def parts(g):
 return [g] if g.geom_type=='Polygon' else [p for x in getattr(g,'geoms',[]) for p in parts(x)]
def clean(g):
 return MultiPolygon([p for p in parts(make_valid(g)) if p.area>1e-8])
def stamp(s):
 if isinstance(s,int):return {'year':s}
 if s is None:return None
 d=date.fromisoformat(s);return dict(year=d.year,month=d.month,day=d.day)
def key(g):return hashlib.sha256(normalize(g).wkb).hexdigest()

_worker_converter=None
def convert_work(job):
 global _worker_converter
 project,stage,id,geometry=job
 sys.path.insert(0,str(Path(project)/'scripts'))
 from territory_format import TerritoryConverter
 from territory_junctions import junction_document
 from geometry_io import resolve_coast_geometry
 stage=Path(stage)
 if _worker_converter is None:_worker_converter=TerritoryConverter(stage/'public/basemap')
 converter=_worker_converter
 tolerance=.02 if id.startswith('korea-un-command-') else .12
 doc,_,_=converter.convert(shape(geometry),tolerance)
 sizes={k:v['length']-1 for k,v in converter.index['lines'].items()}
 doc=junction_document(doc,sizes)
 resolved=shape(resolve_coast_geometry(doc,stage/'public/geometries/pending.json'))
 original=make_valid(resolved)
 for attempt in range(5):
  if resolved.is_valid:break
  doc,_=converter.encode(make_valid(resolved));doc=converter.validate_document(doc)
  doc=junction_document(doc,sizes)
  resolved=shape(resolve_coast_geometry(doc,stage/'public/geometries/pending.json'))
 if not resolved.is_valid or original.symmetric_difference(resolved).area>1e-7:raise ValueError('v2 topology: '+id)
 return doc

def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('--project',type=Path,required=True)
 ap.add_argument('--cache',type=Path,required=True)
 ap.add_argument('--stage',type=Path,required=True)
 args=ap.parse_args();project=args.project.resolve();stage=args.stage.resolve()
 if stage.is_relative_to(project):raise ValueError('Stage must be outside the project')
 sys.path.insert(0,str(project/'scripts'))
 import territory_export as export
 from territory_format import TerritoryConverter
 from territory_junctions import junction_document
 from geometry_io import resolve_coast_geometry
 for name,digest in PINS.items():
  if hashlib.sha256((args.cache/name).read_bytes()).hexdigest()!=digest:raise ValueError('Source changed: '+name)
 with zipfile.ZipFile(args.cache/'cliopatria.zip') as z:
  fs=json.loads(z.read(next(n for n in z.namelist() if n.endswith('.geojson'))))['features']
 us=sorted([f for f in fs if f['properties']['Name']=='United States of America' and f['properties']['Type']=='POLITY'],key=lambda f:f['properties']['FromYear'])
 csa=[f for f in fs if f['properties']['Name']=='Confederate States of America' and f['properties']['Type']=='POLITY']
 california=clean(shape(next(f['geometry'] for f in fs if f['properties']['Name']=='California Republic')))
 ne=json.loads((args.cache/'ne-countries.geojson').read_text(encoding='utf8'))['features']
 admin=json.loads((args.cache/'ne-admin1.geojson').read_text(encoding='utf8'))['features']
 units=json.loads((args.cache/'ne-map-units.geojson').read_text(encoding='utf8'))['features']
 guantanamo=clean(shape(next(f['geometry'] for f in units if f['properties']['ADM0_A3']=='USG')))
 def country(name):return clean(unary_union([shape(f['geometry']) for f in ne if f['properties']['ADMIN']==name]))
 def state(code):return clean(unary_union([shape(f['geometry']) for f in admin if f['properties'].get('iso_3166_2')==code]))
 source={f['properties']['FromYear']:clean(shape(f['geometry'])) for f in us}
 def at(year):return next(source[f['properties']['FromYear']] for f in us if f['properties']['FromYear']<=year<=f['properties']['ToYear'])
 records=[];provenance=[]
 def add(id,start,end,control,g,basis,precision='dated administration; generalized boundary'):
  g=clean(g)
  if g.is_empty:return
  records.append(dict(id=id,period=dict(start=stamp(start),end=stamp(end)),controlType=control,geometry=mapping(g)))
  provenance.append(dict(id=id,basis=basis,precision=precision,sourceGeometrySHA256=key(g)))
 # Source frontiers, not the entire legal area of purchases or cessions.
 # Geographic envelope only separates the continental US from overseas rows.
 mainland=country('United States of America').intersection(box(-130,24,-60,52))
 # The narrow tolerance is for mismatched source coastlines, never a battle buffer.
 envelope=mainland.buffer(.025)
 for f in us:
  p=f['properties'];lo,hi=p['FromYear'],p['ToYear'];g=source[lo].intersection(envelope)
  if 1861<=lo<=1865:
   masks=[shape(x['geometry']) for x in csa if x['properties']['FromYear']<=lo<=x['properties']['ToYear']]
   if masks:g=g.difference(make_valid(unary_union([make_valid(x) for x in masks])))
  if lo==1848:
   add('continental-1848-before-cession',1848,'1848-05-30','direct',g.difference(california),
       'Cliopatria 1848 source excluding separately represented northern California military occupation.','annual source, split at treaty ratification exchange')
   add('continental-1848-after-cession','1848-05-30',1849,'direct',g,
       'Cliopatria 1848 source following ratification exchange. Native-controlled interior is not filled using the treaty claim.','annual source geometry with dated legal/control classification')
   continue
  add(f'continental-{lo}-{hi}','1776-07-04' if lo==1776 else lo,
      '1865-06-19' if lo==1865 else (None if hi==2024 else hi+1), 'direct',g,
      f'Cliopatria US {lo}–{hi}; continental partition; Confederate source mask excluded during 1861–1865.',
      'annual generalized observation; January 1 is a bucket boundary, not a dated conquest')
 # Restore only previously held southern land; do not backdate 1866 western gains.
 south=unary_union([state('US-'+x) for x in ['SC','MS','FL','AL','GA','LA','TX','VA','WV','AR','TN','NC']])
 restored=at(1865).intersection(envelope).union(at(1860).intersection(south))
 add('continental-postwar-restoration','1865-06-19',1866,'direct',restored,
     '1865 source plus prewar US land in former seceded states; conservative postwar snapshot after federal arrival in Galveston.',
     'postwar snapshot; April–June 1865 recovery is not reconstructed')
 add('northern-california-military','1846-07-09','1848-05-30','military',california,
     'Cliopatria northern California footprint reassigned after the Bear Flag government ended July 9, 1846; NOT the entire modern California state.',
     'generalized northern settled coastal footprint; southern California campaigns remain gaps')
 add('california-cession-remainder','1848-05-30',1849,'direct',california.difference(at(1848).intersection(envelope)),
     'Remainder of preceding military footprint after cession, excluding overlap with continental record.')
 add('texas-accession','1845-12-29',1846,'direct',at(1846).intersection(state('US-TX')).difference(at(1845)),
     'Cliopatria next observation within Texas only; accession date corrected from the 1846 annual boundary. Claimed New Mexico excluded.')
 # Alaska is split so it cannot appear before the actual transfer.
 alaska_window=unary_union([box(-180,50,-129,75),box(170,50,180,75)])
 for f in us:
  p=f['properties'];lo,hi=p['FromYear'],p['ToYear']
  if hi<1868:continue
  add(f'alaska-{lo}-{hi}','1867-10-18' if lo==1868 else lo,None if hi==2024 else hi+1,
      'unknown' if lo<1890 else 'direct',source[lo].intersection(alaska_window),
      f'Cliopatria US {lo}–{hi}; first outline back-projected to transfer; early interior control unresolved.',
      'annual generalized outline; early Russian/US administrative transfer is not proof of interior control')
 add('hawaii','1898-08-12',None,'direct',state('US-HI'),'Natural Earth Hawaii; actual flag-transfer date, not July annexation resolution.')
 add('puerto-rico-military','1898-10-18','1900-05-01','military',country('Puerto Rico'),'Natural Earth land; complete military handover to civil Foraker administration.')
 add('puerto-rico-civil','1900-05-01',None,'direct',country('Puerto Rico'),'Natural Earth land; US civil territorial administration.')
 add('virgin-islands','1917-03-31',None,'direct',country('United States Virgin Islands'),'Natural Earth land; Danish West Indies transfer.')
 samoa=country('American Samoa')
 add('tutuila-au-nuu','1900-04-17',None,'direct',samoa.intersection(box(-171,-15,-170,-13)),'Natural Earth islands; Tutuila deed of cession.')
 add('manua','1904-07-16',None,'direct',samoa.intersection(box(-170,-15,-168,-13)),'Natural Earth islands; Manua deed of cession.')
 add('swains','1925-03-04',None,'direct',samoa.intersection(box(-172,-12,-170,-10)),'Natural Earth island; Swains annexation.')
 guam=country('Guam')
 add('guam-before-pacific-war','1898-06-21','1941-12-10','direct',guam,'Natural Earth Guam; US capture to Japanese capture.')
 add('guam-recaptured','1944-08-10',None,'direct',guam,'Natural Earth Guam; declared secured. July 21–August 9 landing front remains unmapped.')
 # Philippines: do not substitute the 1898 treaty claim for effective conquest.
 ph=country('Philippines').buffer(.025)
 add('philippines-manila','1898-08-13',1900,'military',at(1898).intersection(ph),'Cliopatria 1898 Manila footprint; capture of Manila. 1899 expansion unresolved.','annual source footprint, not a daily front')
 add('philippines-war-envelope',1900,'1902-07-04','unknown',at(1900).intersection(ph),'Cliopatria 1900 envelope mixes conquest and claim; control unresolved during Philippine-American War.','unresolved control, not asserted pacification')
 add('philippines-insular','1902-07-04','1935-11-15','direct',at(1936).intersection(ph),'Cliopatria territorial envelope; civil insular government. Moro/local resistance not spatially resolved.')
 add('philippines-commonwealth','1935-11-15','1941-12-08','indirect',at(1936).intersection(ph),'Cliopatria envelope; autonomous Commonwealth under US sovereignty, ends at start of invasion.')
 add('philippines-postwar','1945-09-02','1946-07-04','indirect',at(1946).intersection(ph),'Cliopatria 1946 footprint; restored Commonwealth after Japanese surrender to independence. Invasion/reconquest fronts remain gaps.')
 # Whole-country occupation administrations are not ownership/annexation.
 for id,start,end,control,name,year,basis in [
  ('cuba-first','1899-01-01','1902-05-20','military','Cuba',1900,'NARA RG140; US military government, following Spanish evacuation'),
  ('cuba-second','1906-09-29','1909-01-28','military','Cuba',1908,'NARA RG199: provisional US government establishment and abolition'),
  ('haiti-occupation','1915-09-16','1934-08-01','indirect','Haiti',1916,'1915 treaty and US-supervised government; formal authority transfer August 1, 1934; July landings/last withdrawal not whole-country control'),
  ('dominican-military','1916-11-29','1922-10-21','military','Dominican Republic',1916,'US military government proclamation to provisional Dominican government'),
  ('dominican-transition','1922-10-21','1924-07-12','indirect','Dominican Republic',1916,'US-supervised provisional government to constitutional inauguration; later garrison withdrawal not whole-country rule'),
 ]:
  g=at(year).intersection(country(name))
  add(id,start,end,control,g,basis)
 add('guantanamo-lease-before-second-occupation','1903-12-10','1906-09-29','military',guantanamo,
     'Natural Earth USG lease boundary; naval reservation transfer December 10, 1903. The base is included in the same-control whole-island occupation record during 1906–1909, avoiding duplicate surfaces.')
 add('guantanamo-lease-after-second-occupation','1909-01-28',None,'military',guantanamo,
     'Natural Earth USG lease boundary; base retained after withdrawal of the island-wide military government. Cuban sovereignty is not represented as annexation.')
 add('panama-canal-zone','1904-05-04','1979-10-01','unknown',at(1905).intersection(box(-81,7,-77,10)),
     'Cliopatria 1905 Canal Zone outline, geographically displaced at atlas scale; possession to abolition. Do not interpret as accurate local boundary.',
     'coarse, inaccurate source outline; detailed historical boundary requires replacement')
 # Occupation zones: retain the American zone, NOT the enlarged Anglo-American Bizone.
 germany=country('Germany')
 add('germany-american-zone','1945-07-04','1955-05-05','military',at(1946).intersection(germany),
     'Cliopatria 1946 US-zone outline; occupation-zone redeployment to sovereignty restoration. Excludes 1947 Bizone enlargement.',
     'generalized occupation zone; Berlin sectors and 1944–July 1945 advances unresolved')
 add('austria-american-zone','1945-08-08','1955-07-27','military',at(1945).intersection(country('Austria')),
     'Cliopatria 1945 US zone; Allied Council occupation zones to State Treaty entry into force. July–October 1955 withdrawal footprints and Vienna sectors unresolved.')
 # This NE admin1 release misassigns Amami to JP-47. Select complete island
 # groups from the country land layer across water, not that erroneous label.
 japan=country('Japan')
 def islands(window):return MultiPolygon([p for p in parts(japan) if window.covers(p.representative_point())])
 amami=islands(box(128,27,131,29.2))
 okinawa=islands(box(122,23,133,27.2)).difference(amami)
 bonin=islands(unary_union([box(140,23,143,29),box(153,24,155,25),box(135,20,137,21)]))
 add('japan-scap','1945-09-02','1952-04-28','military',japan.difference(unary_union([okinawa,amami,bonin])),
     'Natural Earth Japanese land; US-led SCAP occupation administration, including Allied subordinate sectors; not exclusively US troops.')
 add('okinawa','1945-06-22','1972-05-15','military',okinawa,'Natural Earth Okinawa; campaign end to reversion. Earlier invasion fronts unresolved.')
 add('amami','1945-09-02','1953-12-25','military',amami,'Natural Earth Amami islands; surrender to reversion.')
 add('bonin','1945-09-02','1968-06-26','military',bonin,'Natural Earth Bonin/Volcano islands; surrender to reversion. Iwo Jima early capture not represented.')
 korea=unary_union([country('South Korea'),country('North Korea')]).intersection(box(124,32,132,38))
 add('korea-usamgik','1945-09-08','1948-08-15','military',korea,'Natural Earth Korean land south of 38th parallel; USAMGIK, not the later DMZ or the entirety of allied South Korea.')
 # Pacific trusteeship: actual islands, never EEZs or the ocean polygon.
 for id,name,end in [('northern-marianas','Northern Mariana Islands','1986-11-04'),('micronesia','Federated States of Micronesia','1986-11-03'),('marshall','Marshall Islands','1986-10-21'),('palau','Palau','1994-10-01')]:
  add(id+'-trust','1947-07-18',end,'direct',country(name),'Natural Earth islands; US-administered UN Trust Territory to respective compact/commonwealth effective date; no independent state carried forward.')
 add('northern-marianas-commonwealth','1986-11-04',None,'direct',country('Northern Mariana Islands'),'Natural Earth islands; Commonwealth political union with the US.')
 add('rhineland-american-zone',1919,'1923-01-24','military',at(1919).intersection(germany),
     'Cliopatria 1919 Coblenz occupation sector; occupation completed late December 1918; final US withdrawal January 24, 1923.',
     'generalized 1919 sector; reductions within 1919–1922 unresolved')
 veracruz=at(1914).difference(at(1913)).intersection(country('Mexico')).intersection(box(-98,18,-95,21))
 add('veracruz','1914-04-24','1914-11-23','military',veracruz,
     'Cliopatria 1914 minus 1913 within Veracruz region; resistance suppressed by April 24; evacuation November 23.',
     'generalized occupation perimeter; April 21–23 landing stages unresolved')
 umi=country('United States Minor Outlying Islands')
 add('midway','1867-08-28',None,'direct',umi.intersection(box(-178,27,-176,29)),'Natural Earth Midway islands; US taking possession, not ocean jurisdiction.')
 wake=umi.intersection(box(166,18,167,20))
 add('wake-prewar','1899-01-17','1941-12-23','direct',wake,'Natural Earth Wake; possession to Japanese capture.')
 add('wake-recovered','1945-09-04',None,'direct',wake,'Natural Earth Wake; Japanese surrender accepted September 4, 1945.')
 marianas=country('Northern Mariana Islands')
 add('saipan-secured','1944-07-09','1945-10-01','military',marianas.intersection(box(145.65,15.08,146,15.4)),
     'Natural Earth Saipan island only; US declared secured. Initial assault fronts and residual pockets unresolved.')
 add('tinian-secured','1944-08-01','1945-10-01','military',marianas.intersection(box(145.5,14.9,145.7,15.08)),
     'Natural Earth Tinian island only; declared secured. Initial assault fronts unresolved.')
 for id,name in [('marianas','Northern Mariana Islands'),('micronesia','Federated States of Micronesia'),('marshall','Marshall Islands'),('palau','Palau')]:
  add(id+'-postwar-naval','1945-10-01','1947-07-18','military',country(name),
      'Natural Earth islands; conservative post-surrender snapshot of US naval military administration before trusteeship.',
      'October 1945 snapshot, not date of individual island capture')
 # No nationwide Iraq polygon: CPA administrative competence is not a tactical control map.
 # Vietnam/Greenland/Iceland likewise require local control geometry, not country proxies.
 supplement=stage/'audit/independent-fronts.json'
 if supplement.exists():
  independent=json.loads(supplement.read_text(encoding='utf8'))
  for f in independent['features']:
   p=f['properties']
   add(p['id'],p['start'],p['end'],p['controlType'],shape(f['geometry']),p['basis'],p['precision'])
   provenance[-1]['independentSource']=independent['metadata']['mapURL']
   provenance[-1]['independentSourceSHA256']=independent['metadata']['sourceSHA256']
   provenance[-1]['controlAuthoritySource']=independent['metadata']['authorityURL']
 data={'schemaVersion':1,'polities':[dict(id='united-states',name='United States of America',color='#416c9c',existence=dict(start=stamp('1776-07-04'),end=None,status='ongoing'),territories=records)]}
 for folder in ['public/data','public/geometries','public/basemap','audit']:(stage/folder).mkdir(parents=True,exist_ok=True)
 for path in (project/'public/basemap').iterdir():
  if path.is_file():shutil.copy2(path,stage/'public/basemap'/path.name)
 (stage/'public/data/index.json').write_text(json.dumps({'files':['united-states.json'],'eventFiles':[],
     'title':'US reconstruction — unpublished candidate',
     'notice':'Incomplete historical coverage. Candidate only; see the external coverage ledger.',
     'attribution':'Cliopatria / Seshat Global History Databank (CC BY 4.0); Natural Earth (public domain).'}),encoding='utf8')
 (stage/'audit/input.geojson.json').write_text(json.dumps(data),encoding='utf8')
 (stage/'audit/provenance.json').write_text(json.dumps({'sourcePins':PINS,'records':provenance},ensure_ascii=False,indent=2),encoding='utf8')
 export.ROOT=stage;export._converter=None
 target=stage/'public/data/united-states.json'
 # Save each successfully converted geometry, so a later conversion failure is resumable.
 cachefile=stage/'audit/conversions.json'
 versionfile=stage/'audit/conversion-version.json'
 version=hashlib.sha256(b''.join(p.read_bytes() for p in [project/'public/basemap/coast-index.json',project/'public/basemap/coastline.geojson',*[project/'scripts'/n for n in ['territory_format.py','territory_junctions.py','geometry_io.py']]])).hexdigest()
 cache=json.loads(cachefile.read_text(encoding='utf8')) if cachefile.exists() else {}
 if versionfile.exists() and json.loads(versionfile.read_text(encoding='utf8'))!=version:cache={}
 versionfile.write_text(json.dumps(version),encoding='utf8')
 from concurrent.futures import ProcessPoolExecutor, as_completed
 todo={};digests={}
 for t in records:
  digest=key(shape(t['geometry']))
  if t['id'].startswith('korea-un-command-'):digest+='|coast-tolerance=0.02'
  digests[t['id']]=digest
  if digest not in cache:todo.setdefault(digest,t)
 print(f'{len(records)} records; {len(todo)} uncached geometries',flush=True)
 with ProcessPoolExecutor(max_workers=3) as pool:
  jobs={pool.submit(convert_work,(str(project),str(stage),t['id'],t['geometry'])):(digest,t['id']) for digest,t in todo.items()}
  for done,future in enumerate(as_completed(jobs),1):
   digest,id=jobs[future];cache[digest]=future.result()
   temporary=cachefile.with_suffix('.tmp');temporary.write_text(json.dumps(cache),encoding='utf8');temporary.replace(cachefile)
   print(f'converted {done}/{len(jobs)} {id}',flush=True)
 for t in records:t['geometry']=cache[digests[t['id']]]
 # Basemap normalization can fill a tiny enclave or expand a coastal seam.
 # Reapply explicit exclusions to the RESOLVED geometries, preserving coasts.
 byid={t['id']:t for t in records}
 converter=None
 for victim,owner in [('texas-accession','continental-1842-1845'),('dominican-military','haiti-occupation'),('dominican-transition','haiti-occupation')]:
  a,b=byid[victim],byid[owner]
  location=stage/'public/geometries/pending.json'
  g=shape(resolve_coast_geometry(a['geometry'],location));h=shape(resolve_coast_geometry(b['geometry'],location))
  if g.intersection(h).area<=1e-10:continue
  if converter is None:converter=TerritoryConverter(stage/'public/basemap')
  g=clean(g.difference(h))
  original=g
  for attempt in range(5):
   doc,_=converter.encode(g);doc=converter.validate_document(doc)
   doc=junction_document(doc,{k:v['length']-1 for k,v in converter.index['lines'].items()})
   check=shape(resolve_coast_geometry(doc,location))
   if check.is_valid and check.intersection(h).area<=1e-8:break
   g=clean(make_valid(check).difference(h))
  if not check.is_valid or check.intersection(h).area>1e-8 or original.symmetric_difference(check).area>1e-7:
   from shapely.validation import explain_validity
   raise ValueError(f'Exclusion failed: {victim}; {explain_validity(check)}; overlap={make_valid(check).intersection(h).area}; delta={original.symmetric_difference(make_valid(check)).area}')
  a['geometry']=doc
  next(p for p in provenance if p['id']==victim)['resolvedExclusion']=owner
 (stage/'audit/provenance.json').write_text(json.dumps({'sourcePins':PINS,'records':provenance},ensure_ascii=False,indent=2),encoding='utf8')
 export._converter=converter
 export.write_dataset(data,target)
 print(json.dumps({'records':len(records),'geometries':len(set(t['geometry'] for t in records))}),flush=True)

if __name__=='__main__':main()
