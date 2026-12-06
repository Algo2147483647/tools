"""Convert external polygon data into the atlas's independent coast references."""
import json,math,collections
from pathlib import Path
import numpy as np
from shapely.geometry import shape,Polygon,MultiPolygon,Point,LineString
from shapely import STRtree,make_valid
from shapely.ops import unary_union

def polygon_parts(g):
    return [g] if g.geom_type=='Polygon' else [p for c in getattr(g,'geoms',[]) for p in polygon_parts(c)]
def position(x):
    i=int(math.floor(x+1e-9));f=x-i
    return {'segment':i,'fraction':0 if abs(f)<1e-8 else f}
class TerritoryConverter:
    def __init__(self,basemap):
        self.basemap=Path(basemap).resolve()
        self.index=json.loads((basemap/'coast-index.json').read_text())
        raw=json.loads((basemap/'coastline.geojson').read_text())
        self.keys=[];self.coords=[]
        for key,info in self.index['lines'].items():
            g=raw['features'][info['feature']]['geometry'];c=g['coordinates'] if g['type']=='LineString' else g['coordinates'][info['part']]
            if len(c)<2 or LineString(c).length==0:continue
            self.keys.append(key);self.coords.append(c)
        self.edge_lines=[];self.edge_addresses=[];self.exact={}
        for k,c in enumerate(self.coords):
            for i,(a,b) in enumerate(zip(c,c[1:])):
                if a==b:continue
                self.edge_lines.append(LineString([a,b]));self.edge_addresses.append((k,i))
                self.exact[(tuple(a),tuple(b))]=(k,float(i),float(i+1));self.exact[(tuple(b),tuple(a))]=(k,float(i+1),float(i))
        self.edge_tree=STRtree(self.edge_lines)
        # Polygonize the coast in the longitude window used by planar imports.
        from shapely.geometry import box
        from shapely.ops import polygonize
        from shapely.geometry.polygon import orient
        frame=box(-180,-90,180,90)
        cells=polygonize(unary_union([frame.boundary,*[LineString(c) for c in self.coords]]))
        self.land=[]
        for cell in cells:
            ring=list(orient(cell,sign=1).exterior.coords)
            votes=[self.exact.get((a,b)) for a,b in zip(ring,ring[1:])]
            if sum(1 if v[2]>v[1] else -1 for v in votes if v)>0:self.land.append(cell)
        self.land_tree=STRtree(self.land)
        self.cell_cache={}
        self.land_edges={}
        from shapely import prepare
        for land in self.land:prepare(land)
    def address(self,a,b):
        hit=self.exact.get((tuple(a),tuple(b)))
        if hit:return hit
        mid=Point((a[0]+b[0])/2,(a[1]+b[1])/2)
        for k in self.edge_tree.query(mid.buffer(1e-9)):
            s=self.edge_lines[k]
            if s.distance(Point(a))<1e-8 and s.distance(Point(b))<1e-8:
                line,i=self.edge_addresses[k];return line,i+s.project(Point(a),normalized=True),i+s.project(Point(b),normalized=True)
    def encode(self,g):
        counts=collections.Counter()
        def ring(r):
            points=list(r.coords);edges=[self.address(a,b) for a,b in zip(points,points[1:])]
            # Rotate at an inland/coast junction, not an arbitrary sampled vertex.
            start=next((i for i in range(len(edges)) if (edges[i] is None)!=(edges[i-1] is None)),0)
            points=points[:-1];points=points[start:]+points[:start];points.append(points[0]);edges=edges[start:]+edges[:start]
            runs=[];i=0
            while i<len(edges):
                edge=edges[i];j=i+1
                if edge:
                    k,x,y=edge;n=len(self.coords[k])-1;closed=self.index['lines'][self.keys[k]]['closed'];forward=y>x;length=abs(y-x)
                    while j<len(edges) and edges[j] and edges[j][0]==k:
                        _,a,b=edges[j]
                        zero_gap=False
                        if abs(a-round(a))<1e-8 and abs(y-round(y))<1e-8:
                            lo,hi=sorted([round(a),round(y)]);zero_gap=all(p==self.coords[k][lo] for p in self.coords[k][lo:hi+1])
                        joined=abs(a-y)<1e-7 or closed and abs(abs(a-y)-n)<1e-7 or zero_gap
                        if not joined or (b>a)!=forward:break
                        length+=abs(b-a)+(abs(a-y) if zero_gap else 0);y=b;j+=1
                    if closed and abs(length-n)<1e-7:
                        ref={'type':'coast','lineId':self.keys[k],'whole':True,'direction':'forward' if forward else 'reverse'}
                    else:
                        ref={'type':'coast','lineId':self.keys[k],'from':position(x),'to':position(y),'direction':'forward' if forward else 'reverse'}
                        if (forward and y<x) or (not forward and y>x):ref['wrap']=True
                    runs.append(ref);counts['coastReferences']+=1
                else:
                    while j<len(edges) and edges[j] is None:j+=1
                    runs.append({'type':'boundary','coordinates':points[i:j+1]});counts['inlandChains']+=1
                i=j
            if any(p['type']=='coast' for p in runs):
                for part in runs:
                    if part['type']=='boundary':part['interiorCoordinates']=part.pop('coordinates')[1:-1]
            return runs
        doc={'type':'TerritoryGeometry','schemaVersion':1,'basemap':{'file':'../basemap/coast-index.json','version':self.index['version']},'polygons':[{'outer':ring(p.exterior),'holes':[ring(h) for h in p.interiors if Polygon(h).area>=1e-16]} for p in polygon_parts(g) if p.area>=1e-16]}
        return doc,dict(counts)
    def validate_document(self,document):
        from geometry_io import resolve_coast_geometry
        # Encoding fractional endpoints can collapse floating-point slivers.
        # Remove only zero-area remnants, then validate the encoded round trip.
        source=self.basemap.parent/'geometries'/'validation.json'
        for attempt in range(4):
            decoded=resolve_coast_geometry(document,source)
            keep=[]
            for p,coords in zip(document['polygons'],decoded['coordinates']):
                if Polygon(coords[0]).area<1e-16:continue
                p['holes']=[h for h,c in zip(p['holes'],coords[1:]) if Polygon(c).area>=1e-16]
                keep.append(p)
            document['polygons']=keep
            geometry=shape(resolve_coast_geometry(document,source))
            if geometry.is_valid:return document
            document,_=self.encode(make_valid(geometry))
        raise ValueError('Territory reference round trip is invalid')
    def convert(self,g,tolerance=.12):
        from shapely.ops import polygonize, nearest_points
        from shapely import points as point_array, distance
        selected=[];cuts_count=0;cells_count=0
        originals=polygon_parts(g);original_tree=STRtree(originals)
        for li in self.land_tree.query(g.buffer(tolerance)):
            land=self.land[int(li)]
            if land.area<1e-14:continue
            source_parts=[originals[int(i)] for i in original_tree.query(land,predicate='intersects')]
            if not source_parts:continue
            covered=unary_union(source_parts)
            cache_key=(int(li),covered.wkb,tolerance)
            if cache_key in self.cell_cache:
                selected.extend(self.cell_cache[cache_key]);continue
            selection_start=len(selected)
            # Complete baseline islands are selected once, without old outlines.
            if land.area<20 and land.intersection(covered).area>=land.area*.8 and all(p.exterior.hausdorff_distance(land.exterior)<=min(tolerance,max(.00001,math.sqrt(p.area)*.08)) for p in source_parts):
                selected.append(land);self.cell_cache[cache_key]=[land];continue
            shore=LineString(land.exterior.coords);cuts=[]
            if int(li) not in self.land_edges:
                coords=list(land.exterior.coords);segments=[LineString([a,b]) for a,b in zip(coords,coords[1:]) if a!=b];self.land_edges[int(li)]=(segments,STRtree(segments))
            shore_segments,shore_tree=self.land_edges[int(li)]
            for polygon in source_parts:
                box_points=list(polygon.minimum_rotated_rectangle.exterior.coords)
                width=min(math.dist(a,b) for a,b in zip(box_points,box_points[1:]))
                tol=min(tolerance,max(1e-9,math.sqrt(polygon.area)*.08),width*.2)
                for ring in [polygon.exterior,*polygon.interiors]:
                    original=list(ring.coords);vertices=[]
                    for a,b in zip(original,original[1:]):
                        vertices.extend([a,((a[0]+b[0])/2,(a[1]+b[1])/2)])
                    pts=point_array(vertices)
                    distances=distance(pts,shore)
                    inland=[float(d)>tol for d in distances]
                    if all(inland):cuts.append(LineString(original));continue
                    if not any(inland):continue
                    start=next(i for i in range(len(vertices)) if not inland[i])
                    vertices=vertices[start:]+vertices[:start];inland=inland[start:]+inland[:start]
                    i=1
                    while i<len(vertices):
                        if not inland[i]:i+=1;continue
                        j=i
                        while j<len(vertices) and inland[j]:j+=1
                        prev=(i-1)%len(vertices);following=j%len(vertices)
                        coords=[vertices[prev],*vertices[i:j],vertices[following]]
                        for endpoint in [0,-1]:
                            anchor=np.array(nearest_points(Point(coords[endpoint]),shore)[1].coords[0])
                            # A nearest point can be a convex shore vertex. A
                            # tangent extension may stay on land; explicitly
                            # terminate outside so the cut nodes the coast.
                            candidates=[anchor+np.array([math.cos(a),math.sin(a)])*1e-6 for a in np.arange(0,2*math.pi,math.pi/8)]
                            outside=[q for q in candidates if not land.covers(Point(q))]
                            if not outside:
                                # A very narrow inlet can lie between all sampled
                                # directions. An exact baseline vertex already
                                # provides a robust node without an extension.
                                if tuple(anchor) not in shore.coords:raise ValueError('Unresolved coast junction')
                                coords[endpoint]=tuple(anchor);continue
                            coords[endpoint]=tuple(max(outside,key=lambda q:shore_segments[int(shore_tree.nearest(Point(q)))].distance(Point(q))))
                        compact=[]
                        for point in coords:
                            while len(compact)>1 and abs((compact[-1][0]-compact[-2][0])*(point[1]-compact[-1][1])-(compact[-1][1]-compact[-2][1])*(point[0]-compact[-1][0]))<1e-13:
                                compact.pop()
                            compact.append(point)
                        cuts.append(LineString(compact));i=j+1
            network=unary_union([land.boundary,*cuts]);pieces=list(polygonize(network)) if cuts else [land]
            for cell in pieces:
                if not land.covers(cell.representative_point()):continue
                overlap=cell.intersection(covered).area
                if overlap>cell.area*.5:selected.append(cell)
            self.cell_cache[cache_key]=selected[selection_start:]
            cuts_count+=len(cuts);cells_count+=len(pieces)
        result=unary_union(selected) if selected else MultiPolygon([])
        doc,stats=self.encode(result);stats.update(inlandCuts=cuts_count,candidateCells=cells_count,polygons=len(polygon_parts(result)))
        return self.validate_document(doc),stats,result
