"""Restore source vertices where a proposed DP simplification breaks topology."""
import json, sys
from pathlib import Path
import numpy as np
from shapely import STRtree, linestrings
from shapely.geometry import Polygon
from shapely.validation import explain_validity
import re
from pyproj import Geod

base = Path(__file__).resolve().parents[1] / 'public/basemap'
geod = Geod(ellps='WGS84')
def paths(g):
    c=g['coordinates']
    if g['type']=='LineString': return [c]
    if g['type']=='MultiPolygon': return [r for polygon in c for r in polygon]
    return c
def key(p): return (180 if abs(p[0])==180 else p[0],p[1])
def prepare(level):
    sources=[json.loads((base/(name+'.geojson')).read_bytes()) for name in ('coastline',)]
    groups=[]; keep=set()
    for name,data in zip(('coastline',),sources):
        trial=json.loads((base/(name+'-'+level+'.geojson')).read_bytes())
        keep.update(key(p) for f in trial['features'] for r in paths(f['geometry']) for p in r)
        groups.append([r for f in data['features'] for r in paths(f['geometry'])])
    originals=groups[0]; nc=len(groups[0])
    for r in originals:
        keep.update([key(r[0]),key(r[-1])])
    # Use the same retained coordinates on both sides of every shared edge.
    # A closed ring retains its starting point as well as its direction.
    while True:
        result=[]; extra=set(); coords=[]; owners=[]
        for i,r in enumerate(originals):
            inds=[j for j,p in enumerate(r) if key(p) in keep]
            pts=[r[j] for j in inds]
            result.append(pts)
            if i<nc:
                for a,b in zip(inds,inds[1:]):
                    if r[a]!=r[b]:
                        coords.append([r[a],r[b]]); owners.append((i,a,b))
            if r[0]==r[-1] and (len(set(map(tuple,pts)))<3 or (i<nc and geod.polygon_area_perimeter(*zip(*pts))[0]<=0)):
                # Seed a non-collinear triangle instead of restoring an entire island.
                x,y=r[0]; tip=max(r,key=lambda p:(p[0]-x)**2+(p[1]-y)**2)
                far=max(r,key=lambda p:abs((tip[0]-x)*(p[1]-y)-(tip[1]-y)*(p[0]-x)))
                anchors={key(tip),key(far)}-keep
                extra.update(anchors or set(map(key,r)))
        # Non-adjacent touches, overlaps and crossings introduced by a chord.
        seg=linestrings(np.asarray(coords));tree=STRtree(seg)
        for start in range(0,len(seg),8000):
            aa,bb=tree.query(seg[start:start+8000],predicate='intersects')
            for a,b in zip(aa+start,bb):
                if a>=b:continue
                u,v=coords[a];w,z=coords[b]
                if u==w or u==z or v==w or v==z:
                    shared=u if u==w or u==z else v
                    q=v if shared==u else u; t=z if shared==w else w
                    x,y=q[0]-shared[0],q[1]-shared[1]; h,k=t[0]-shared[0],t[1]-shared[1]
                    if x*k!=y*h or x*h+y*k<=0:continue
                for e in (a,b):
                    i,j,k=owners[e];extra.update(map(key,originals[i][j:k+1]))
        extra-=keep
        if not extra:break
        keep.update(extra)
    for r,pts in zip(originals,result):r[:]=pts
    # Directed endpoint graph must decompose into complete CCW cycles.
    lines=groups[0]; begins={key(r[0]):i for i,r in enumerate(lines)}
    assert len(begins)==len(lines) and set(begins)=={key(r[-1]) for r in lines}
    seen=set();cycles=0
    for i in range(nc):
        if i in seen:continue
        first=i;ring=[]
        while i not in seen:
            seen.add(i);r=lines[i];ring.extend(r if not ring else r[1:]);i=begins[key(r[-1])]
        assert i==first and geod.polygon_area_perimeter(*zip(*ring))[0]>0
        cycles+=1
    for name,data in zip(('coastline',),sources):
        (base/(name+'-'+level+'.geojson')).write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
    print(json.dumps(dict(cycles=cycles,totalPoints=sum(map(len,result)),coastPoints=sum(map(len,lines)))))
prepare(sys.argv[1])
