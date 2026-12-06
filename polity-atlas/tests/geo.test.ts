import { describe, it, expect } from 'vitest';
import { geoContains } from 'd3-geo';
import { sphericalGeometry, lonLatToVector, vectorToLonLat, regionsAt } from '../src/geo';
import type { Geometry, Region } from '../src/domain';

describe('Spherical geometry', () => {
  it('normalizes both winding conventions without flipping the occupied side', () => {
    const ring = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
    for (const r of [ring, [...ring].reverse()]) {
      const g = sphericalGeometry({ type: 'Polygon', coordinates: [r] });
      expect(geoContains(g, [5, 5])).toBe(true);
      expect(geoContains(g, [100, 0])).toBe(false);
    }
  });
  it('handles antimeridian without filling the opposite hemisphere', () => {
    const g = sphericalGeometry({ type: 'Polygon', coordinates: [[[170, -10], [-170, -10], [-170, 10], [170, 10], [170, -10]]] });
    expect(geoContains(g, [179, 0])).toBe(true);
    expect(geoContains(g, [-179, 0])).toBe(true);
    expect(geoContains(g, [0, 0])).toBe(false);
  });
  it('preserves holes and separate islands', () => {
    const g: Geometry = { type: 'MultiPolygon', coordinates: [
      [[[0, 0], [20, 0], [20, 20], [0, 20], [0, 0]], [[5, 5], [5, 15], [15, 15], [15, 5], [5, 5]]],
      [[[30, 0], [40, 0], [40, 10], [30, 10], [30, 0]]],
    ] };
    expect(geoContains(sphericalGeometry(g), [10, 10])).toBe(false);
    expect(geoContains(sphericalGeometry(g), [2, 2])).toBe(true);
    expect(geoContains(sphericalGeometry(g), [35, 5])).toBe(true);
  });
  it('preserves polar caps', () => {
    const g = sphericalGeometry({ type: 'Polygon', coordinates: [[[-180, 80], [-90, 80], [0, 80], [90, 80], [180, 80], [-180, 80]]] });
    expect(geoContains(g, [0, 90])).toBe(true);
    expect(geoContains(g, [0, 0])).toBe(false);
  });
  it('round trips globe positions and returns all overlapping polities', () => {
    for (const [lon, lat] of [[0, 0], [120, 35], [-179, -65], [90, 89]]) {
      const [x, y, z] = lonLatToVector(lon, lat), result = vectorToLonLat({ x, y, z });
      expect(result[0]).toBeCloseTo(lon); expect(result[1]).toBeCloseTo(lat);
    }
    const r: Region = { geometryAt:()=>r.territory.geometry, asset: {url:'https://example.test/g.json',hash:'test',hasCoast:false}, key: 'a', polityId: 'a', color: '#ffffff', territory: { id: 'x', period: { start: { year: 1 }, end: null }, controlType: 'contested', geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] } } };
    expect(regionsAt([r, { ...r, key: 'b', polityId: 'b' }], [5, 5])).toHaveLength(2);
  });
});
