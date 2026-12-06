"""Resolve a territory geometry relative to its owning dataset file."""
import json
from functools import lru_cache
from pathlib import Path


def read_geometry(value, dataset_path):
    if not isinstance(value, str):
        return value
    source = (Path(dataset_path).parent / value).resolve()
    data = json.loads(source.read_text(encoding='utf8'))
    if data.get('type') != 'TerritoryGeometry':
        raise ValueError(f'Expected TerritoryGeometry: {source}')
    return resolve_coast_geometry(data, source)


def resolve_coast_geometry(document, source):
    index_path = (source.parent / document['basemap']['file']).resolve()
    index, coast = _baseline(str(index_path))
    if index['version'] != document['basemap']['version']:
        raise ValueError('Basemap version mismatch')
    def coastline(part):
        info = index['lines'][part['lineId']]
        g = coast['features'][info['feature']]['geometry']
        line = g['coordinates'] if g['type'] == 'LineString' else g['coordinates'][info['part']]
        if part.get('whole'):
            return line[::-1] if part['direction'] == 'reverse' else line
        n = len(line)-1
        a = part['from']['segment']+part['from']['fraction']
        b = part['to']['segment']+part['to']['fraction']
        reverse = part['direction'] == 'reverse'
        if reverse: a,b=b,a
        if part.get('wrap'): b+=n
        def point(x):
            if info['closed']: x%=n
            if x==n:return line[-1]
            i=int(x);f=x-i;p,q=line[i],line[i+1]
            return [p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])]
        pts=[point(a)]+[point(i) for i in range(int(a)+1,int(b)+1) if i<b]+[point(b)]
        return pts[::-1] if reverse else pts
    if document.get('schemaVersion')==2:
        starts,following,previous=_coast_links(str(index_path))
    def expand(r):
        if 'coordinates' in r:return [dict(type='boundary',coordinates=r['coordinates'])]
        def walk(a,b,back=False,full=False):
            k=a['lineId'];start=a;result=[]
            direction='reverse' if back else 'forward'
            for step in range(len(starts)+1):
                info=index['lines'][k];n=info['length']-1
                delta=b['segment']+b['fraction']-start['segment']-start['fraction']
                wrap=delta>0 if back else delta<0
                if k==b['lineId'] and (not full or step or info['closed']) and (info['closed'] or not wrap):
                    result.append({'type':'coast','lineId':k,'from':start,'to':b,'direction':direction,'wrap':wrap,'whole':full and info['closed']})
                    return result
                result.append({'type':'coast','lineId':k,'from':start,'to':dict(segment=0 if back else n,fraction=0),'direction':direction})
                k=(previous if back else following)[k]
                start=dict(segment=index['lines'][k]['length']-1 if back else 0,fraction=0)
            raise ValueError('Coast junctions are on different rings')
        if 'island' in r:
            a=dict(lineId=r['island'],segment=0,fraction=0)
            return walk(a,a,full=True)
        result=[];cuts=r['cuts']
        for i,c in enumerate(cuts):
            result.append(dict(type='boundary',interiorCoordinates=c['interior']))
            result.extend(walk(c['end'],cuts[(i+1)%len(cuts)]['start'],c.get('back',False)))
        return result
    def ring(parts):
        if isinstance(parts,dict):parts=expand(parts)
        coords=[coastline(p) if p['type']=='coast' else p.get('coordinates') for p in parts]
        for i,p in enumerate(parts):
            if p['type']=='boundary' and coords[i] is None:
                coords[i]=[coords[(i-1)%len(parts)][-1]]+p['interiorCoordinates']+[coords[(i+1)%len(parts)][0]]
        result=[]
        for points in coords:result.extend(points[1:] if result else points)
        result[-1]=result[0]
        return result
    return {'type':'MultiPolygon','coordinates':[[ring(p['outer'])]+[ring(h) for h in p['holes']] for p in document['polygons']]}

@lru_cache(maxsize=2)
def _baseline(filename):
    import hashlib
    path = Path(filename)
    index = json.loads(path.read_text(encoding='utf8'))
    raw = (path.parent / index['file']).read_bytes()
    if hashlib.sha256(raw).hexdigest() != index['version']:
        raise ValueError('Basemap source hash mismatch')
    return index, json.loads(raw)

@lru_cache(maxsize=2)
def _coast_links(filename):
    index,coast=_baseline(filename)
    starts={};ends={}
    def key(p):return (180 if p[0]==-180 else p[0],p[1])
    for k,info in index['lines'].items():
        g=coast['features'][info['feature']]['geometry']
        c=g['coordinates'] if g['type']=='LineString' else g['coordinates'][info['part']]
        starts[key(c[0])]=k;ends[k]=key(c[-1])
    following={k:starts[v] for k,v in ends.items()}
    return starts,following,{j:i for i,j in following.items()}
