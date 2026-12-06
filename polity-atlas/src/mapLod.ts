import config from './map-lod.json';

export const mapLevels = ['10km', '5km', '2km', '1km', '0.5km', 'original'] as const;
export type MapLod = typeof mapLevels[number];
export const toleranceMeters = (level: MapLod) => config.tolerancesMeters[level];
// Estimate at the nearest surface point, in CSS pixels per ground metre.
export function pixelsPerMeter(distance: number, height: number, fovDegrees: number) {
  const focal = height / (2 * Math.tan(fovDegrees * Math.PI / 360));
  return focal / Math.max(distance - 1, 0.001) / 6371000;
}
export function selectMapLod(scale: number, previous: MapLod): MapLod {
  let index = mapLevels.indexOf(previous);
  while (index < mapLevels.length - 1 && scale * toleranceMeters(mapLevels[index]) > config.enterPixels) index++;
  while (index > 0 && scale * toleranceMeters(mapLevels[index - 1]) <= config.exitPixels) index--;
  return mapLevels[index];
}
