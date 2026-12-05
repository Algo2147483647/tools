import { geoArea, geoContains } from 'd3-geo';
import type { Geometry, Region } from './domain';

// D3's small-area exterior convention is clockwise, unlike RFC 7946.
// Every polygon is normalized independently; holes retain opposite winding.
export function sphericalGeometry(geometry: Geometry): Geometry {
  const normalize = (coordinates: number[][][]) => {
    const p = { type: 'Polygon' as const, coordinates };
    return geoArea({ type: 'Polygon', coordinates: [coordinates[0]] }) > 2 * Math.PI
      ? coordinates.map(r => [...r].reverse()) : p.coordinates;
  };
  return geometry.type === 'Polygon'
    ? { type: 'Polygon', coordinates: normalize(geometry.coordinates) }
    : { type: 'MultiPolygon', coordinates: geometry.coordinates.map(normalize) };
}
export function regionsAt(regions: Region[], point: [number, number]) {
  return regions.filter(r => geoContains(sphericalGeometry(r.territory.geometry), point));
}
export function lonLatToVector(lon: number, lat: number): [number, number, number] {
  const a = lon * Math.PI / 180, b = lat * Math.PI / 180;
  return [Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a)];
}
export function vectorToLonLat(p: { x: number; y: number; z: number }): [number, number] {
  const r = Math.hypot(p.x, p.y, p.z);
  return [Math.atan2(-p.z, p.x) * 180 / Math.PI, Math.asin(Math.max(-1, Math.min(1, p.y / r))) * 180 / Math.PI];
}
