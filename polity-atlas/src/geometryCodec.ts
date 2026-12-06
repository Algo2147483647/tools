import type { Geometry } from './domain';
export type PackedGeometry = { type: Geometry['type']; coordinates: Float64Array; rings: Uint32Array; polygons: Uint32Array };
export function packGeometry(g: Geometry): PackedGeometry {
  const polygons = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  const rings = polygons.flat();
  const coordinates = new Float64Array(rings.reduce((n, r) => n + r.length * 2, 0));
  let i = 0;
  for (const ring of rings) for (const p of ring) { coordinates[i++] = p[0]; coordinates[i++] = p[1]; }
  return { type: g.type, coordinates, rings: Uint32Array.from(rings.map(r => r.length)), polygons: Uint32Array.from(polygons.map(p => p.length)) };
}
export function unpackGeometry(p: PackedGeometry): Geometry {
  let point = 0, ring = 0;
  const polygons = Array.from(p.polygons, length => Array.from({ length }, () =>
    Array.from({ length: p.rings[ring++] }, () => [p.coordinates[point++], p.coordinates[point++]])));
  return p.type === 'Polygon' ? { type: 'Polygon', coordinates: polygons[0] } : { type: 'MultiPolygon', coordinates: polygons };
}
export const packedBytes = (p: PackedGeometry) => p.coordinates.byteLength + p.rings.byteLength + p.polygons.byteLength;
