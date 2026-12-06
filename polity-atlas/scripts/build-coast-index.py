from pathlib import Path
import json,hashlib,collections
ROOT=Path(__file__).resolve().parents[1]
def build():
 b=ROOT/'public/basemap';raw=(b/'coastline.geojson').read_bytes();source=json.loads(raw);lines={};points=collections.defaultdict(list)
 for fi,f in enumerate(source['features']):
  g=f['geometry'];ls=[g['coordinates']] if g['type']=='LineString' else g['coordinates']
  for li,line in enumerate(ls):
   key=f'coast-{fi}-{li}';lines[key]={'feature':fi,'part':li,'closed':line[0]==line[-1],'length':len(line)}
   for i,p in enumerate(line):points[tuple(p)].append((key,i))
 levels={}
 for level in ['10km','5km','2km','1km','0.5km']:
  result=collections.defaultdict(list)
  for f in json.loads((b/f'coastline-{level}.geojson').read_text())['features']:
   g=f['geometry'];ls=[g['coordinates']] if g['type']=='LineString' else g['coordinates']
   for line in ls:
    candidates=set(k for k,i in points[tuple(line[0])])
    for p in line[1:]:candidates.intersection_update(k for k,i in points[tuple(p)])
    if not candidates:raise ValueError('Simplified coast is not a subsequence of an original line')
    key=sorted(candidates)[0];indices=[next(i for k,i in points[tuple(p)] if k==key) for p in line]
    if lines[key]['closed'] and line[0]==line[-1]:
     indices=sorted(set(indices));indices=[i for i in indices if i<lines[key]['length']-1];indices.append(indices[0]+lines[key]['length']-1)
    else:
     if sum(a>b for a,b in zip(indices,indices[1:]))>len(indices)/2:indices.reverse()
     if lines[key]['closed']:
      n=lines[key]['length']-1;indices=[indices[0]]+[i for i in indices[1:]]
      for i in range(1,len(indices)):
       while indices[i]<indices[i-1]:indices[i]+=n
     assert indices==sorted(indices),(key,level)
    result[key].append(indices)
  levels[level]=dict(result)
 manifest={'schemaVersion':1,'version':hashlib.sha256(raw).hexdigest(),'file':'coastline.geojson','lodVersion':hashlib.sha256(json.dumps(levels,sort_keys=True).encode()).hexdigest(),'lines':lines,'levels':levels}
 (b/'coast-index.json').write_text(json.dumps(manifest,separators=(',',':')))
 print('Coast index:',len(lines),'lines; original coordinates unchanged')
if __name__=='__main__':build()

