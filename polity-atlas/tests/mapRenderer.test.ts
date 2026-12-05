import { describe, expect, it } from 'vitest';
import { geoPath, geoProjection } from 'd3-geo';
import { readFileSync } from 'node:fs';
import { capFeature, prepareBasemap, visibleFeatures, type MapFrame } from '../src/mapRenderer';

const frame: MapFrame = { width: 1280, height: 1200, dpr: 1, distance: 3.15, fov: 42, lon: 0, lat: 0, selected: '' };
const line = (a: number, b: number) => capFeature({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[a, 0], [b, 1]] } });

describe('Conservative coastline culling', () => {
  it('removes back-facing features while preserving lines straddling the horizon', () => {
    const features = [line(0, 1), line(175, 179), line(60, 85)];
    expect(visibleFeatures(features, frame).features).toEqual([features[0].feature, features[2].feature]);
  });
  it('handles the antimeridian without moving a feature to the opposite side', () => {
    const feature = line(179, -179);
    expect(visibleFeatures([feature], frame).features).toHaveLength(0);
    expect(visibleFeatures([feature], { ...frame, lon: 180 }).features).toHaveLength(1);
  });
  it('retains visible subpixel islands', () => {
    const feature = capFeature({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[0, 0], [0.0001, 0.0001]] } });
    expect(visibleFeatures([feature], frame).features).toHaveLength(1);
  });
  it('preserves the visible paths of the complete original map across views', () => {
    const read = (name: string) => JSON.parse(readFileSync(new URL(`../public/basemap/${name}.geojson`, import.meta.url), 'utf8'));
    const prepared = prepareBasemap({ land: read('land'), coast: read('coastline') });
    for (const [lon, lat, distance] of [[116, 40, 3.15], [180, 0, 1.25], [0, 89, 3.15], [-70, -80, 3.15]]) {
      const f = { ...frame, lon, lat, distance };
      const p = geoProjection((a, b) => { const c = Math.cos(b), k = (distance - 1) / (distance - c * Math.cos(a)); return [k * c * Math.sin(a), k * Math.sin(b)]; })
        .rotate([-lon, -lat, 0]).clipAngle(Math.acos(1 / distance) * 180 / Math.PI - 0.00001).scale(200);
      const path = geoPath(p);
      for (const features of [prepared.land, prepared.coast]) {
        const all = path({ type: 'FeatureCollection', features: features.map(f => f.feature) });
        expect(path(visibleFeatures(features, f))).toBe(all);
      }
    }
  });
});
