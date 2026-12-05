import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FeatureCollection, Polygon, MultiPolygon, LineString, MultiLineString, Position } from 'geojson';
import config from '../src/map-lod.json';

type Geometry = Polygon | MultiPolygon | LineString | MultiLineString;
const read = (name: string) => JSON.parse(readFileSync(new URL(`../public/basemap/${name}`, import.meta.url), 'utf8'));
const paths = (g: Geometry): Position[][] => g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : g.type === 'LineString' ? [g.coordinates] : g.coordinates;
const load = (level: string) => ['land', 'coastline'].map(name => read(`${name}-${level}.geojson`) as FeatureCollection<Geometry>);
const count = (maps: FeatureCollection<Geometry>[]) => maps.reduce((n, map) => n + map.features.reduce((s, f) => s + paths(f.geometry).reduce((v, p) => v + p.length, 0), 0), 0);
const key = (p: Position) => `${p[0] === -180 ? 180 : p[0]},${p[1]}`;
const edge = (a: Position, b: Position) => [key(a), key(b)].sort().join('|');

describe('Generated coastline budgets', () => {
  const report = read('lod-stats.json');
  for (const [level, parent] of [['medium', 'fine']] as const) {
    it(`${level} retains one quarter of ${parent} and matches its metadata`, () => {
      const maps = load(level), total = count(maps), previous = count(load(parent));
      expect(Math.abs(total / previous - 0.25)).toBeLessThan(0.005);
      expect(report.levels[level].totalPoints).toBe(total);
      expect(report.levels[level].errorEstimateMeters).toBe(config[`${level}ToleranceMeters`]);
      expect(report.levels[level].errorEstimateMeters).toBe(Math.ceil(config[`${parent}ToleranceMeters`] + report.levels[level].simplifyIntervalMeters));
      expect(report.levels[level].errorEstimateMeters).toBeGreaterThan(config[`${parent}ToleranceMeters`]);
    });
    it(`${level} has closed land rings and no orphan coastline edges`, () => {
      const [land, coast] = load(level), edges = new Set<string>();
      for (const f of land.features) for (const ring of paths(f.geometry)) {
        expect(ring.length).toBeGreaterThanOrEqual(4);
        expect(ring[0]).toEqual(ring.at(-1));
        for (const p of ring) expect(p.every(Number.isFinite)).toBe(true);
        for (let i = 1; i < ring.length; i++) edges.add(edge(ring[i - 1], ring[i]));
      }
      for (const f of coast.features) for (const line of paths(f.geometry)) {
        expect(line.length).toBeGreaterThanOrEqual(2);
        for (let i = 1; i < line.length; i++) expect(edges.has(edge(line[i - 1], line[i]))).toBe(true);
      }
    });
  }
});
