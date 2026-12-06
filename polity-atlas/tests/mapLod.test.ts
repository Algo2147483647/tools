import { describe, expect, it } from 'vitest';
import { pixelsPerMeter, selectMapLod, type MapLod } from '../src/mapLod';

describe('Six coastline levels', () => {
  it('visits every level in both directions', () => {
    let level: MapLod = '10km';
    expect([0.0001, 0.0003, 0.0006, 0.0012, 0.003, 0.005].map(scale => level = selectMapLod(scale, level)))
      .toEqual(['10km', '5km', '2km', '1km', '0.5km', 'original']);
    expect([0.0025, 0.0012, 0.0006, 0.0002, 0.0001].map(scale => level = selectMapLod(scale, level)))
      .toEqual(['0.5km', '1km', '2km', '5km', '10km']);
  });
  it('retains each side of every transition inside the hysteresis band', () => {
    for (const [tolerance, lower, upper] of [[10000, '10km', '5km'], [5000, '5km', '2km'], [2000, '2km', '1km'], [1000, '1km', '0.5km'], [500, '0.5km', 'original']] as const) {
      expect(selectMapLod(1.75 / tolerance, lower)).toBe(lower);
      expect(selectMapLod(1.75 / tolerance, upper)).toBe(upper);
    }
  });
  it('scales estimated error with screen size and altitude', () => {
    expect(pixelsPerMeter(6, 1200, 42)).toBeCloseTo(2 * pixelsPerMeter(6, 600, 42), 10);
    expect(pixelsPerMeter(6, 600, 42)).toBeLessThan(pixelsPerMeter(3, 600, 42));
  });
});
