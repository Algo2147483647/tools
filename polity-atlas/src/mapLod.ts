import config from './map-lod.json';

export type MapLod = 'medium' | 'fine' | 'original';
export function fineErrorPixels(distance: number, height: number, fovDegrees: number) {
  const focal = height / (2 * Math.tan(fovDegrees * Math.PI / 360));
  return focal / Math.max(distance - 1, 0.001) * config.fineToleranceMeters / 6371000;
}
export function selectMapLod(errorPixels: number, previous: MapLod): MapLod {
  const originalThreshold = previous === 'original' ? config.originalExitPixels : config.originalEnterPixels;
  if (errorPixels > originalThreshold) return 'original';
  const mediumError = errorPixels * config.mediumToleranceMeters / config.fineToleranceMeters;
  const fineThreshold = previous === 'fine' || previous === 'original' ? config.fineExitPixels : config.fineEnterPixels;
  if (mediumError > fineThreshold) return 'fine';
  return 'medium';
}
