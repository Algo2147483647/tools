import { useEffect, useMemo, useState } from 'react';
import type { MultiLineString } from 'geojson';
import type { Region } from './domain';
import { sphericalGeometry } from './geo';
import { geometryHash } from './geometryLoader';
import { requestTerritory, watchPersistence, persistenceProfile, type TerritoryResult } from './territoryClient';
import type { TerritoryLevel } from './territoryLod';

export function useTerritoryLayers(regions: Region[], selected: string, level: TerritoryLevel, invalidate: () => void) {
  const [results, setResults] = useState(new Map<string, TerritoryResult>());
  const [persistenceRevision, setPersistenceRevision] = useState(0);
  useEffect(() => watchPersistence(() => { setPersistenceRevision(n => n + 1); invalidate(); }), [invalidate]);
  useEffect(() => {
    const abort = new AbortController();
    for (const region of regions) {
      const geometry = region.territory.geometry, hash = geometryHash(geometry);
      requestTerritory(hash, geometry, level, abort.signal).then(result => {
        if (!abort.signal.aborted) { setResults(old => new Map(old).set(hash, result)); invalidate(); }
      }).catch(error => {
        if (!abort.signal.aborted) {
          setResults(old => new Map(old).set(hash, { geometry: sphericalGeometry(geometry), actual: 'original', source: 'fallback', computeMs: 0, readMs: 0, reason: String(error) })); invalidate();
        }
      });
    }
    return () => abort.abort();
  }, [regions, level, invalidate]);
  // Discard historical render references when the visible territory set changes.
  useEffect(() => { const hashes = new Set(regions.map(r => geometryHash(r.territory.geometry)));
    setResults(old => new Map([...old].filter(([hash]) => hashes.has(hash))));
  }, [regions]);
  return useMemo(() => {
    const profile: Record<string, unknown>[] = [];
    const layers = [...regions].sort((a, b) => Number(a.polityId === selected) - Number(b.polityId === selected)).map(r => {
      const result = results.get(geometryHash(r.territory.geometry));
      const geometry = result?.geometry ?? sphericalGeometry(r.territory.geometry);
      profile.push({ id: r.key, target: level, actual: result?.actual ?? 'original', source: result?.source ?? 'original', computeMs: result?.computeMs ?? 0, readMs: result?.readMs ?? 0, reason: result?.reason, persistence: result && persistenceProfile(geometryHash(r.territory.geometry), result.actual) });
      const lines: MultiLineString = { type: 'MultiLineString', coordinates: geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat() };
      return { ...r, geometry, lines };
    });
    return { layers, profile };
  }, [regions, selected, results, level, persistenceRevision]);
}
