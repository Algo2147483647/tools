import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FeatureCollection, Polygon, MultiPolygon, LineString, MultiLineString, Position } from 'geojson';
import config from '../src/map-lod.json';

type Geometry = Polygon | MultiPolygon | LineString | MultiLineString;
const read = (name: string) => JSON.parse(readFileSync(new URL(`../public/basemap/${name}`, import.meta.url), 'utf8'));
const paths = (g: Geometry): Position[][] => g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : g.type === 'LineString' ? [g.coordinates] : g.coordinates;
const load = (level: string) => ['coastline'].map(name => read(`${name}-${level}.geojson`) as FeatureCollection<Geometry>);
const count = (maps: FeatureCollection<Geometry>[]) => maps.reduce((n, map) => n + map.features.reduce((s, f) => s + paths(f.geometry).reduce((v, p) => v + p.length, 0), 0), 0);
const key = (p: Position) => `${p[0] === -180 ? 180 : p[0]},${p[1]}`;

describe('Generated coastline levels', () => {
  const report = read('lod-stats.json');
  for (const level of ['10km', '5km', '2km', '1km', '0.5km'] as const) {
    it(`${level} matches its generated metadata`, () => {
      expect(report.levels[level].totalPoints).toBe(count(load(level)));
      expect(report.levels[level].toleranceMeters).toBe(config.tolerancesMeters[level]);
    });
    it(`${level} has balanced coastline endpoints`, () => {
      const [coast] = load(level);
      const balance = new Map<string, number>();
      for (const f of coast.features) for (const line of paths(f.geometry)) {
        for (const [p, n] of [[line[0],1],[line.at(-1)!, -1]] as const)
          balance.set(key(p), (balance.get(key(p)) ?? 0) + n);
      }
      expect([...balance.values()].every(n => n === 0)).toBe(true);
    });
  }
});
