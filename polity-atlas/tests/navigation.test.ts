import { expect, it } from 'vitest';
import { rotationSpeed } from '../src/navigation';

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
