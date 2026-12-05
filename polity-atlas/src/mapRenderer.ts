import { geoBounds, geoPath, geoProjection, type GeoPermissibleObjects } from 'd3-geo';
import type { Feature, FeatureCollection, MultiLineString } from 'geojson';
import type { Geometry, Region } from './domain';
import { lonLatToVector, sphericalGeometry } from './geo';

export type Basemap = { land: FeatureCollection; coast: FeatureCollection };
export type DrawLayer = Region & { geometry: Geometry; lines: MultiLineString };
export type MapFrame = {
  width: number; height: number; dpr: number; distance: number; fov: number;
  lon: number; lat: number; selected: string;
};
export type CappedFeature = { feature: Feature; center: [number, number, number]; radius: number };
export type PreparedBasemap = { land: CappedFeature[]; coast: CappedFeature[] };
type Context = CanvasRenderingContext2D;

export function capFeature(feature: Feature): CappedFeature {
  const [[west, south], [east, north]] = geoBounds(feature);
  const span = east >= west ? east - west : east + 360 - west;
  const lon = west + span / 2, lat = (south + north) / 2;
  // Conservative cap: meridian distance plus parallel distance. Wide/polar
  // features retain a large cap rather than risk clipping visible land.
  const radius = Math.min(Math.PI, (span + north - south) * Math.PI / 360 + 1e-9);
  return { feature, center: lonLatToVector(lon, lat), radius: Number.isFinite(radius) ? radius : Math.PI };
}

export function prepareBasemap(map: Basemap): PreparedBasemap {
  return {
    land: map.land.features.map(f => capFeature(f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'
      ? { ...f, geometry: sphericalGeometry(f.geometry) } : f)),
    coast: map.coast.features.map(capFeature),
  };
}

export function visibleFeatures(features: CappedFeature[], frame: MapFrame): FeatureCollection {
  const normal = lonLatToVector(frame.lon, frame.lat);
  const horizon = Math.acos(1 / frame.distance);
  return { type: 'FeatureCollection', features: features.filter(({ center, radius }) => {
    const dot = center[0] * normal[0] + center[1] * normal[1] + center[2] * normal[2];
    if (horizon + radius < Math.PI && dot < Math.cos(horizon + radius)) return false;
    return true;
  }).map(f => f.feature) };
}

export function drawMap(ctx: Context, map: PreparedBasemap | null, layers: DrawLayer[], frame: MapFrame) {
  const { width, height, dpr, distance, fov } = frame;
  ctx.clearRect(0, 0, width, height);
  const focal = height / (2 * Math.tan(fov * Math.PI / 360));
  ctx.fillStyle = '#e9e9e7'; ctx.beginPath();
  ctx.arc(width / 2, height / 2, focal / Math.sqrt(distance * distance - 1), 0, 2 * Math.PI); ctx.fill();
  if (!map) return;
  const projection = geoProjection((lambda, phi) => {
    const cosPhi = Math.cos(phi), k = (distance - 1) / (distance - cosPhi * Math.cos(lambda));
    return [k * cosPhi * Math.sin(lambda), k * Math.sin(phi)];
  }).rotate([-frame.lon, -frame.lat, 0]).scale(focal / (distance - 1)).translate([width / 2, height / 2])
    .clipAngle(Math.acos(1 / distance) * 180 / Math.PI - 0.00001)
    .clipExtent([[0, 0], [width, height]]).precision(0.2 * dpr);
  const path = geoPath(projection, ctx);
  const trace = (g: GeoPermissibleObjects) => { ctx.beginPath(); path(g); };
  ctx.fillStyle = '#fff'; trace(visibleFeatures(map.land, frame)); ctx.fill();
  ctx.strokeStyle = '#272725'; ctx.lineWidth = 0.75 * dpr; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  trace(visibleFeatures(map.coast, frame)); ctx.stroke();
  for (const r of layers) {
    ctx.fillStyle = r.color; ctx.globalAlpha = r.polityId === frame.selected ? 0.74 : 0.45;
    trace(r.geometry); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = r.color; ctx.lineWidth = (r.polityId === frame.selected ? 1 : 0.7) * dpr;
    ctx.setLineDash(r.territory.controlType === 'claimed' ? [5 * dpr, 3 * dpr] : r.territory.controlType === 'contested' ? [2 * dpr, 3 * dpr] : []);
    trace(r.lines); ctx.stroke();
  }
  ctx.setLineDash([]);
}
