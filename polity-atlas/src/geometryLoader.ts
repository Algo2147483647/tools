import { useEffect, useState } from 'react';
import { geometrySchema, type Geometry, type Region, type RegionReference } from './domain';
import { packGeometry, packedBytes } from './geometryCodec';

const hashes = new WeakMap<Geometry, string>();
const loads = new Map<string, Promise<Geometry>>();
const cache = new Map<string, { geometry: Geometry; bytes: number }>();
let total = 0;
export function geometryHash(geometry: Geometry) {
  const hash = hashes.get(geometry); if (!hash) throw new Error('Geometry content has not been hashed'); return hash;
}
async function register(geometry: Geometry) {
  if (!hashes.has(geometry)) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(geometry)));
    hashes.set(geometry, Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join(''));
  }
  return geometry;
}
export function resolveGeometryPath(reference: string, datasetURL: string) {
  const url = new URL(reference, datasetURL);
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== new URL(datasetURL).origin)
    throw new Error('Geometry must use a same-origin relative path');
  return url.href;
}
export async function loadGeometry(reference: string | Geometry): Promise<Geometry> {
  if (typeof reference !== 'string') return register(reference);
  const hit = cache.get(reference);
  if (hit) { cache.delete(reference); cache.set(reference, hit); return hit.geometry; }
  if (loads.has(reference)) return loads.get(reference)!;
  const promise = (async () => {
    const response = await fetch(reference);
    if (!response.ok) throw new Error(`Geometry HTTP ${response.status}: ${reference}`);
    const raw = await response.json();
    if (raw.type === 'FeatureCollection' && raw.features?.length !== 1) throw new Error('A territory GeoJSON must contain exactly one feature');
    const geometry = geometrySchema.parse(raw.type === 'FeatureCollection' ? raw.features[0].geometry : raw.type === 'Feature' ? raw.geometry : raw);
    await register(geometry);
    const bytes = packedBytes(packGeometry(geometry)) * 4;
    if (bytes <= 64 * 1024 * 1024) {
      cache.set(reference, { geometry, bytes }); total += bytes;
      while (total > 64 * 1024 * 1024) { const key = cache.keys().next().value!; total -= cache.get(key)!.bytes; cache.delete(key); }
    }
    return geometry;
  })().finally(() => loads.delete(reference));
  loads.set(reference, promise); return promise;
}
export function useResolvedRegions(references: RegionReference[]) {
  const [state, setState] = useState<{ references: RegionReference[]; regions: Region[]; error: string }>({ references: [], regions: [], error: '' });
  useEffect(() => {
    let stale = false;
    Promise.all(references.map(async r => ({ ...r, territory: { ...r.territory, geometry: await loadGeometry(r.territory.geometry) } })))
      .then(regions => { if (!stale) setState({ references, regions, error: '' }); })
      .catch(e => { if (!stale) setState({ references, regions: [], error: String(e) }); });
    return () => { stale = true; };
  }, [references]);
  return state.references === references ? state : { references, regions: [], error: '' };
}
