"""Assemble independently prepared German control maps into dated observations.

Usage: python scripts/assemble-germany-territories.py EXTERNAL_CACHE
This stage reads generic geographic masks and fresh map traces only.
"""
from pathlib import Path
from datetime import date
import sys, json, importlib.util
from shapely.geometry import shape, mapping, box, Polygon, Point
from shapely.ops import unary_union, transform
from shapely import set_precision
from pyproj import Transformer

C=Path(sys.argv[1]).resolve(); ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('prepare',ROOT/'scripts/prepare-germany-territories.py')
prep=importlib.util.module_from_spec(spec);spec.loader.exec_module(prep)
clean=prep.clean;parts=prep.parts
P=C/'prepared';O=C/'assembled';O.mkdir(exist_ok=True)
def read(path):return json.loads(path.read_text(encoding='utf8'))
def raw(key):return clean(shape(read(P/(key+'.geojson'))))
features=read(C/'map-units.geojson')['features']
def country(name):return clean(unary_union([shape(f['geometry']) for f in features if f['properties']['GEOUNIT']==name]))
countries={n:country(n) for n in ['Germany','Austria','Czechia','Poland','France','Denmark','Norway','Netherlands','Belgium','Luxembourg','Italy','Slovenia','Croatia','Bosnia and Herzegovina','Serbia','Kosovo','Albania','Greece','Hungary','Slovakia','Estonia','Latvia','Lithuania','Belarus','Ukraine','Russia','Romania','Bulgaria','Finland','Guernsey','Jersey','Tunisia']}
land=clean(unary_union([shape(f['geometry']) for f in features])).intersection(box(-12,25,50,72))
def union(*g):return clean(unary_union(list(g)))
def clipped(g):return clean(g.intersection(land))
def save(key,g):
 g=clean(g)
 if key.startswith('continental-'):g=filter_map_fragments(g)
 (O/(key+'.geojson')).write_text(json.dumps(mapping(g)),encoding='utf8')
 return key
records=[]
def add(key,start,end,control,g,source,kind='dated-administration'):
 g=clean(g)
 if g.is_empty:return
 save(key,g)
 records.append({'id':key,'start':start,'end':end,'controlType':control,'source':source,'temporalBasis':kind})

base=clipped(raw('reich1933').difference(raw('saar')))
saar=clipped(raw('saar'));austria=clipped(raw('austria'));sudeten=clipped(raw('sudetenland'))
bohemia=clipped(raw('bohemia-moravia'));memel=clipped(raw('memel'))
occupied41=clipped(raw('occupied1941'));annexed41=clipped(raw('annexed1941'))
allies41=clipped(raw('axis-allies1941'))
poland=clipped(raw('poland1939'))
polish_annex=poland.intersection(annexed41).difference(union(base,saar,austria,sudeten,memel))
# Do not turn contemporary occupied Poland into modern Polish borders.
eastern=union(*(countries[n] for n in ['Estonia','Latvia','Lithuania','Belarus','Ukraine','Russia'])).intersection(box(18,43,47,60.2))
eastern=eastern.difference(allies41).difference(memel)
france=countries['France'].intersection(box(-6,42,8,52))
lowlands=union(countries['Netherlands'],countries['Belgium'],countries['Luxembourg'])
france40=union(occupied41.intersection(france),annexed41.intersection(france))
# Strasbourg/Moselle are de facto annexed; represented separately after August 1940.
france_annex=annexed41.intersection(france)
serbia41=occupied41.intersection(union(countries['Serbia'],countries['Kosovo']))
slovenia41=annexed41.intersection(countries['Slovenia'])
crimea=union(countries['Ukraine'],countries['Russia']).intersection(Polygon([(32.45,46.22),(33.7,46.22),(34.65,46.25),(35.5,45.75),(36.9,45.7),(36.9,44.2),(32.4,44.2)]))
first_east=raw('east19410825').intersection(eastern)
december_east=occupied41.intersection(eastern)
# Around Leningrad the small campaign map's city overprint obscures the line.
# Retain the independently traced December siege perimeter in the northern sector.
may_east=raw('east19420507').intersection(eastern).intersection(union(box(-180,-90,180,59),december_east))
south_nov=raw('east19421118').intersection(eastern)
south_mar=raw('east19430318').intersection(eastern)
# Southwest maps do not observe the northern theatre. Keep its separately dated
# May 1942 observation; the seam is explicitly a coverage boundary, not a front.
north42=may_east.intersection(box(-180,52.3,180,90))
nov_east=union(north42,south_nov.intersection(box(-180,-90,180,52.3)),crimea)
mar_east=union(north42,south_mar.intersection(box(-180,-90,180,52.3)),crimea)
italian_france=raw('italian-france1942').intersection(france)
france42=france.difference(italian_france)
italian_adriatic=raw('italian1941').intersection(union(countries['Slovenia'],countries['Croatia']))
greek_admin=read(C/'greece-adm3.geojson')['features']
def greek_units(names):return union(*[shape(f['geometry']) for f in greek_admin if f['properties']['shapeName'] in names])
lasithi=greek_units(['Sitia','Lasithi Plateau','Agios Nikolaos','Ierapetra'])
greek41=raw('greek-german-zones1941').intersection(countries['Greece']).difference(lasithi)
bulgarian_greece=union(raw('greek-bulgarian-zone1941').intersection(countries['Greece']),greek_units(['Thassou','Samothrakis']))
dodecanese=greek_units(['Rhodes','Halki','Tilos','Symi','Nisyros','Kos','Kalymnos','Leros','Leipsoi','Patmos','Agathonisi','Kasos','Karpathos','Astypalaia'])
greek43=countries['Greece'].difference(union(bulgarian_greece,dodecanese,greek_units(['Kastellorizo'])))
add('dodecanese-after-campaign','1943-11-22','1944-09-01','military',dodecanese,'Consolidated campaign observation; later island withdrawals not individually reconstructed')
add('dodecanese-retained-garrisons','1944-09-01','1945-05-09','military',greek_units(['Rhodes','Kos','Leros']),'Rhodes, Kos and Leros garrisons retained until surrender; smaller islands omitted')
metric=Transformer.from_crs(4326,3035,always_xy=True).transform
geographic=Transformer.from_crs(3035,4326,always_xy=True).transform
def filter_map_fragments(g):
 # Sub-resolution overlay fragments from independently registered paper maps.
 m=transform(metric,g);kept=[]
 for p in parts(m):
  if p.area<5e6:continue
  kept.append(set_precision(clean(Polygon(p.exterior,[h for h in p.interiors if Polygon(h).area>=1e6])),.1))
 return clean(transform(geographic,union(*kept)))

def suppress_scan_slivers(g):
 # 3 km opening removes thin paper/coast-registration remnants, not broad fronts.
 # This is a generalized continental observation; small fortified enclaves need
 # their own source records. Independent island records are not filtered.
 m=set_precision(clean(transform(metric,g)),.1)
 m=set_precision(m.buffer(-3000).buffer(3000),.1).intersection(m)
 return clean(transform(geographic,m))

# Stable occupation records outside the continental atlas extent.
denmark=countries['Denmark'];bornholm=union(*[p for p in parts(denmark) if p.contains(Point(14.92,55.13))])
add('denmark-main-occupation','1940-04-09','1945-05-05','military',denmark.difference(bornholm),'Danish surrender and liberation dates; Natural Earth land')
add('bornholm-occupation','1940-04-10','1945-05-09','military',bornholm,'Bornholm German occupation and Soviet landing')
norway=countries['Norway'];admin=read(C/'admin1.geojson')['features']
far_north=union(*[shape(f['geometry']) for f in admin if f['properties']['admin']=='Norway' and f['properties']['name'] in ['Finnmark','Troms']])
add('norway-consolidated-occupation','1940-06-10','1944-10-07','military',norway,'Norwegian capitulation; start of Petsamo–Kirkenes offensive')
add('norway-south-of-unmapped-arctic-retreat','1944-10-07','1945-05-08','military',norway.difference(far_north),'Arctic retreat unresolved: Finnmark and Troms omitted, not asserted liberated')
for island,point,start,end in [
 ('jersey',(-2.13,49.21),'1940-07-01','1945-05-09'),
 ('guernsey',(-2.58,49.45),'1940-06-30','1945-05-09'),
 ('alderney',(-2.20,49.72),'1940-07-02','1945-05-16'),
 ('sark',(-2.36,49.43),'1940-07-04','1945-05-10')]:
 candidates=parts(union(countries['Jersey'],countries['Guernsey']))
 selected=min(candidates,key=lambda p:p.distance(Point(point)))
 add('channel-island-'+island,start,end,'military',selected,'Island occupation and liberation dates; independent Natural Earth island polygon')

dates=['1933-01-30','1935-03-01','1938-03-13','1938-10-10','1939-03-16','1939-03-23','1939-10-06','1939-10-26','1940-05-10','1940-05-28','1940-06-04','1940-06-12','1940-06-25','1940-08-02','1941-04-30','1941-08-25','1941-12-01','1942-05-07','1942-07-04','1942-11-18','1943-03-18']
atlas_dates=[]
for y in [1943,1944,1945]:
 for m in range(1,13):
  for d in [1,15]:
   s=f'{y:04}-{m:02}-{d:02}'
   if '1943-07-01'<=s<='1945-05-01':atlas_dates.append(s)
page_by_date={s:9+2*i for i,s in enumerate(atlas_dates)}
dates=sorted(set(dates+atlas_dates+['1941-06-01','1942-11-27','1943-09-09','1943-09-30','1944-03-19','1944-08-29','1944-10-28','1945-05-02','1945-05-05','1945-05-08']))
# Rear-area exclusions prevent coast-registration slivers from becoming fictional
# German garrisons. These windows lie behind the dated front, not on it.
french_withdrawal_gap=union(*[shape(f['geometry']) for f in admin if f['properties']['admin']=='France' and (f['properties'].get('region') in ['Nouvelle-Aquitaine','Occitanie','Centre-Val de Loire','Pays de la Loire','Bretagne','Normandie'] or f['properties']['name'] in ['Allier','Puy-de-Dôme','Cantal','Haute-Loire'])])
sicily=union(*[p for p in parts(countries['Italy']) if p.contains(Point(14,37.5)) or p.contains(Point(9,40))])
def coverage_exclusions(s):
 excluded=[]
 if s>='1943-09-09':excluded.append(sicily)
 floor=None
 for when,latitude in [('1943-10-01',40),('1943-11-01',40.8),('1944-07-01',42.5),('1944-09-01',43.5),('1944-10-01',43.8)]:
  if s>=when:floor=latitude
 if floor is not None:excluded.append(countries['Italy'].intersection(box(-180,-90,180,floor)))
 if s>='1943-10-15':excluded.append(countries['Russia'].intersection(box(-180,-90,180,47)))
 if s>='1944-05-15':excluded.append(crimea)
 if s>='1944-08-01':excluded.append(countries['Belarus'])
 if s>='1944-09-01':
  excluded.extend([french_withdrawal_gap,countries['Russia'].difference(base)])
 if s>='1944-11-01':excluded.append(countries['Ukraine'])
 if s>='1944-12-01':excluded.append(countries['Estonia'])
 return union(*excluded)

def territory_at(s):
 direct=base
 for when,g in [('1935-03-01',saar),('1938-03-13',austria),('1938-10-10',sudeten),('1939-03-23',memel),('1939-10-26',polish_annex),('1940-08-02',france_annex),('1941-04-30',slovenia41)]:
  if s>=when:direct=union(direct,g)
 military=bohemia if s>='1939-03-16' else Polygon()
 if s>='1939-10-06':military=union(military,poland)
 if s>='1940-05-10':military=union(military,countries['Luxembourg'])
 if s>='1940-05-28':military=union(military,lowlands)
 if s>='1940-06-04':military=union(military,raw('france19400604').intersection(france))
 if s>='1940-06-12':military=union(military,raw('france19400612').intersection(france))
 if s>='1940-06-25':military=union(military,france40)
 if s>='1941-04-30':military=union(military,serbia41)
 if s>='1941-06-01':military=union(military,greek41)
 if s>='1942-11-27':military=union(military,france42)
 if s>='1941-08-25':
  east=first_east
  if s>='1941-12-01':east=december_east
  if s>='1942-05-07':east=may_east
  if s>='1942-07-04':east=union(east,crimea)
  if s>='1942-11-18':east=nov_east
  if s>='1943-03-18':east=mar_east
  military=union(military,east)
 if s>='1943-07-01':
  # Last observed semimonthly front, not a claim of exact daily boundaries.
  observed=max(t for t in atlas_dates if t<=s);page=page_by_date[observed]
  allied=raw(f'allied-{page}');frame=raw(f'frame-{page}')
  potential=union(direct,bohemia,poland,lowlands,france42,eastern,serbia41)
  if s<'1944-11-01':potential=union(potential,greek43 if s>='1943-09-30' else greek41)
  if s>='1943-09-09':potential=union(potential,france,countries['Italy'],countries['Slovenia'],italian_adriatic)
  if '1943-09-30'<=s<'1944-11-29':potential=union(potential,countries['Albania'])
  if s>='1944-03-19':potential=union(potential,countries['Hungary'])
  if s>='1944-10-28':potential=union(potential,countries['Slovakia'])
  remaining=suppress_scan_slivers(clean(potential.intersection(frame).difference(allied)))
  if s>='1945-05-02':remaining=remaining.difference(countries['Italy'])
  if s>='1945-05-05':remaining=remaining.difference(countries['Netherlands'])
  military=remaining.difference(direct)
  direct=direct.intersection(remaining)
 if '1941-06-01'<=s<'1943-09-30':military=union(military.difference(countries['Greece']),greek41)
 if s>='1943-07-01':
  excluded=coverage_exclusions(s);direct=direct.difference(excluded);military=military.difference(excluded)
 return clean(direct),clean(military.difference(direct))

for i,s in enumerate(dates[:-1]):
 end=dates[i+1];direct,military=territory_at(s)
 kind='latest-dated-map-observation' if s>='1943-07-01' else 'dated-administration-and-campaign-observation'
 source=f'US Army atlas PDF page {page_by_date[max(t for t in atlas_dates if t<=s)]+1}' if s>='1943-07-01' else 'GHDI historical boundaries; West Point dated campaign maps; see preparation manifest'
 add('continental-direct-'+s,s,end,'direct',direct,source,kind)
 add('continental-military-'+s,s,end,'military',military,source,kind)
 print(s,flush=True)
# The northern Tunisian perimeter is a dated German–Italian operational area,
# not a claim to the entire colony or to exclusive German sovereignty.
add('tunisia-german-italian-perimeter-1943-04-22','1943-04-22','1943-04-23','military',clipped(raw('tunisia19430422')).intersection(countries['Tunisia']),'USMA map 42a, situation 22 April 1943','one-day-observation')
(C/'germany-stages.json').write_text(json.dumps(records,indent=2)+'\n',encoding='utf8')
print('Assembled',len(records),'records',flush=True)
