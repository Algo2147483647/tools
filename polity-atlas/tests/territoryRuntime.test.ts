import { describe, expect, it } from 'vitest';
import { packGeometry, unpackGeometry } from '../src/geometryCodec';
import { selectTerritoryLevel, territoryLevels } from '../src/territoryLod';
import { territoryCacheKey } from '../src/territoryStore';
import { resolveGeometryPath } from '../src/geometryLoader';
import type { Geometry } from '../src/domain';

describe('Territory runtime geometry', () => {
  it('selects four levels and preserves transition hysteresis', () => {
    let level: typeof territoryLevels[number] = '10km';
    expect([0.0001, 0.0003, 0.002, 0.005].map(s => level = selectTerritoryLevel(s, level))).toEqual([...territoryLevels]);
    expect([0.002, 0.0005, 0.0001].map(s => level = selectTerritoryLevel(s, level))).toEqual(['0.5km', '2km', '10km']);
    expect(selectTerritoryLevel(1.75 / 2000, '2km')).toBe('2km');
    expect(selectTerritoryLevel(1.75 / 2000, '0.5km')).toBe('0.5km');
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
