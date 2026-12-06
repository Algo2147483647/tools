import { describe, expect, it } from 'vitest';
import { packGeometry, unpackGeometry } from '../src/geometryCodec';
import { mapLevels } from '../src/mapLod';
import { territoryCacheKey } from '../src/territoryStore';
import { resolveGeometryPath } from '../src/geometryLoader';
import type { Geometry } from '../src/domain';

describe('Territory runtime geometry', () => {
  it('distinguishes all six shared levels in the territory cache', () => {
    expect(new Set(mapLevels.map(level => territoryCacheKey('asset', level))).size).toBe(6);
  });
  it('resolves paths relative to the data file, including subdirectory deployment', () => {
    expect(resolveGeometryPath('../geometries/a.geojson', 'https://example.org/atlas/data/p.json')).toBe('https://example.org/atlas/geometries/a.geojson');
    expect(() => resolveGeometryPath('https://other.org/a.json', 'https://example.org/data/p.json')).toThrow();
    expect(territoryCacheKey('a', '2km')).not.toBe(territoryCacheKey('b', '2km'));
    expect(territoryCacheKey('a', '2km')).not.toBe(territoryCacheKey('a', '0.5km'));
  });
  it('round-trips rings, islands and holes without coordinate changes', () => {
    const g: Geometry = { type: 'MultiPolygon', coordinates: [[[[0,0],[8,0],[8,8],[0,8],[0,0]], [[2,2],[2,3],[3,3],[3,2],[2,2]]], [[[9,9],[10,9],[10,10],[9,10],[9,9]]]] };
    expect(unpackGeometry(packGeometry(g))).toEqual(g);
  });
});
