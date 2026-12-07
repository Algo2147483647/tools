import { expect, it } from 'vitest';
import { rotationSpeed, wheelZoomDistance } from '../src/navigation';

it('matches one pixel of surface motion near the view center at low altitude', () => {
  for (const h of [100, 1000, 10000]) {
    const height = 1000, focal = height / (2 * Math.tan(42 * Math.PI / 360));
    const anglePerPixel = 2 * Math.PI * rotationSpeed(1 + h / 6371, 42) / height;
    expect(anglePerPixel * focal / (h / 6371)).toBeCloseTo(1, 10);
  }
});
it('caps distant rotation and changes continuously with altitude', () => {
  expect(rotationSpeed(1 + 35000 / 6371, 42)).toBe(0.65);
  expect(rotationSpeed(1 + 100 / 6371, 42)).toBeLessThan(0.002);
  expect(rotationSpeed(1, 42)).toBe(0);
});

it('scales altitude uniformly, including near the ground', () => {
  for (const height of [200, 1000, 10000]) {
    const distance = 1 + height / 6371;
    const next = wheelZoomDistance(distance, -100);
    expect((next - 1) / (distance - 1)).toBeCloseTo(Math.pow(0.95, 1.2), 12);
    expect(wheelZoomDistance(next, 100)).toBeCloseTo(distance, 12);
  }
  expect((wheelZoomDistance(1 + 200 / 6371, -100) - 1) * 6371).toBeGreaterThan(185);
});

it('normalizes wheel units and enforces altitude limits', () => {
  expect(wheelZoomDistance(2, -1, 1)).toBe(wheelZoomDistance(2, -16));
  expect(wheelZoomDistance(2, -1, 2)).toBe(wheelZoomDistance(2, -100));
  expect(wheelZoomDistance(2, -10, 0, true)).toBe(wheelZoomDistance(2, -100));
  expect(wheelZoomDistance(2, -1e6)).toBe(1 + 100 / 6371);
  expect(wheelZoomDistance(2, 1e6)).toBe(1 + 35000 / 6371);
});

