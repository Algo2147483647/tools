import { useLayoutEffect, useState } from 'react';
import type { RegionReference } from './domain';
import { loadTerritoryAsset } from './territoryClient';
import { RegionLoader } from './regionLoader';
export function resolveGeometryPath(reference:string,datasetURL:string){
 const url=new URL(reference,datasetURL);if(!['http:','https:'].includes(url.protocol)||url.origin!==new URL(datasetURL).origin)throw new Error('Geometry must use a same-origin relative path');return url.href;
}
export function useResolvedRegions(references:RegionReference[], enabled: ReadonlySet<string>){
 const [, refresh] = useState(0);
 const [loader] = useState(() => new RegionLoader(loadTerritoryAsset, () => refresh(n => n + 1)));
 useLayoutEffect(() => { loader.update(references, enabled); }, [loader, references, enabled]);
 useLayoutEffect(() => () => loader.dispose(), [loader]);
 return loader.snapshot();
}

