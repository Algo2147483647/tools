import { packedBytes, type PackedGeometry } from './geometryCodec';
import { TERRITORY_ALGORITHM, type TerritoryLevel } from './territoryLod';
export type StoredTerritory = { key: string; version: string; hash: string; level: TerritoryLevel; packed: PackedGeometry; bytes: number; used: number };
const LIMIT = 200 * 1024 * 1024;
let database: Promise<IDBDatabase> | undefined;
function open() {
  return database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('polity-atlas-territories', 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore('geometry', { keyPath: 'key' }); s.createIndex('used', 'used'); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); database = undefined; }; resolve(r.result); };
    r.onerror = () => { database = undefined; reject(r.error); };
  });
}
export const territoryCacheKey = (hash: string, level: TerritoryLevel) => `${TERRITORY_ALGORITHM}:${hash}:${level}`;
export async function readTerritory(hash: string, level: TerritoryLevel): Promise<PackedGeometry | undefined> {
  try {
    const db = await open();
    return await new Promise((resolve) => {
      const tx = db.transaction('geometry', 'readwrite'), s = tx.objectStore('geometry');
      const r = s.get(territoryCacheKey(hash, level)); let packed: PackedGeometry | undefined;
      r.onsuccess = () => { const entry = r.result as StoredTerritory | undefined;
        if (entry?.version === TERRITORY_ALGORITHM) { packed = entry.packed; s.put({ ...entry, used: Date.now() }); }
      };
      tx.oncomplete = () => resolve(packed); tx.onerror = tx.onabort = () => resolve(undefined);
    });
  } catch { return undefined; }
}
export async function writeTerritory(hash: string, level: TerritoryLevel, packed: PackedGeometry) {
  if (level === 'original' || packedBytes(packed) > LIMIT) return false;
  try {
    const db = await open();
    return await new Promise<boolean>(resolve => {
      const tx = db.transaction('geometry', 'readwrite'), s = tx.objectStore('geometry');
      s.put({ key: territoryCacheKey(hash, level), hash, version: TERRITORY_ALGORITHM, level, packed, bytes: packedBytes(packed), used: Date.now() } satisfies StoredTerritory);
      // Cursor traversal keeps only keys and byte counts in memory, not all geometries.
      const entries: { key: IDBValidKey; bytes: number }[] = []; let total = 0;
      const c = s.index('used').openCursor();
      c.onsuccess = () => {
        const cursor = c.result;
        if (cursor) {
          const v = cursor.value as StoredTerritory;
          if (v.version !== TERRITORY_ALGORITHM) cursor.delete();
          else { entries.push({ key: cursor.primaryKey, bytes: v.bytes }); total += v.bytes; }
          cursor.continue();
        } else for (const e of entries) { if (total <= LIMIT) break; s.delete(e.key); total -= e.bytes; }
      };
      tx.oncomplete = () => resolve(true); tx.onerror = tx.onabort = () => resolve(false);
    });
  } catch { return false; }
}
