import { packGeometry, unpackGeometry, type PackedGeometry } from './geometryCodec';
import { simplifyTerritory } from './territorySimplify';
import { readTerritory, writeTerritory } from './territoryStore';
import type { TerritoryLevel } from './territoryLod';

let saveTimer: ReturnType<typeof setTimeout> | undefined;
const writes = new Map<string, { hash: string; level: TerritoryLevel; packed: PackedGeometry }>();
self.onmessage = async (event: MessageEvent<{ id: number; hash: string; level: TerritoryLevel; packed: PackedGeometry }>) => {
  const { id, hash, level, packed } = event.data;
  try {
    const start = performance.now();
    const hit = level !== 'original' ? await readTerritory(hash, level) : undefined;
    const readMs = performance.now() - start;
    if (hit) { self.postMessage({ id, packed: hit, actual: level, source: 'indexeddb', readMs, computeMs: 0 }); return; }
    const result = await simplifyTerritory(unpackGeometry(packed), level);
    const output = packGeometry(result.geometry);
    self.postMessage({ id, packed: output, actual: result.actual, reason: result.reason, source: 'computed', readMs, computeMs: result.computeMs });
    if (result.actual !== 'original' && !result.reason) {
      writes.set(hash, { hash, level: result.actual, packed: output });
      clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        const pending = [...writes.values()]; writes.clear();
        for (const w of pending) {
          const start = performance.now();
          const saved = await writeTerritory(w.hash, w.level, w.packed);
          self.postMessage({ type: 'persisted', hash: w.hash, level: w.level, saved, writeMs: performance.now() - start });
        }
      }, 600);
    }
  } catch (e) { self.postMessage({ id, error: e instanceof Error ? e.message : String(e) }); }
};
