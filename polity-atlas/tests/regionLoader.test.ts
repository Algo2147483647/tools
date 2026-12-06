import { expect, it, vi } from 'vitest';
import { RegionLoader } from '../src/regionLoader';
import type { RegionReference, Geometry } from '../src/domain';
import type { loadTerritoryAsset } from '../src/territoryClient';
type Loaded = Awaited<ReturnType<typeof loadTerritoryAsset>>;
function ref(id: string, polityId = 'p'): RegionReference {
 return { key: JSON.stringify([polityId,id]), polityId, color: '#123456', territory: {
  id, geometry: id, period: { start: { year: 1900 }, end: null }, controlType: 'direct',
 } } as RegionReference;
}
function fixture() {
 const pending: { resolve: (v: Loaded) => void; reject: (e: Error) => void; signal: AbortSignal }[] = [];
 const load = vi.fn((_url: string, signal: AbortSignal) => new Promise<Loaded>((resolve,reject) => pending.push({resolve,reject,signal})));
 const loader = new RegionLoader(load, vi.fn());
 const geometry: Geometry = { type: 'MultiPolygon', coordinates: [] };
 const finish = async (i: number, prepare = () => geometry) => {
  pending[i].resolve({asset: {url:'test',hash:'test',hasCoast:false}, get geometry(){return prepare();}, geometryAt: prepare});
  await Promise.resolve();
 };
 return {loader,load,pending,finish};
}
it('retains the complete old frame until every new region is prepared', async () => {
 const {loader,finish,load} = fixture();
 const [a,b,c,d,e] = ['a','b','c','d','e'].map(id=>ref(id));
 loader.update([a,b,c]); await finish(0); await finish(1); await finish(2);
 const old = loader.snapshot().regions;
 loader.update([a,b,d,e]);
 expect(loader.snapshot().regions).toBe(old);
 await finish(3);
 expect(loader.snapshot().regions).toBe(old);
 expect(loader.snapshot().pending).toBe(true);
 await finish(4);
 expect(loader.snapshot().regions.map(r=>r.key)).toEqual([a.key,b.key,d.key,e.key]);
 expect(loader.snapshot().regions[0]).toBe(old[0]);
 expect(loader.snapshot().pending).toBe(false);
 const committed = loader.snapshot();
 loader.update([{...a},{...b},{...d},{...e}]);
 expect(loader.snapshot()).toBe(committed);
 expect(load).toHaveBeenCalledTimes(5);
});
it('keeps pending loads and never commits an obsolete target', async () => {
 const {loader,finish,pending,load} = fixture();
 const a=ref('a'), d=ref('d'), e=ref('e');
 loader.update([a]); await finish(0);
 const old = loader.snapshot().regions;
 loader.update([d]); loader.update([{...d}]);
 expect(load).toHaveBeenCalledTimes(2);
 expect(pending[1].signal.aborted).toBe(false);
 loader.update([e]); await finish(1);
 expect(loader.snapshot().regions).toBe(old);
 expect(pending[1].signal.aborted).toBe(true);
 await finish(2);
 expect(loader.snapshot().regions.map(r=>r.key)).toEqual([e.key]);
});
it('retains the old frame on network or geometry preparation failure', async () => {
 const {loader,finish,pending} = fixture();
 loader.update([ref('a')]); await finish(0);
 const old=loader.snapshot().regions;
 loader.update([ref('b')]); pending[1].reject(new Error('network failed')); await Promise.resolve();
 expect(loader.snapshot().regions).toBe(old);
 expect(loader.snapshot().error).toContain('network failed');
 loader.update([ref('c')]); await finish(2,()=>{throw new Error('invalid geometry');});
 expect(loader.snapshot().regions).toBe(old);
 expect(loader.snapshot().error).toContain('invalid geometry');
});
it('immediately applies hiding and removal-only transitions', async () => {
 const {loader,finish}=fixture();
 const a=ref('a','p'), b=ref('b','q'), c=ref('c','q');
 loader.update([a,b]); await finish(0); await finish(1);
 loader.update([c],new Set(['q']));
 expect(loader.snapshot().regions.map(r=>r.key)).toEqual([b.key]);
 await finish(2);
 expect(loader.snapshot().regions.map(r=>r.key)).toEqual([c.key]);
 loader.update([]);
 expect(loader.snapshot()).toEqual({regions:[],error:'',pending:false});
});
it('ignores disposed results and supports effect remount', async () => {
 const {loader,finish}=fixture();
 const a=ref('a');
 loader.update([a]); loader.dispose(); loader.update([a]);
 await finish(0); expect(loader.snapshot().regions).toEqual([]);
 await finish(1); expect(loader.snapshot().regions).toHaveLength(1);
});
