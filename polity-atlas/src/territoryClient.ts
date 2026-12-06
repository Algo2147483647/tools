import { packGeometry, packedBytes, unpackGeometry } from './geometryCodec';
import type { Geometry } from './domain';
import { territoryCacheKey } from './territoryStore';
import type { TerritoryLevel } from './territoryLod';
export type TerritoryResult = { geometry: Geometry; actual: TerritoryLevel; source: string; computeMs: number; readMs: number; reason?: string };
type Job = { id: number; hash: string; level: TerritoryLevel; geometry: Geometry; signal: AbortSignal; resolve: (v: TerritoryResult) => void; reject: (e: Error) => void };
let worker: Worker | undefined, sequence = 0, active: Job | undefined;
const queue: Job[] = [], cache = new Map<string, { result: TerritoryResult; bytes: number }>();
const LIMIT = 64 * 1024 * 1024; let total = 0;
const persistence = new Map<string, { saved: boolean; writeMs: number }>();
const listeners = new Set<() => void>();
export function watchPersistence(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export const persistenceProfile = (hash: string, level: TerritoryLevel) => persistence.get(territoryCacheKey(hash, level));
function pump() {
  if (active) return;
  while (queue.length && queue[0].signal.aborted) queue.shift()!.reject(new DOMException('Cancelled', 'AbortError'));
  active = queue.shift(); if (!active) return;
  if (!worker) {
    worker = new Worker(new URL('./territory.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.type === 'persisted') {
        persistence.set(territoryCacheKey(data.hash, data.level), { saved: data.saved, writeMs: data.writeMs });
        if (persistence.size > 100) persistence.delete(persistence.keys().next().value!);
        for (const listener of listeners) listener(); return;
      }
      const job = active; if (!job || data.id !== job.id) return;
      active = undefined;
      if (data.error) job.reject(new Error(data.error));
      else {
        const result: TerritoryResult = { geometry: unpackGeometry(data.packed), actual: data.actual, source: data.source, computeMs: data.computeMs, readMs: data.readMs, reason: data.reason };
        // Nested render arrays require more memory than their compact coordinate storage.
        const bytes = packedBytes(data.packed) * 4, key = territoryCacheKey(job.hash, job.level);
        if (bytes <= LIMIT) {
          total -= cache.get(key)?.bytes ?? 0; cache.delete(key); cache.set(key, { result, bytes }); total += bytes;
          while (total > LIMIT) { const first = cache.keys().next().value!; total -= cache.get(first)!.bytes; cache.delete(first); }
        }
        if (job.signal.aborted) job.reject(new DOMException('Cancelled', 'AbortError')); else job.resolve(result);
      }
      pump();
    };
    worker.onerror = event => {
      active?.reject(new Error(event.message)); active = undefined; worker?.terminate(); worker = undefined; pump();
    };
  }
  const { id, hash, level, geometry } = active;
  const packed = packGeometry(geometry);
  worker.postMessage({ id, hash, level, packed }, [packed.coordinates.buffer, packed.rings.buffer, packed.polygons.buffer]);
}
export function requestTerritory(hash: string, geometry: Geometry, level: TerritoryLevel, signal: AbortSignal): Promise<TerritoryResult> {
  const key = territoryCacheKey(hash, level), hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return Promise.resolve({ ...hit.result, source: 'memory', computeMs: 0, readMs: 0 }); }
  return new Promise((resolve, reject) => {
    queue.push({ id: ++sequence, hash, level, geometry, signal, resolve, reject }); pump();
  });
}
