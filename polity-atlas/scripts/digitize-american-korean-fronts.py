"""Independent dated observations traced from USMA Korea map 14.

No old US dataset or Cliopatria geometry is read by this reconstruction.
Pixel coordinates refer to the recorded 1500 x 971 preview, with original
5100 x 3300 source and preview checksums retained in the audit.
"""
import json,hashlib
from pathlib import Path
import numpy as np
from pyproj import Transformer
from shapely import make_valid
from shapely.geometry import shape,Polygon,MultiPolygon,box,mapping,Point
from shapely.ops import unary_union,transform
from PIL import Image
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

import argparse
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--stage',type=Path,required=True)
parser.add_argument('--cache',type=Path,required=True)
args=parser.parse_args()
ROOT=args.stage.resolve()
CACHE=args.cache.resolve()
source=ROOT/'audit/usma-korea-19501124.jpg'
preview=ROOT/'audit/usma-korea-19501124-preview.png'
for path,digest in [(source,'540d349cf241bdc32e21f89ccd0bbdf4171f0aeaf03c5440eb4c12d8f8488f5d'),(CACHE/'ne-populated-places.geojson','9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b')]:
 if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise ValueError('Pinned source changed: '+str(path))
if Image.open(preview).size!=(1500,971):raise ValueError('Wrong preview coordinate frame')
places=json.loads((CACHE/'ne-populated-places.geojson').read_text(encoding='utf8'))['features']
def town(name):return next(f['geometry']['coordinates'] for f in places if f['properties'].get('ADM0NAME') in ['North Korea','South Korea'] and f['properties']['NAME']==name)
# Town marker centers, not the left edges of their text labels.
gcps=[('Sinuiju',350,410),('Pyongyang',542,612),('Hamhung',793,446),('Wonsan',786,581),('Chongju',468,486),('Seoul',727,881),('Sariwon',540,704),('Kaesong',660,806),('Chongjin',1105,88)]
forward=Transformer.from_crs(4326,5179,always_xy=True)
inverse=Transformer.from_crs(5179,4326,always_xy=True)
X=np.array([[x,y,1] for _,x,y in gcps]);Y=np.array([forward.transform(*town(name)) for name,_,_ in gcps])
matrix=np.linalg.lstsq(X,Y,rcond=None)[0]
residual=np.linalg.norm(X@matrix-Y,axis=1)
loo=[]
for i in range(len(gcps)):
 keep=np.arange(len(gcps))!=i
 fit=np.linalg.lstsq(X[keep],Y[keep],rcond=None)[0]
 loo.append(float(np.linalg.norm(X[i]@fit-Y[i])))
assert max(loo)<6000,('georeference exceeds atlas-scale acceptance',loo)
def geographic(x,y):
 a,b=np.array([x,y,1])@matrix
 return inverse.transform(float(a),float(b))

fronts={
 '1950-11-06':[(500,513),(516,489),(530,476),(551,471),(572,468),(591,481),(613,485),(639,474),(665,466),(688,457),(716,442),(739,418),(761,394),(782,374),(802,360),(808,344),(819,326),(834,302),(849,278),(868,263),(891,256),(920,253),(949,244),(975,243),(1008,243),(1040,237),(1068,229),(1090,223),(1110,226),(1116,238)],
 '1950-11-24':[(500,497),(498,482),(503,466),(515,457),(534,452),(556,448),(572,448),(593,456),(614,464),(630,468),(647,467),(660,458),(674,441),(687,429),(703,423),(722,419),(734,413),(740,404),(740,383),(740,360),(742,345),(746,338),(756,323),(776,312),(798,299),(819,284),(835,270),(850,251),(860,236),(864,220),(865,200),(869,185),(879,173),(892,164),(916,156),(948,150),(981,145),(1000,140),(1019,131),(1036,120),(1054,107),(1071,94),(1088,81),(1095,76)],
}
countries=json.loads((CACHE/'ne-countries.geojson').read_text(encoding='utf8'))['features']
korea=make_valid(unary_union([shape(f['geometry']) for f in countries if f['properties']['ADMIN'] in ['North Korea','South Korea']])).intersection(box(120,38,135,45))
features=[]
for day,line in fronts.items():
 # Closure is offshore except the documented northeastern map-frame cutoff
 # on Nov 24. No territory beyond that source frame is inferred.
 pixels=[(200,line[0][1]),*line,(1270,line[-1][1]),(1270,930),(200,930)]
 geo=make_valid(Polygon([geographic(x,y) for x,y in pixels])).intersection(korea)
 assert geo.is_valid and geo.covers(Point(town('Pyongyang')))
 assert not geo.covers(Point(town('Seoul')))
 if day=='1950-11-06':assert not geo.covers(Point(town('Chongjin')))
 features.append({'type':'Feature','properties':{
  'id':'korea-un-command-'+day,'start':day,'end':'1950-11-07' if day.endswith('06') else '1950-11-25','controlType':'military',
  'basis':'USMA Korea14 dated front; independently traced and georeferenced; north of the prewar 38th parallel only. US-led UN Command occupation, not annexation or exclusive US troop presence.',
  'precision':'Single-day generalized observation; no interpolation. Positional uncertainty several km. November 24 northeastern footprint clipped to the source map frame; guerrilla pockets unresolved.',
 },'geometry':mapping(geo)})
 fig,ax=plt.subplots(figsize=(15,9.71));ax.imshow(Image.open(preview),extent=[0,1500,971,0])
 xx,yy=zip(*line);ax.plot(xx,yy,color='#00ee44',linewidth=1.3,marker='.',markersize=3,label='Digitized dated front')
 ax.scatter(X[:,0],X[:,1],marker='+',s=35,color='magenta',label='Georeference control points');ax.legend(loc='lower left');ax.set_xlim(190,1285);ax.set_ylim(910,60);ax.set_title(day+' — independent trace audit');fig.tight_layout();fig.savefig(ROOT/f'audit/korea-trace-{day}.png',dpi=120);plt.close(fig)
metadata={
 'mapURL':'https://dhc.westpoint.edu/wp-content/uploads/sites/6/2025/04/Korea14-01.jpg',
 'authorityURL':'https://history.state.gov/historicaldocuments/frus1950v07/d715',
 'projection':'EPSG:5179; affine pixel-to-projected fit',
 'sourceSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),
 'previewSHA256':hashlib.sha256(preview.read_bytes()).hexdigest(),
 'townsSHA256':hashlib.sha256((CACHE/'ne-populated-places.geojson').read_bytes()).hexdigest(),
 'controlPoints':[dict(name=n,pixel=[x,y],longitudeLatitude=town(n),residualMeters=float(r),leaveOneOutMeters=e) for (n,x,y),r,e in zip(gcps,residual,loo)],
 'rootMeanSquareMeters':float(np.sqrt(np.mean(residual**2))),
 'affineMatrix':matrix.tolist(),
 'datedFrontPixels':fronts,
 'limits':['single-day snapshots only','northeast map-frame cutoff on November 24','no South Korean sovereign territory reassigned','combined UN Command occupation, not exclusive US Army footprint','source does not delineate internal resistance pockets'],
}
(ROOT/'audit/korean-front-georeference.json').write_text(json.dumps(metadata,indent=2),encoding='utf8')
(ROOT/'audit/independent-fronts.json').write_text(json.dumps({'type':'FeatureCollection','metadata':metadata,'features':features},indent=2),encoding='utf8')
print(json.dumps({'snapshots':len(features),'rmsMeters':metadata['rootMeanSquareMeters'],'maxLeaveOneOutMeters':max(loo)}))
