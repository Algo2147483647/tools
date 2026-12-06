import { readFileSync } from 'node:fs';
import { resolvedDataset } from './resolvedDataset';
import { describe, expect, it } from 'vitest';
import initGeos from 'geos-wasm';
import { geojsonToGeosGeom } from 'geos-wasm/helpers';
import { simplifyTerritory } from '../src/territorySimplify';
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
  it('preserves valid mainland polygons and every island and hole at all derived levels', async () => {
    const source = resolvedDataset(JSON.parse(readFileSync('public/data/chinese-communist-polity.json', 'utf8'))).polities.flatMap(p => p.territories).find(t => t.id === 'mainland-1999-present')!.geometry;
    const before = packGeometry(source), geos = await initGeos();
    for (const level of territoryLevels.slice(0, 3)) {
      const result = await simplifyTerritory(source, level), after = packGeometry(result.geometry);
      expect(result.actual).toBe(level); expect(result.reason).toBe('');
      expect(after.polygons).toEqual(before.polygons);
      expect(after.coordinates.length).toBeLessThan(before.coordinates.length);
      const ptr = geojsonToGeosGeom(result.geometry, geos);
      try { expect(geos.GEOSisValid(ptr)).toBe(1); } finally { geos.GEOSGeom_destroy(ptr); }
    }
    expect(packGeometry(source)).toEqual(before);
  }, 30000);
  it('does not cache a false simplified result for invalid or antimeridian input', async () => {
    const invalid: Geometry = { type:'Polygon', coordinates:[[[0,0],[2,2],[0,2],[2,0],[0,0]]] };
    expect((await simplifyTerritory(invalid, '10km')).actual).toBe('original');
    const crossing: Geometry = { type:'Polygon', coordinates:[[[179,0],[-179,0],[-179,2],[179,2],[179,0]]] };
    expect((await simplifyTerritory(crossing, '10km')).actual).toBe('original');
  });
});
