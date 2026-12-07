# Usage: python scripts/prepare-israel-territories.py <external-source-cache>
"""Independent Israel reconstruction. Inputs are newly obtained sources, never old atlas Israel data."""
import json,sys,hashlib,math
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon,MultiPolygon,LineString,Point,box,shape,mapping
from shapely import make_valid
from shapely.ops import unary_union,nearest_points,transform
from pyproj import Transformer,Geod
import fitz
CACHE=Path(sys.argv[1]).resolve()
ROOT=Path(__file__).resolve().parents[1]
OUT=CACHE/'prepared';OUT.mkdir(exist_ok=True)
def read(n):return json.loads((CACHE/n).read_text(encoding='utf8'))
def parts(g):return [g] if g.geom_type=='Polygon' else [p for c in getattr(g,'geoms',[]) for p in parts(c)]
def clean(g):return unary_union(parts(make_valid(g)))
def feature(n,name):return clean(shape(next(f['geometry'] for f in read(n)['features'] if f['properties']['NAME']==name)))
ne={n:feature('ne.geojson',n) for n in ['Israel','Egypt','Lebanon','Syria','UNDOF Zone']}
dis={f['properties']['NAME']:clean(shape(f['geometry'])) for f in read('ne-disputed.geojson')['features'] if f['properties'].get('ADM0_A3') in ['ISR','PSX']}
opt={f['properties']['adm1_name']:clean(shape(f['geometry'])) for f in read('ocha/pse_admin1.geojson')['features']}
wb=opt['West Bank'];gaza=opt['Gaza Strip'];ej=dis['East Jerusalem'];golan=dis['Golan Heights'].union(dis['Shebaa Farms'])
# Replace the coarse West Bank/Gaza shared boundary with the independently sourced OCHA boundary.
core=clean(dis['Israel'].difference(wb.union(gaza)).difference(ej).difference(dis["No Man's Land (Fort Latrun)"]).difference(dis["No Man's Land (Jerusalem)"]))
base={'core':core,'gaza':gaza,'west-bank':wb.difference(ej),'east-jerusalem':ej,'golan-post1974':golan,'latrun':dis["No Man's Land (Fort Latrun)"].union(dis["No Man's Land (Jerusalem)"])}
traces={};fits={}
def georef(name,controls):
 a=np.array([[x,y,1] for x,y,lon,lat in controls]);b=np.array([[lon,lat] for x,y,lon,lat in controls]);m=np.linalg.lstsq(a,b,rcond=None)[0]
 fits[name]={'controls':controls,'matrix':m.tolist(),'maxResidualDegrees':float(np.max(np.linalg.norm(a@m-b,axis=1)))}
 return lambda xy:np.c_[np.array(xy),np.ones(len(xy))]@m

def traced(name,mapname,xy,clip=None):
 traces[name]={'map':mapname,'pixels':xy};g=clean(Polygon(projections[mapname](xy)))
 if clip is not None:g=clean(g.intersection(clip))
 base[name]=g;return g
projections={}
# Map pixel coordinates refer to the archived, inspected view images. Affine least-squares calibration.
projections['cia1948']=georef('cia1948',[[255,66,35,33.23],[251,769,35,31.70],[386,66,35.5,33.23],[382,769,35.5,31.70],[476,172,35.85,33],[476,632,35.85,32]])
# Graticule bottom is 31掳42', not 31掳; cross-check against Jerusalem, Haifa and Jaffa below.
# Use named landmarks to avoid uncertainty from the cropped map frame.
projections['cia1948']=georef('cia1948',[[258,226,34.99,32.82],[187,454,34.75,32.05],[315,553,35.22,31.78],[193,709,34.79,31.25],[396,100,35.58,33.24],[405,258,35.53,32.79]])
traced('june1948','cia1948',[[281,145],[304,147],[321,142],[337,141],[349,162],[368,154],[391,146],[392,122],[400,95],[425,101],[419,151],[414,199],[392,214],[393,239],[406,258],[399,281],[394,316],[392,353],[380,339],[365,312],[333,298],[306,291],[289,308],[270,323],[260,349],[244,380],[236,423],[234,476],[235,498],[247,522],[245,532],[273,534],[297,533],[312,543],[312,558],[297,568],[269,556],[241,552],[210,551],[181,544],[149,551],[162,524],[185,470],[211,381],[229,308],[245,226],[263,226],[275,190]],core)
projections['oct1948']=georef('oct1948',[[535,230,34.99,32.82],[484,470,34.78,32.08],[606,578,35.22,31.78],[475,745,34.79,31.25],[690,165,35.50,32.96],[567,134,35.10,33.09]])
traced('october1948','oct1948',[[560,134],[596,134],[603,145],[603,173],[608,192],[623,205],[642,208],[660,196],[669,178],[676,132],[688,87],[700,77],[718,82],[716,152],[711,184],[713,204],[720,228],[716,252],[702,277],[696,310],[695,353],[675,353],[665,330],[644,323],[616,312],[598,310],[579,323],[557,336],[548,355],[542,390],[543,413],[527,429],[529,443],[532,461],[527,495],[526,539],[539,551],[572,557],[595,563],[605,573],[600,579],[568,576],[539,573],[529,591],[520,612],[502,623],[479,617],[459,610],[443,608],[442,599],[454,579],[455,566],[446,551],[421,550],[460,450],[520,240],[550,190]],core)
traced('negev-oct1948','oct1948',[[443,626],[470,640],[490,660],[492,679],[483,714],[477,748],[474,793],[468,818],[453,814],[419,792],[387,772],[369,755],[369,745],[400,728],[419,718],[419,703],[415,683],[416,663],[429,642]],core)
# Sinai source shell uses fresh Egypt data; the Suez Canal is digitized independently.
canal=[[32.31,31.28],[32.31,31.14],[32.30,30.98],[32.31,30.85],[32.34,30.75],[32.33,30.66],[32.30,30.60],[32.32,30.56],[32.36,30.52],[32.38,30.46],[32.44,30.39],[32.50,30.31],[32.57,30.25],[32.58,30.20],[32.58,30.15],[32.57,30.07],[32.57,29.99],[32.59,29.92]]
sinai=clean(ne['Egypt'].intersection(Polygon([[32.31,32],*canal,[32.63,29.8],[32.8,29.4],[33,29],[33.4,28.5],[33.75,28],[34.1,27.6],[35.4,27.6],[35.4,32]])))
base['sinai-full']=sinai
projections['sinai1956']=georef('sinai1956',[[104,132,32.30,31.26],[381,160,33.80,31.13],[146,411,32.55,29.97],[592,493,34.96,29.55],[460,859,34.30,27.91]])
traced('sinai1956','sinai1956',[[137,145],[137,265],[156,298],[172,329],[181,360],[181,393],[174,421],[163,455],[0,505],[0,1100],[1000,1100],[1000,-100],[137,-100]],sinai)
projections['sinai1973']=georef('sinai1973',[[605,193,32.30,31.26],[612,358,32.31,30.85],[589,468,32.27,30.59],[686,728,32.55,29.97],[799,299,32.71,31.02]])
traced('egypt-second-army1973','sinai1973',[[597,180],[640,219],[662,246],[647,260],[636,273],[625,295],[623,319],[627,343],[637,372],[649,393],[653,414],[649,436],[633,455],[614,468],[593,478],[580,470],[580,180]],sinai)
traced('egypt-third-army1973','sinai1973',[[700,619],[716,637],[731,655],[737,675],[743,693],[739,714],[729,733],[716,748],[706,760],[681,730],[678,700],[681,670],[687,640]],sinai)
traced('egypt-bridgeheads-oct13','sinai1973',[[607,183],[646,219],[661,247],[642,270],[628,291],[626,325],[639,353],[651,389],[664,420],[662,468],[674,511],[675,537],[660,563],[656,582],[699,619],[721,642],[737,671],[746,696],[741,721],[718,757],[695,751],[682,727],[680,693],[678,650],[649,600],[604,547],[591,469],[607,358]],sinai)
traced('west-canal-oct24','sinai1973',[[596,471],[577,477],[551,483],[533,495],[520,511],[513,530],[508,553],[510,582],[517,605],[527,632],[537,656],[554,680],[575,693],[594,702],[612,709],[634,720],[658,732],[653,753],[649,780],[750,780],[750,470]],ne['Egypt'])
# Only the west bank of the canal is added; Egyptian bridgeheads remain excluded east of it.
base['west-canal-oct24']=base['west-canal-oct24'].difference(sinai)
base['sinai-oct13']=sinai.difference(base['egypt-bridgeheads-oct13'])
base['sinai-oct24']=sinai.difference(base['egypt-second-army1973'].union(base['egypt-third-army1973']))
projections['sinai1974']=georef('sinai1974',[[362,146,32.30,31.26],[357,387,32.27,30.59],[444,610,32.55,29.97],[365,303,32.31,30.85]])
traced('sinai1974','sinai1974',[[411,183],[405,208],[401,238],[400,278],[397,314],[398,351],[407,391],[426,422],[451,453],[462,478],[470,513],[478,548],[487,582],[492,613],[492,635],[484,654],[470,674],[0,750],[0,4000],[4000,4000],[4000,0],[411,0]],sinai)
projections['sinai1975']=georef('sinai1975',[[176,98,32.30,31.26],[174,293,32.27,30.59],[239,462,32.55,29.97],[513,130,33.80,31.13],[391,754,33.18,28.90]])
traced('sinai1976','sinai1975',[[301,107],[319,142],[320,183],[318,224],[312,265],[299,301],[293,330],[305,365],[315,383],[332,392],[363,394],[376,400],[371,412],[364,418],[364,443],[347,458],[325,479],[307,501],[304,532],[284,548],[287,572],[302,608],[322,628],[328,658],[338,682],[350,700],[356,716],[369,728],[378,744],[391,752],[402,754],[401,782],[392,796],[394,816],[407,849],[414,874],[0,1100],[0,1800],[1500,1800],[1000,0],[301,0]],sinai)
projections['sinai1980']=georef('sinai1980',[[156,257,32.30,31.26],[491,287,33.80,31.13],[215,585,32.55,29.97],[750,684,34.96,29.55],[608,1126,34.30,27.91]])
traced('sinai1980','sinai1980',[[499,281],[516,317],[514,350],[508,389],[510,426],[520,473],[519,514],[535,546],[529,571],[540,597],[559,611],[572,647],[574,689],[568,729],[565,776],[562,820],[564,865],[577,903],[573,940],[569,963],[576,998],[586,1032],[579,1068],[579,1083],[593,1117],[606,1155],[620,1300],[1500,1300],[1500,0],[499,0]],sinai)
# Golan 1973 front and 1967 Purple Line are different from the 1974 Alpha Line.
projections['golan1973']=georef('golan1973',[[946,316,35.82,33.125],[1008,423,35.91,32.99],[768,549,35.53,32.79],[825,401,35.62,33.02],[840,234,35.65,33.24],[1150,671,36.10,32.62]])
traced('golan1973-salient','golan1973',[[910,203],[935,202],[958,188],[981,175],[1014,157],[1042,140],[1064,139],[1090,147],[1124,171],[1144,207],[1143,241],[1127,274],[1100,285],[1077,290],[1053,291],[1021,291],[998,297],[980,305],[964,310],[948,318],[936,283],[921,246]],ne['Syria'].union(ne['UNDOF Zone']))
# Pre-disengagement Quneitra / Rafid strips bounded by the 1967 line on the same map.
traced('golan1967-strip','golan1973',[[947,315],[963,341],[973,361],[979,388],[987,411],[1007,423],[996,445],[985,468],[974,494],[962,521],[946,541],[929,564],[911,587],[893,588],[909,548],[919,513],[932,471],[936,430],[930,380]],ne['UNDOF Zone'].union(ne['Syria']))
base['golan1967']=clean(golan.union(base['golan1967-strip']))
base['golan1973']=clean(base['golan1967'].union(base['golan1973-salient']))
# Sandia's map distinguishes IDF/SLA footprint. This is military/indirect control, never sovereign territory.
projections['lebanon2000']=georef('lebanon2000',[[579,902,35.37,33.56],[470,1105,35.20,33.27],[430,1208,35.14,33.12],[748,1055,35.59,33.33],[685,927,35.58,33.54],[851,943,35.69,33.40]])
# Last two town positions in the small map are too coarse for a stable affine fit; use surveyed coastline/Marjayoun controls.
projections['lebanon2000']=georef('lebanon2000',[[579,902,35.37,33.56],[470,1105,35.20,33.27],[430,1208,35.14,33.12],[747,1054,35.59,33.36],[681,926,35.58,33.54]])
traced('lebanon-security-zone','lebanon2000',[[438,1198],[466,1187],[487,1183],[511,1190],[530,1187],[554,1168],[576,1154],[592,1132],[606,1105],[615,1077],[633,1056],[650,1048],[672,1039],[688,1013],[697,984],[700,951],[710,922],[726,891],[746,880],[741,914],[730,949],[730,974],[749,984],[772,990],[793,991],[804,984],[811,1005],[827,1022],[834,1048],[809,1065],[770,1075],[741,1098],[722,1127],[704,1112],[688,1090],[680,1127],[668,1150],[667,1186],[651,1222],[621,1248],[597,1254],[575,1240],[545,1220],[517,1224],[488,1231],[465,1227],[444,1228],[417,1233]],ne['Lebanon'])
# Hicham el-Achkar historical cartography reproduced in JHU SAIS seminar (2016), citing USMC Solley (1987).
projections['lebanon-jhu']=georef('lebanon-jhu',[[1049,230,35.501,33.895],[945,506,35.371,33.561],[818,753,35.196,33.270],[1024,669,35.483,33.378],[1283,563,35.843,33.501],[1096,530,35.584,33.542]])
leb_east=[[1267,432],[1290,449],[1320,465],[1342,495],[1348,514],[1348,550],[1343,579],[1330,608],[1315,627],[1269,653],[1450,1100],[500,1100],[500,220]]
traced('lebanon-sep1982','lebanon-jhu',[[1021,220],[1068,218],[1070,239],[1108,248],[1114,275],[1108,289],[1168,301],[1200,299],[1214,319],[1237,339],[1259,369],[1260,413],*leb_east],ne['Lebanon'])
traced('lebanon-sep29-1982','lebanon-jhu',[[1028,313],[1045,294],[1064,287],[1106,287],[1168,301],[1200,299],[1214,319],[1237,339],[1259,369],[1260,413],*leb_east],ne['Lebanon'])
traced('lebanon-awali1983','lebanon-jhu',[[956,484],[980,493],[1015,507],[1045,497],[1080,493],[1103,478],[1127,474],[1144,460],[1163,441],[1177,397],[1203,377],[1216,378],[1235,399],[1256,418],*leb_east],ne['Lebanon'])
leb_south=[[804,840],[824,849],[843,867],[864,874],[881,877],[898,872],[919,869],[937,851],[960,850],[980,842],[1002,842],[1022,843],[1024,807],[1012,785],[996,766],[989,744],[991,724],[1022,721],[1042,710],[1053,688],[1054,673],[1051,615],[1057,598],[1070,586]]
leb_finish=[[1121,598],[1153,593],[1175,589],[1184,584],[1193,585],[1203,599],[1225,607],[1236,628],[1242,643],[1269,653],[1450,1100],[500,1100],[500,840]]
traced('lebanon-zone1985','lebanon-jhu',leb_south+[[1072,558],[1065,552],[1049,564],[1042,561],[1036,551],[1027,552],[1023,536],[1016,515],[1015,507],[1045,497],[1080,493],[1103,478],[1116,479],[1113,489],[1105,517],[1118,529],[1124,577]]+leb_finish,ne['Lebanon'])
traced('lebanon-zone1999','lebanon-jhu',leb_south+[[1092,580],[1109,586]]+leb_finish,ne['Lebanon'])
# Preserve small ABC enclaves/holes; do not treat Area A as Israeli civil administration.
a=read('abc.json')['features']
for label,key in [('Area C','area-c'),('Area B','area-b'),('Area H2','hebron-h2')]:
 base[key]=clean(unary_union([shape(f['geometry']) for f in a if f['properties']['LandClassificationValue_English']==label]).intersection(wb).difference(ej))
# Natural reserves have Area B status under the Wye/Sharm arrangements.
res=unary_union([shape(f['geometry']) for f in a if f['properties']['LandClassificationValue_English']=='Natural Reserves'])
base['area-b']=clean(base['area-b'].union(res.intersection(wb)).difference(base['area-c']))

# Extract the actual military-presence vector path from OCHA PDF; register it against OCHA's Gaza outline.
def paths(drawing):
 rings=[];current=[]
 for item in drawing['items']:
  if item[0]=='re':
   r=item[1];rings.append([[r.x0,r.y0],[r.x1,r.y0],[r.x1,r.y1],[r.x0,r.y1]]);continue
  if item[0] not in ['l','c']:continue
  start=tuple(item[1]);end=tuple(item[-1])
  if current and np.linalg.norm(np.array(current[-1])-start)>0.01:rings.append(current);current=[]
  if not current:current.append(start)
  if item[0]=='l':current.append(end)
  else:
   ps=np.array([tuple(x) for x in item[1:]])
   for t in np.linspace(0,1,9)[1:]:current.append(((1-t)**3*ps[0]+3*(1-t)**2*t*ps[1]+3*(1-t)*t*t*ps[2]+t**3*ps[3]).tolist())
 if current:rings.append(current)
 return [r for r in rings if len(r)>=3]
d=fitz.open(CACHE/'gaza2025.pdf');ds=d[0].get_drawings();outline=max(paths(ds[263]),key=lambda x:Polygon(x).area);military=paths(ds[1591]);q=np.array(outline)
# UTM 36N, fit the independently matching Gaza boundary (not approximate city centroids).
to=Transformer.from_crs(4326,32636,always_xy=True).transform;back=Transformer.from_crs(32636,4326,always_xy=True).transform
utm=transform(to,gaza);target=utm.boundary;bounds=utm.bounds;qb=Polygon(outline).bounds
m=np.array([[(bounds[2]-bounds[0])/(qb[2]-qb[0]),0],[0,-(bounds[3]-bounds[1])/(qb[3]-qb[1])],[bounds[0]-qb[0]*(bounds[2]-bounds[0])/(qb[2]-qb[0]),bounds[3]+qb[1]*(bounds[3]-bounds[1])/(qb[3]-qb[1])]])
samples=np.array([Polygon(outline).exterior.interpolate(t,normalized=True).coords[0] for t in np.linspace(0,1,700,endpoint=False)]);x=np.c_[samples,np.ones(len(samples))]
for _ in range(80):
 projected=x@m;dest=np.array([nearest_points(Point(v),target)[1].coords[0] for v in projected]);m=np.linalg.lstsq(x,dest,rcond=None)[0]
residual=np.linalg.norm(x@m-dest,axis=1);fits['gaza-ocha2025']={'utmMatrix':m.tolist(),'rmsMeters':float(np.sqrt(np.mean(residual**2))),'p95Meters':float(np.percentile(residual,95)),'method':'affine ICP of OCHA PDF Gaza boundary against OCHA COD-AB Gaza boundary; 700 uniformly sampled boundary points'}
polys=[]
for ring in military:
 arr=np.c_[np.array(ring),np.ones(len(ring))]@m;polys.append(transform(back,clean(Polygon(arr))))
base['gaza-yellow-line2025']=clean(unary_union(polys).intersection(gaza))
# Source validity is dated; do not project a late-2025 tactical map backwards into 2023.
for key in ['west-bank','area-c','area-b','hebron-h2']:
 base[key]=clean(base[key].difference(base['latrun']))
for k,g in base.items():
 if g.is_empty:raise ValueError('Empty geometry '+k)
 (OUT/(k+'.geojson')).write_text(json.dumps(mapping(clean(g)),separators=(',',':')),encoding='utf8')
(CACHE/'traces.json').write_text(json.dumps({'georeferencing':fits,'traces':traces},indent=2),encoding='utf8')
geod=Geod(ellps='WGS84')
for k in base:print(k,round(sum(abs(geod.geometry_area_perimeter(g)[0]) for g in parts(base[k]))/1e6,1))
print('gaza fit',fits['gaza-ocha2025'])
