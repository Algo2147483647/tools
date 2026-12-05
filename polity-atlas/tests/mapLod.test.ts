import { describe, expect, it } from 'vitest';
import { fineErrorPixels, selectMapLod, type MapLod } from '../src/mapLod';
import config from '../src/map-lod.json';

const mediumScale = config.fineToleranceMeters / config.mediumToleranceMeters;
const enter = [config.fineEnterPixels * mediumScale, config.originalEnterPixels];
const exit = [config.fineExitPixels * mediumScale, config.originalExitPixels];

describe('Coastline levels', () => {
  it('visits all three levels in order when zooming in and out', () => {
    let level: MapLod = 'medium';
    const zoomIn = [enter[0] / 2, (enter[0] + enter[1]) / 2, enter[1] * 2].map(error => level = selectMapLod(error, level));
    expect(zoomIn).toEqual(['medium', 'fine', 'original']);
    const zoomOut = [(exit[0] + exit[1]) / 2, exit[0] / 2].map(error => level = selectMapLod(error, level));
    expect(zoomOut).toEqual(['fine', 'medium']);
  });

  it('keeps the previous level within each transition buffer', () => {
    for (const [error, lower, upper] of [
      [(enter[0] + exit[0]) / 2, 'medium', 'fine'],
      [(enter[1] + exit[1]) / 2, 'fine', 'original'],
    ] as const) {
      expect(selectMapLod(error, lower)).toBe(lower);
      expect(selectMapLod(error, upper)).toBe(upper);
    }
  });

  it('scales projected error with viewport size and camera distance', () => {
    expect(fineErrorPixels(6, 1200, 42)).toBeCloseTo(2 * fineErrorPixels(6, 600, 42));
    expect(fineErrorPixels(6, 600, 42)).toBeLessThan(fineErrorPixels(3, 600, 42));
    expect(selectMapLod(fineErrorPixels(1.25, 600, 42), 'medium')).toBe('fine');
    expect(selectMapLod(fineErrorPixels(1.25, 1800, 42), 'medium')).toBe('original');
  });
});
