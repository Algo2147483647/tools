import initGeos from 'geos-wasm';
import { geojsonToGeosGeom, geosGeomToGeojson } from 'geos-wasm/helpers';
import type { Geometry } from './domain';
import { sphericalGeometry } from './geo';
import { territoryLevels, territoryTolerance, type TerritoryLevel } from './territoryLod';

let engine: ReturnType<typeof initGeos> | undefined;

// An invertible equirectangular transform keeps the complete polygon topology.
// Metre tolerance is an estimate; wide/polar and antimeridian shapes use originals.
export async function simplifyTerritory(source: Geometry, requested: TerritoryLevel) {
  const start = performance.now();
  const polygons = source.type === 'Polygon' ? [source.coordinates] : source.coordinates;
  let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90, crosses = false;
  for (const p of polygons) for (const ring of p) for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i]; minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
    if (i && Math.abs(lon - ring[i - 1][0]) > 180) crosses = true;
  }
  const finish = (geometry: Geometry, actual: TerritoryLevel, reason = '') => ({ geometry: sphericalGeometry(geometry), actual, reason, computeMs: performance.now() - start });
  if (requested === 'original') return finish(source, 'original');
  if (crosses || maxLon - minLon > 180 || Math.max(Math.abs(minLat), Math.abs(maxLat)) > 80)
    return finish(source, 'original', 'Wide, polar or antimeridian geometry');
  const sx = 6371000 * Math.PI / 180 * Math.cos((minLat + maxLat) / 2 * Math.PI / 180), sy = 6371000 * Math.PI / 180;
  const transform = (g: Geometry, inverse = false): Geometry => {
    const ring = (r: number[][]) => r.map(([x, y]) => inverse ? [x / sx, y / sy] : [x * sx, y * sy]);
    return g.type === 'Polygon' ? { type: 'Polygon', coordinates: g.coordinates.map(ring) }
      : { type: 'MultiPolygon', coordinates: g.coordinates.map(p => p.map(ring)) };
  };
  const geos = await (engine ??= initGeos());
  let input = 0;
  try {
    input = geojsonToGeosGeom(transform(source), geos);
    if (!input || geos.GEOSisValid(input) !== 1) return finish(source, 'original', 'Source geometry is invalid; kept unchanged');
    for (const level of territoryLevels.slice(territoryLevels.indexOf(requested), -1)) {
      const result = geos.GEOSTopologyPreserveSimplify(input, territoryTolerance[level]);
      if (!result) continue;
      try {
        if (geos.GEOSisValid(result) !== 1) continue;
        const restored = transform(geosGeomToGeojson(result, geos) as Geometry, true);
        const check = geojsonToGeosGeom(restored, geos);
        try { if (check && geos.GEOSisValid(check) === 1) return finish(restored, level); }
        finally { if (check) geos.GEOSGeom_destroy(check); }
      } finally { geos.GEOSGeom_destroy(result); }
    }
    return finish(source, 'original', 'Simplified geometry failed validation');
  } catch {
    return finish(source, 'original', 'Simplification failed; kept original');
  } finally { if (input) geos.GEOSGeom_destroy(input); }
}
