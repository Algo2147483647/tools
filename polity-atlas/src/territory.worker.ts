import { loadTerritorySource } from './territorySources';
import { buildTerritoryPlan } from './territoryGeometry';
import { loadSimplifier, prepareTerritoryNow } from './territoryPrepare';
import { packGeometry, packedBytes, type PackedGeometry } from './geometryCodec';
import { readTerritory, writeTerritory } from './territoryStore';
import type { TerritoryRequest, TerritoryResponse } from './territoryProtocol';

const scope = self as unknown as { onmessage: ((e: MessageEvent<TerritoryRequest>) => void) | null; postMessage: (r: TerritoryResponse, transfer?: Transferable[]) => void };
const queue: Extract<TerritoryRequest,{type:'prepare'}>[] = [];
const cancelled = new Set<number>();
let running = false, active: number | undefined;
const cache = new Map<string, PackedGeometry>();
let bytes = 0;
function remember(key: string, packed: PackedGeometry) {
 cache.set(key, packed); bytes += packedBytes(packed);
 while (bytes > 32 * 1024 * 1024 && cache.size) {
  const first = cache.keys().next().value!; bytes -= packedBytes(cache.get(first)!); cache.delete(first);
 }
}
async function drain() {
 if (running) return;
 running = true;
 while (queue.length) {
  const request = queue.shift()!; active = request.id;
  try {
   const loaded = await loadTerritorySource(request.url);
   if (cancelled.has(request.id)) continue;
   const hash = loaded.asset.hash + ':' + (loaded.asset.hasCoast ? request.level : 'original');
   const key = hash + ':' + request.level;
   let packed = cache.get(key);
   if (packed) { cache.delete(key); cache.set(key, packed); }
   if (!packed) packed = await Promise.race([readTerritory(hash, request.level), new Promise<undefined>(resolve => setTimeout(resolve, 20))]);
   if (cancelled.has(request.id)) continue;
   const start = performance.now();
   if (!packed) {
    const engine = request.level === 'original' ? undefined : await loadSimplifier();
    if (cancelled.has(request.id)) continue;
    const plan = buildTerritoryPlan(loaded.document, loaded.source, loaded.asset.hasCoast ? request.level : 'original');
    packed = packGeometry(prepareTerritoryNow(plan, request.level, engine).geometry);
    void writeTerritory(hash, request.level, packed);
   }
   if (!cache.has(key)) remember(key, packed);
   // Yield so cancellation messages can supersede completed synchronous work.
   await new Promise(resolve => setTimeout(resolve, 0));
   if (cancelled.has(request.id)) continue;
   const copy = { ...packed, coordinates: packed.coordinates.slice(), rings: packed.rings.slice(), polygons: packed.polygons.slice() };
   scope.postMessage({id:request.id,asset:loaded.asset,level:request.level,packed:copy,computeMs:performance.now()-start}, [copy.coordinates.buffer,copy.rings.buffer,copy.polygons.buffer]);
  } catch (error) {
   if (!cancelled.has(request.id)) scope.postMessage({id:request.id,error:String(error)});
  } finally { cancelled.delete(request.id); active = undefined; }
 }
 running = false;
}
scope.onmessage = ({data}) => {
 if (data.type === 'cancel') {
  const index = queue.findIndex(r => r.id === data.id);
  if (index >= 0) queue.splice(index,1);
  if (active === data.id) cancelled.add(data.id);
 } else { queue.push(data); void drain(); }
};
