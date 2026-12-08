"""Independent reconstruction from identified historical maps (external cache).

No published polity geometries or Cliopatria/CShapes data are read.
Usage: python scripts/prepare-germany-territories.py CACHE
"""
from pathlib import Path
import sys, json, re, hashlib
import numpy as np
import cv2, fitz
from pyproj import Transformer
from shapely.geometry import Polygon, MultiPolygon, shape, mapping, box, Point
from shapely.ops import unary_union, transform
from shapely import make_valid

C = Path(sys.argv[1]).resolve()
OUT = C / 'prepared'; OUT.mkdir(exist_ok=True)
AUDIT = {}

def parts(g):
    return [g] if g.geom_type == 'Polygon' else [p for x in getattr(g, 'geoms', []) for p in parts(x)]

def clean(g):
    return unary_union(parts(make_valid(g)))

def save(name, g):
    g = clean(g)
    (OUT / (name + '.geojson')).write_text(json.dumps(mapping(g)), encoding='utf8')
    return g

def register(name, points, projection='EPSG:3035', quadratic=False):
    """Measured map control points: pixel x/y followed by longitude/latitude."""
    a = np.asarray(points, float)
    forward = Transformer.from_crs(4326, projection, always_xy=True)
    inverse = Transformer.from_crs(projection, 4326, always_xy=True)
    def features(x, y):
        x, y = np.asarray(x)/1000, np.asarray(y)/1000
        return np.stack([x, y, np.ones_like(x), x*x, x*y, y*y] if quadratic else [x, y, np.ones_like(x)], axis=-1)
    target = np.column_stack(forward.transform(a[:, 2], a[:, 3]))
    coeff = np.linalg.lstsq(features(a[:, 0], a[:, 1]), target, rcond=None)[0]
    residual = np.linalg.norm(features(a[:, 0], a[:, 1]) @ coeff-target, axis=1)
    AUDIT[name] = {'controls': points, 'projection': projection, 'quadratic': quadratic,
                   'rmsMetres': float(np.sqrt(np.mean(residual**2))), 'maxMetres': float(max(residual))}
    print(name, 'RMS metres', round(AUDIT[name]['rmsMetres']), flush=True)
    def convert(x, y, z=None):
        xy = features(x, y) @ coeff
        return inverse.transform(xy[..., 0], xy[..., 1])
    return convert

EXPANSION_CONTROLS = [
    [407,213,13.405,52.52],[294,108,10.122,54.323],[280,220,9.733,52.375],
    [328,385,11.077,49.453],[345,456,11.582,48.135],[512,451,16.373,48.208],
    [444,352,14.438,50.075],[677,231,21.012,52.23],[636,350,19.945,50.064],
    [536,296,17.038,51.108],[379,24,12.568,55.676],[657,84,20.51,54.71],
    [261,420,9.182,48.775],[202,269,7.466,51.514],[209,432,7.752,48.584],
    [421,297,13.737,51.05],[248,178,8.802,53.079],[607,489,19.04,47.498]]

def vector_paths(page, wanted, y_limit):
    polygons=[]
    for drawing in page.get_drawings():
        if drawing['fill'] is None or drawing['rect'].y0 >= y_limit: continue
        color=tuple(round(v*255) for v in drawing['fill'])
        if min(sum((a-b)**2 for a,b in zip(color,c)) for c in wanted)>12:continue
        rings=[]; ring=[]
        for item in drawing['items']:
            op=item[0]
            if op=='re':
                r=item[1];rings.append([(r.x0,r.y0),(r.x1,r.y0),(r.x1,r.y1),(r.x0,r.y1)]);continue
            if op not in ('l','c'):continue
            start=tuple(item[1])
            if ring and np.linalg.norm(np.array(ring[-1])-start)>.05:
                if len(ring)>=3:rings.append(ring)
                ring=[]
            if not ring:ring=[start]
            if op=='l':ring.append(tuple(item[2]))
            else:
                p0,p1,p2,p3=map(np.array,item[1:])
                ring.extend([tuple((1-t)**3*p0+3*(1-t)**2*t*p1+3*(1-t)*t*t*p2+t**3*p3) for t in np.linspace(0,1,9)[1:]])
        if len(ring)>=3:rings.append(ring)
        for r in rings:
            g=clean(Polygon(r))
            if g.area>1:polygons.append(g)
    return clean(unary_union(polygons))

def expansion():
    svg=fitz.open(C/'expansion.svg');pdf=fitz.open('pdf',svg.convert_to_pdf())
    reg=register('ghdi-expansion', EXPANSION_CONTROLS, quadratic=True)
    colors={'reich1933':[(101,177,218),(170,255,255)],'saar':[(80,239,234)],
            'austria':[(197,159,202)],'sudetenland':[(165,221,111)],
            'bohemia-moravia':[(244,128,125)],'memel':[(252,181,63)],'slovak-protective-zone':[(254,233,85)]}
    return {key:save(key, transform(reg, vector_paths(pdf[0], c, 600))) for key,c in colors.items()}

ATLAS_CONTROLS = {
9:[[391,465,13.405,52.52],[530,468,21.012,52.23],[171,557,2.352,48.857],
   [139,471,-.128,51.507],[355,240,10.752,59.914],[366,786,12.496,41.903],
   [449,596,16.373,48.208],[618,894,23.728,37.984],[734,779,28.978,41.008],
   [791,312,37.618,55.752],[823,484,36.23,49.993],[651,219,30.335,59.934],
   [565.5,224.5,24.938,60.17],[469.5,264,18.069,59.329],[738,610.5,30.723,46.483],
   [297,675,9.19,45.464],[266,628,7.447,46.948],[203,731,5.37,43.297],
   [503,617,19.04,47.498],[537.5,694,20.448,44.787],[606,750,23.322,42.698]],
77:[[530,469,13.405,52.52],[779,475,21.012,52.23],[134,631,2.352,48.857],
    [379,665,9.182,48.775],[530,618,13.377,49.748],[554,703,14.286,48.306],
    [441,632,11.077,49.453],[535,555,13.737,51.05],[513,295,12.568,55.676],
    [416,405,9.994,53.551],[382,433,8.802,53.079],[306,541,6.96,50.938],
    [646,476,16.925,52.407],[751,597,19.945,50.064],[441,850,10.991,45.438],
    [365,847,9.19,45.464],[348,907,8.946,44.405],[446,913,11.343,44.494],
    [622,840,15.982,45.815],[719,931,18.414,43.856],[719,733,19.04,47.498],
    [751,351,20.51,54.71],[847,216,24.105,56.949],[850,324,23.904,54.899]]}

def atlas():
    doc=fitz.open(C/'atlas.pdf'); sift=cv2.SIFT_create(nfeatures=10000)
    refs={}; results={}; match_audit={}
    projection='+proj=aeqd +lat_0=52.52 +lon_0=13.405 +datum=WGS84 +units=m'
    for num in [9,77]:
        pix=doc[num].get_pixmap(matrix=fitz.Matrix(1.5,1.5))
        rgb=np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width,3).copy()
        k,d=sift.detectAndCompute(cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY),None)
        reg=register(f'atlas-reference-{num}',ATLAS_CONTROLS[num],projection,True)
        refs[num]=(rgb,k,d,reg)
    for page in range(9,98,2):
        refnum=9 if page<77 else 77
        ref,kref,dref,reg=refs[refnum]
        pix=doc[page].get_pixmap(matrix=fitz.Matrix(1.5,1.5))
        rgb=np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width,3).copy()
        k,d=sift.detectAndCompute(cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY),None)
        pairs=cv2.BFMatcher().knnMatch(d,dref,k=2)
        good=[m for m,n in pairs if m.distance<.7*n.distance and 120<k[m.queryIdx].pt[1]<990 and 120<kref[m.trainIdx].pt[1]<990]
        a=np.float32([k[m.queryIdx].pt for m in good]); b=np.float32([kref[m.trainIdx].pt for m in good])
        h,inliers=cv2.findHomography(a,b,cv2.RANSAC,3)
        if h is None or inliers.sum()<25:raise ValueError(f'Poor registration page {page}: {len(good)} matches')
        aligned=cv2.warpPerspective(rgb,h,(ref.shape[1],ref.shape[0]),borderValue=(255,255,255))
        # Pink = previously Allied; dark red = newly gained. Both are removed.
        rr,gg,bb=np.moveaxis(aligned.astype(np.int16),-1,0)
        mask=((rr-gg>12)&(rr-bb>9)&(rr>70)).astype(np.uint8)*255
        mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
        contours,hierarchy=cv2.findContours(mask,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
        poly=[]
        for ci,cnt in enumerate(contours):
            if hierarchy[0][ci][3]>=0:continue
            if cv2.contourArea(cnt)<15:continue
            cnt=cv2.approxPolyDP(cnt,.65,True).reshape(-1,2)
            holes=[]; child=hierarchy[0][ci][2]
            while child>=0:
                ring=contours[child]
                # Small white city symbols/arrows are not territorial enclaves.
                if cv2.contourArea(ring)>180:
                    ring=cv2.approxPolyDP(ring,.65,True).reshape(-1,2)
                    if len(ring)>=3:holes.append(ring)
                child=hierarchy[0][child][0]
            if len(cnt)>=3:poly.append(Polygon(cnt,holes))
        frame=box(25,135,ref.shape[1]-12,985 if refnum==9 else 1000)
        allied=clean(unary_union(poly)).intersection(frame)
        save(f'allied-{page}',transform(reg,allied.segmentize(4)))
        # A polynomial map transform curves straight image edges. Densify them
        # before transforming, otherwise four corners leave spurious wedges.
        save(f'frame-{page}',transform(reg,frame.segmentize(4)))
        # Overlay retained for visual comparison, not shipped as a project asset.
        cv2.drawContours(aligned,contours,-1,(0,255,0),1)
        cv2.imwrite(str(C/f'qa-atlas-{page}.jpg'),cv2.cvtColor(aligned,cv2.COLOR_RGB2BGR))
        match_audit[page]={'referencePageIndex':refnum,'inliers':int(inliers.sum()),'matches':len(good),'homography':h.tolist()}
        results[page]=allied
    AUDIT['atlasImageRegistration']=match_audit
    return results

EUROPE_CONTROLS = [[389,389,13.405,52.52],[336,364,9.994,53.551],
 [218,481,2.352,48.857],[507,397,21.012,52.23],[435,493,16.373,48.208],
 [374,635,12.496,41.903],[631,652,28.978,41.008],[766,303,37.618,55.752],
 [874,481,44.516,48.708],[658,534,30.723,46.483],[622,243,28.332,57.819],
 [652,180,30.335,59.934],[552,715,23.728,37.984],[543,614,23.322,42.698],
 [499,570,20.448,44.787],[428,549,15.982,45.815],[462,198,18.069,59.329],
 [347,180,10.752,59.914],[568,172,24.938,60.17],[178,414,-.128,51.507],
 [124,666,-3.704,40.417],[500,330,20.51,54.71],[289,431,6.96,50.938]]

def europe1941():
    # Chromium renders the SVG's nested clip paths correctly; MuPDF does not.
    rgb=cv2.cvtColor(cv2.imread(str(C/'europe1941-render.png')),cv2.COLOR_BGR2RGB)
    assert rgb.shape[:2]==(1728,1920)
    reg=register('ghdi-europe1941',EUROPE_CONTROLS,quadratic=True)
    results={}
    for key,color in {'annexed1941':(244,128,125),'occupied1941':(255,189,189),'axis-allies1941':(254,233,85),'italian1941':(252,181,63)}.items():
        diff=np.max(np.abs(rgb.astype(np.int16)-np.array(color)),axis=2)
        mask=(diff<10).astype(np.uint8)*255
        mask[:525,1555:]=0;mask[1580:,:]=0
        mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
        contours,_=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
        rings=[cv2.approxPolyDP(x,.6,True).reshape(-1,2)/2 for x in contours if cv2.contourArea(x)>12]
        results[key]=save(key,transform(reg,clean(unary_union([clean(Polygon(r)) for r in rings if len(r)>2]))))
    return results

def campaigns():
    config=json.loads((Path(__file__).parent/'germany-reconstruction-maps.json').read_text(encoding='utf8'))
    for key,entry in config.items():
        reg=register(key,entry['controls'],quadratic=len(entry['controls'])>=8)
        if AUDIT[key]['rmsMetres']>16000:raise ValueError(f'Check control points: {key}')
        save(key,transform(reg,clean(Polygon(entry['polygon']))))
        AUDIT[key]['source']=entry['source'];AUDIT[key]['pixelTrace']=entry['polygon']
        from PIL import Image,ImageDraw
        im=Image.open(C/entry['source']).convert('RGB')
        if 'thumbnail' in entry:im.thumbnail(tuple(entry['thumbnail']))
        draw=ImageDraw.Draw(im);draw.line([tuple(p) for p in entry['polygon']+[entry['polygon'][0]]],fill='lime',width=2)
        for x,y,_,_ in entry['controls']:draw.ellipse((x-3,y-3,x+3,y+3),outline='blue',width=2)
        im.save(C/f'qa-{key}.png')

def greek_zones():
    config=json.loads((Path(__file__).parent/'germany-reconstruction-maps.json').read_text(encoding='utf8'))
    reg=register('greek-government-map1941',config['greek-northern-zone1941']['controls'],quadratic=True)
    rgb=cv2.cvtColor(cv2.imread(str(C/'greece1941.jpg')),cv2.COLOR_BGR2RGB).astype(np.int16)
    r,g,b=np.moveaxis(rgb,-1,0)
    mask=((r>95)&(r<190)&(r-g<15)&(g-b>5)&(g-b<45)).astype(np.uint8)*255
    mask[:265,:]=0;mask[:,:110]=0;mask[:,1070:]=0;mask[1320:,:450]=0;mask[1380:,:]=0
    mask=cv2.morphologyEx(mask,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    contours,_=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    rings=[cv2.approxPolyDP(c,.6,True).reshape(-1,2) for c in contours if cv2.contourArea(c)>500]
    geo=clean(unary_union([clean(Polygon(r)) for r in rings if len(r)>2]))
    save('greek-german-zones1941',transform(reg,geo))
    cv2.imwrite(str(C/'qa-greek-color-mask.png'),mask)

if __name__=='__main__':
    # Reproduce the thesis figure used by the explicit Italian-zone trace.
    thesis=fitz.open(C/'france-thesis.pdf')
    thesis[331].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(C/'france-1942.png')
    expansion(); europe1941(); campaigns(); greek_zones(); atlas()
    (C/'registration-audit.json').write_text(json.dumps(AUDIT,indent=2),encoding='utf8')
