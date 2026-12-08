"""Prepare independently sourced British control shapes. Usage: python script.py CACHE.

Inputs are fresh external geography and the historical maps listed in docs/britain.md.
This script deliberately never opens any previously published polity geometry.
"""
from pathlib import Path
import json, sys, hashlib
import xml.etree.ElementTree as ET
import fitz
import numpy as np
from shapely.geometry import shape, mapping, Polygon, box, Point, LineString
from shapely.ops import unary_union, transform, split, polygonize, snap
from shapely import make_valid
from pyproj import Transformer

C=Path(sys.argv[1]); OUT=C/'prepared'; OUT.mkdir(exist_ok=True)
audit={}
def read(name): return json.loads((C/name).read_text(encoding='utf8'))
def polygons(g):
 g=make_valid(g)
 if g.geom_type=='Polygon': return [g]
 if hasattr(g,'geoms'): return [p for a in g.geoms for p in polygons(a)]
 return []
def save(name,g):
 g=unary_union(polygons(g)); assert not g.is_empty and g.is_valid,name
 (OUT/(name+'.geojson')).write_text(json.dumps(mapping(g),separators=(',',':')),encoding='utf8')
 audit[name]={'parts':len(polygons(g)),'bounds':list(g.bounds)}
 return g
units=read('map-units.geojson')['features']; admins=read('admin1.geojson')['features']
def unit(code):return unary_union([shape(f['geometry']) for f in units if f['properties']['GU_A3']==code])
def admin(country,names):return unary_union([shape(f['geometry']) for f in admins if f['properties']['adm0_a3']==country and f['properties']['name_en'] in names])
eng=save('england-wales',unary_union([unit('ENG'),unit('WLS')]))
scot=save('scotland',unit('SCT'))
save('great-britain',unary_union([eng,scot]))
save('ireland',unary_union([unit('IRL'),unit('NIR')]))
save('northern-ireland',unit('NIR'))
save('iceland',unit('ISL'));save('faroes',unit('FRO'))

# Occupation zones are separate polygons, never extensions of the home outline.
municipal=read('austria-municipalities.geojson')['features']
def aust(pred):return unary_union([shape(f['geometry']) for f in municipal if pred(f['properties'])])
carinthia=save('carinthia',aust(lambda p:str(p['iso']).startswith('2')))
easttyrol=save('east-tyrol',aust(lambda p:str(p['iso']).startswith('707')))
styria=aust(lambda p:str(p['iso']).startswith('6'))
aussee=save('ausseerland',aust(lambda p:p['name'] in ['Altaussee','Bad Aussee','Grundlsee','Bad Mitterndorf']))
save('styria-excluding-ausseerland',styria.difference(aussee))

# Map registration uses an affine fit in a local metric projection. Retain residuals.
def traced(name,controls,pixels,epsg):
 project=Transformer.from_crs(4326,epsg,always_xy=True)
 inverse=Transformer.from_crs(epsg,4326,always_xy=True)
 X=np.array([[x,y,1] for x,y,lon,lat in controls])
 Y=np.array([project.transform(lon,lat) for x,y,lon,lat in controls])
 M=np.linalg.lstsq(X,Y,rcond=None)[0]
 rms=float(np.sqrt(np.mean(np.sum((X@M-Y)**2,axis=1))))
 audit[name+'-registration']={'controlRmsMetres':round(rms),'controlPoints':controls,'tracePixels':pixels}
 assert rms<6500,(name,rms)
 return Polygon([inverse.transform(*v) for v in np.array([[x,y,1] for x,y in pixels])@M])
early=traced('styria-may1945',[(610,658,15.4395,47.0707),(583,562,15.269,47.409),(363,521,14.234,47.568),(299,502,13.783,47.609),(465,635,14.660,47.167),(396,787,14.305,46.624),(715,599,15.970,47.280)],[(300,597),(325,606),(348,603),(369,592),(379,614),(405,638),(424,620),(451,628),(488,628),(524,644),(552,654),(551,670),(514,683),(499,671),(472,677),(448,676),(425,677),(417,684),(391,670),(374,674),(358,665),(339,677),(326,689),(313,696),(300,702),(294,692),(307,679),(309,663),(319,653),(311,637)],32633)
save('styria-may1945',early.intersection(styria))

vienna=read('vienna.geojson')['features']; cad=read('AUT-ADM4.geojson')['features']
def district(n):return unary_union([shape(f['geometry']) for f in vienna if f['properties']['BEZNR']==n])
def cadastral(names):return unary_union([shape(f['geometry']) for f in cad if f['properties']['shapeName'] in names and shape(f['geometry']).intersects(box(16.1,48.1,16.6,48.3))])
albern=cadastral(['Albern'])
old13=cadastral(['Hacking','Hietzing','Lainz','Ober St. Veit','Unter St. Veit','Speising','Rosenberg','Schönbrunn'])
assert not albern.is_empty and not old13.is_empty
save('vienna-british',unary_union([district(3),district(5),district(11).difference(albern),district(12),district(13).intersection(old13)]))
save('vienna-joint-centre',district(1))

# Modern Lower Saxony contains Amt Neuhaus, which was in the Soviet zone.
neuhaus=shape(read('amt-neuhaus.json')['results'][0]['geo_shape']['geometry'])
germany=admin('DEU',['Schleswig-Holstein','Lower Saxony','North Rhine-Westphalia','Hamburg']).difference(neuhaus)
save('germany-post1947',germany)
places=read('border-places.json')
selfkant=traced('selfkant1949',[(98,230,*places['Millen']),(133,274,*places['Tüddern']),(191,188,*places['Havert']),(199,238,*places['Höngen']),(304,196,*places['Saeffelen']),(170,406,*places['Hillensberg']),(280,373,*places['Süsterseel']),(342,382,*places['Gangelt']),(360,62,*places['Waldfeucht'])],[(51,132),(76,132),(102,126),(118,110),(141,97),(166,73),(180,73),(190,96),(194,119),(205,147),(221,176),(235,196),(273,192),(274,222),(299,233),(303,258),(292,285),(302,326),(320,341),(331,345),(341,360),(356,377),(358,397),(368,408),(349,416),(330,429),(310,428),(293,416),(279,395),(258,399),(237,398),(210,416),(187,428),(170,438),(149,445),(134,434),(140,411),(150,388),(150,366),(136,347),(128,329),(121,311),(124,289),(106,292),(90,281),(78,260),(71,232),(75,209),(81,185),(72,174),(63,167),(58,155)],32631)
elten=traced('elten1949',[(595,651,*places['Elten']),(608,672,*places['Hochelten']),(533,680,*places['Lobith']),(720,648,*places['s-Heerenberg']),(707,750,*places['Emmerich'])],[(518,600),(535,586),(560,584),(584,577),(608,572),(609,585),(620,584),(638,607),(643,623),(628,624),(630,636),(641,655),(651,663),(648,675),(626,687),(603,706),(586,716),(588,695),(589,681),(578,661),(570,639),(555,623)],32632)
save('germany-after-dutch-transfers',germany.difference(unary_union([selfkant,elten])))

berlin=read('berlin.geojson')['features']
names=['Charlottenburg','Charlottenburg-Nord','Westend','Wilmersdorf','Halensee','Schmargendorf','Grunewald','Tiergarten','Moabit','Hansaviertel','Staaken','Wilhelmstadt','Haselhorst','Siemensstadt','Hakenfelde','Kladow','Falkenhagener Feld','Gatow','Spandau']
sector=unary_union([shape(f['geometry']) for f in berlin if f['properties']['nam'] in names])
staaken=unary_union([shape(f['geometry']) for f in berlin if f['properties']['nam']=='Staaken'])
wall=unary_union([shape(f['geometry']) for f in read('wall.geojson')['features']])
wall=snap(wall,wall,.0005)
# The detailed 1989 wall alignment is only used for the explicitly dated 1989 snapshot.
# Wall and political boundary differ by metres; this is a cartographic approximation.
pieces=[p for p in polygonize(unary_union([staaken.boundary,wall])) if staaken.covers(p.representative_point())]
west=unary_union([g for g in pieces if g.covers(Point(13.127,52.535)) or g.covers(Point(13.135,52.547))])
assert not west.is_empty and west.area<staaken.area*.9,[(g.area,g.representative_point().x) for g in pieces]
assert not west.covers(Point(13.16,52.53)), 'East Staaken must remain British'
save('berlin-british-1989',sector.difference(west))
# Earlier sector outline is independently digitized from the historical 1945
# map, rather than back-projecting the 1989 boundary exchanges.
svg=fitz.open(C/'berlin1945.svg');pdf=fitz.open('pdf',svg.convert_to_pdf())
drawing=next(d for d in pdf[0].get_drawings() if d.get('fill') and abs(d['fill'][0]-.53725)<.001 and d['rect'].width>200)
parts=[];points=[]
for item in drawing['items']:
 if item[0] not in ['l','c']:raise ValueError(item[0])
 a=np.array(item[1]);b=np.array(item[-1])
 if points and np.linalg.norm(a-np.array(points[-1]))>.01:
  parts.append(points);points=[]
 if not points:points.append(a.tolist())
 if item[0]=='l':points.append(b.tolist())
 else:
  u=np.array(item[2]);v=np.array(item[3])
  points.extend([((1-t)**3*a+3*(1-t)**2*t*u+3*(1-t)*t*t*v+t**3*b).tolist() for t in np.linspace(0,1,9)[1:]])
if points:parts.append(points)
controls=[(123,912,13.138,52.474),(800,901,13.403,52.473),(1104,1087,13.514,52.432),(724,800,13.3777,52.5091)]
save('berlin-british1945',unary_union([traced('berlin1945-'+str(i),controls,[(x*2,y*2) for x,y in p],32633) for i,p in enumerate(parts) if len(p)>3]))

rhine=traced('cologne1923',[(418,494,6.9603,50.9375),(454,577,7.0982,50.7374),(371,378,6.7735,51.2277),(189,563,6.0839,50.7753),(583,736,7.5889,50.3569),(335,982,6.6371,49.74999),(752,847,8.2398,50.0782),(867,834,8.6821,50.1109)],[(319,465),(345,465),(359,454),(371,445),(391,449),(396,427),(393,402),(410,401),(437,388),(450,380),(465,375),(481,385),(500,389),(513,410),(540,433),(558,447),(566,470),(563,489),(552,506),(526,498),(510,487),(491,488),(475,495),(461,507),(440,515),(427,535),(405,550),(391,554),(367,547),(341,543),(320,538),(312,524)],32632)
save('cologne1923',rhine)
save('iraq-mnd-se',admin('IRQ',['Basra','Maysan','Dhi Qar','Al Muthanna']))
# The 1941 agreed southwest occupation line: a schematic demarcation through
# named towns, not a claim to parcel-level precision or to the whole southern half.
iranline=[(45.383,34.35),(47.065,34.314),(48.355,33.487),(49.303,31.936),(49.533,31.444),(50.798,30.358),(50.159,30.054)]
save('iran-southwest1941',unit('IRN').intersection(Polygon(iranline+[(50.159,24),(43,24),(43,34.35)])))

# Standing fort perimeters are retained as conservative physical footprints.
# Modern sports grounds, training ranges and civilian islands are not included.
def osm(filename):
 root=ET.parse(C/(filename+'.osm')).getroot()
 nodes={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in root.findall('node')}
 ways={w.get('id'):w for w in root.findall('way')}
 def coords(id):return [nodes[n.get('ref')] for n in ways[str(id)].findall('nd')]
 def way(id):
  c=coords(id);assert c[0]==c[-1],id
  return Polygon(c)
 def relation(id):
  r=next(r for r in root.findall('relation') if r.get('id')==str(id))
  return unary_union(list(polygonize(unary_union([LineString(coords(m.get('ref'))) for m in r.findall('member') if m.get('role')=='outer']))))
 return way,relation
w,r=osm('camden-full');camden=r(7548127)
w,r=osm('davis');davis=w(1554864537)
w,r=osm('templebreedy');temple=w(330906457)
w,r=osm('spike');spike=w(70765945)
save('cork-treaty-forts',unary_union([camden,davis,temple,spike]))
w,r=osm('lonehort');save('berehaven-lonehort-fort',w(225049021))
w,r=osm('dunree');dunree=unary_union([w(312218341),w(30729039)])
w,r=osm('lenan');lenan=unary_union([w(1034303970),w(1034303971),w(1034303972)])
save('swilly-fortifications',unary_union([dunree,lenan]))

# 1947 Zone A extended south of today's Italian border. Trace the original
# Morgan demarcation, not the proposed 1954 replacement line on the same map.
zone=traced('trieste1947',[(1359,165,13.604,45.773),(1513,233,13.675,45.750),(1639,263,13.747,45.737),(1721,304,13.793,45.715),(1881,347,13.873,45.709),(1855,633,13.859,45.603),(1737,738,13.792,45.568),(1474,800,13.660,45.538),(1298,830,13.568,45.528)],[(1300,140),(1305,115),(1340,104),(1370,94),(1400,107),(1448,100),(1487,103),(1496,118),(1520,118),(1540,145),(1550,165),(1590,181),(1620,199),(1632,213),(1670,213),(1705,240),(1736,264),(1748,289),(1770,320),(1800,352),(1820,392),(1850,437),(1880,473),(1920,510),(1950,528),(1970,555),(1950,588),(1920,617),(1900,635),(1878,659),(1856,683),(1824,706),(1793,714),(1774,724),(1752,726),(1732,722),(1706,712),(1680,708),(1660,708),(1648,695),(1640,677),(1610,682),(1580,673),(1555,660),(1565,645),(1580,640),(1580,617),(1600,612),(1640,621),(1660,627),(1695,634),(1716,626),(1747,610),(1750,600),(1738,597),(1720,604),(1712,583),(1698,573),(1690,543),(1660,548),(1630,535),(1636,519),(1650,510),(1655,500),(1668,510),(1678,499),(1678,480),(1650,414),(1638,398),(1630,389),(1615,383),(1601,369),(1580,358),(1565,343),(1548,334),(1537,323),(1526,292),(1510,281),(1490,257),(1465,241),(1450,224),(1430,210),(1418,194),(1418,182),(1400,185),(1380,177),(1355,175),(1336,164),(1320,148)],32633)
# Source coast is schematic: retain the fresh physical land mask, not its sea polygons.
land=unary_union([unit('ITA'),unit('SVN')])
save('trieste-zone-a',zone.intersection(land))
(C/'preparation-audit.json').write_text(json.dumps(audit,indent=2),encoding='utf8')
print('Prepared',len(list(OUT.glob('*.geojson'))),'independent shapes',flush=True)
