import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mapshaper from 'mapshaper';
import config from '../src/map-lod.json' with { type: 'json' };

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const requested = process.argv.slice(2);
if (requested.some(level => !['medium', 'fine'].includes(level))) throw new Error('Choose medium or fine.');
const buildFine = !requested.length || requested.includes('fine');
const buildMedium = buildFine || requested.includes('medium');
const retention = 0.25;
const readMap = async level => Object.fromEntries(await Promise.all(['land', 'coastline'].map(async name => {
  const suffix = level === 'original' ? '' : `-${level}`;
  return [name, JSON.parse(await readFile(`public/basemap/${name}${suffix}.geojson`, 'utf8'))];
})));
const count = c => !Array.isArray(c) ? 0 : typeof c[0] === 'number' ? 1 : c.reduce((n, a) => n + count(a), 0);
const points = map => Object.values(map).reduce((n, d) => n + d.features.reduce((s, f) => s + count(f.geometry?.coordinates), 0), 0);
const paths = g => g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : g.type === 'LineString' ? [g.coordinates] : g.coordinates;
const coordKey = p => `${p[0] === -180 ? 180 : p[0]},${p[1]}`;
const edgeKey = (a, b) => { const x = coordKey(a), y = coordKey(b); return x < y ? `${x}|${y}` : `${y}|${x}`; };

// Keep only source coastline segments that still bound retained land. This drops
// outlines of removed islands without introducing the land file's internal seams.
function alignCoast(map) {
  const edges = new Set();
  for (const f of map.land.features) for (const ring of paths(f.geometry)) {
    for (let i = 1; i < ring.length; i++) edges.add(edgeKey(ring[i - 1], ring[i]));
  }
  map.coastline.features = map.coastline.features.flatMap(f => {
    const kept = [];
    for (const line of paths(f.geometry)) {
      let run = [];
      for (let i = 1; i < line.length; i++) {
        if (edges.has(edgeKey(line[i - 1], line[i]))) { if (!run.length) run.push(line[i - 1]); run.push(line[i]); }
        else if (run.length) { kept.push(run); run = []; }
      }
      if (run.length) kept.push(run);
    }
    if (!kept.length) return [];
    return [{ ...f, geometry: kept.length === 1 ? { type: 'LineString', coordinates: kept[0] } : { type: 'MultiLineString', coordinates: kept } }];
  });
  return map;
}

async function simplifyToBudget(parent, target, initialInterval) {
  const input = Object.fromEntries(Object.entries(parent).map(([name, data]) => [`${name}.geojson`, JSON.stringify({
    ...data, features: data.features.map((f, id) => ({ ...f, properties: { sourceId: id } })),
  })]));
  let best;
  async function trial(interval) {
    const output = await mapshaper.applyCommands([
      '-i', 'land.geojson', 'coastline.geojson', 'combine-files',
      '-simplify', 'dp', `interval=${interval}`,
      '-clean', 'allow-overlaps', 'target=*',
      '-o', 'target=*', 'format=geojson', 'geojson-type=FeatureCollection',
    ], input);
    const map = alignCoast({ land: JSON.parse(output['land.json']), coastline: JSON.parse(output['coastline.json']) });
    const n = points(map);
    const result = { map, interval, points: n };
    if (!best || Math.abs(n - target) < Math.abs(best.points - target)) best = result;
    return result;
  }
  let low = 0, high = initialInterval;
  while ((await trial(high)).points > target) { low = high; high *= 2; if (high > 2e7) throw new Error('Cannot meet vertex budget'); }
  for (let i = 0; i < 16 && Math.abs(best.points - target) / target > 0.005; i++) {
    const mid = (low + high) / 2;
    if ((await trial(mid)).points > target) low = mid; else high = mid;
  }
  if (Math.abs(best.points - target) / target > 0.02) throw new Error('Vertex budget differs by over 2%');
  return best;
}

const earthRadius = 6371000;
function xyz(p) {
  const lon = p[0] * Math.PI / 180, lat = p[1] * Math.PI / 180, c = Math.cos(lat);
  return [earthRadius * c * Math.cos(lon), earthRadius * c * Math.sin(lon), earthRadius * Math.sin(lat)];
}
function distanceSq(p, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
  const n = x * x + y * y + z * z;
  const t = n ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / n)) : 0;
  return (p[0] - a[0] - t * x) ** 2 + (p[1] - a[1] - t * y) ** 2 + (p[2] - a[2] - t * z) ** 2;
}
function diameterBound(vertices) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of vertices) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i]); max[i] = Math.max(max[i], p[i]); }
  const chord = Math.hypot(...max.map((v, i) => v - min[i]));
  return 2 * earthRadius * Math.asin(Math.min(1, chord / (2 * earthRadius)));
}
// Measure every parent vertex, grouped by its source feature. Omitted whole
// features use a footprint diameter bound, not distance to an unrelated continent.
function measureError(parent, result) {
  let retainedMaxSq = 0, omittedDiameter = 0, omittedFeatures = 0;
  for (const name of ['land', 'coastline']) {
    const children = new Map(result[name].features.map(f => [f.properties.sourceId, f]));
    parent[name].features.forEach((f, id) => {
      const vertices = paths(f.geometry).flat().map(xyz);
      const child = children.get(id);
      if (!child) { omittedFeatures++; omittedDiameter = Math.max(omittedDiameter, diameterBound(vertices)); return; }
      const segments = paths(child.geometry).flatMap(line => {
        const v = line.map(xyz); return v.slice(1).map((b, i) => [v[i], b]);
      });
      const exact = new Set(paths(child.geometry).flat().map(coordKey));
      const source = paths(f.geometry).flat();
      for (let i = 0; i < vertices.length; i++) {
        if (exact.has(coordKey(source[i]))) continue;
        const p = vertices[i]; let nearest = Infinity;
        for (const [a, b] of segments) {
          let boxDist = 0;
          for (let k = 0; k < 3; k++) boxDist += Math.max(0, Math.min(a[k], b[k]) - p[k], p[k] - Math.max(a[k], b[k])) ** 2;
          if (boxDist < nearest) nearest = Math.min(nearest, distanceSq(p, a, b));
        }
        retainedMaxSq = Math.max(retainedMaxSq, nearest);
      }
    });
  }
  return { measuredParentVertexDeviationMeters: Math.sqrt(retainedMaxSq), omittedFeatureDiameterBoundMeters: omittedDiameter, omittedFeatures };
}

if (buildFine) {
  const run = spawnSync(process.execPath, [
    'node_modules/mapshaper/bin/mapshaper',
    '-i', 'public/basemap/land.geojson', 'public/basemap/coastline.geojson', 'combine-files',
    '-explode', 'target=land', '-simplify', 'dp', `interval=${config.fineToleranceMeters}`, 'keep-shapes',
    '-clean', 'allow-overlaps', 'target=*', '-rename-layers', 'land-fine,coastline-fine', 'target=*',
    '-o', 'public/basemap/land-fine.geojson', 'target=land-fine', 'format=geojson', 'geojson-type=FeatureCollection', 'force',
    '-o', 'public/basemap/coastline-fine.geojson', 'target=coastline-fine', 'format=geojson', 'geojson-type=FeatureCollection', 'force',
  ], { cwd: root, stdio: 'inherit' });
  if (run.error) throw run.error;
  if (run.status !== 0) process.exit(run.status ?? 1);
}
const report = { retention, levels: {} };
if (buildMedium) {
  const level = 'medium', parentLevel = 'fine';
  const parent = await readMap(parentLevel), parentCount = points(parent), target = Math.round(parentCount * retention);
  const parentError = config[`${parentLevel}ToleranceMeters`];
  const chosen = await simplifyToBudget(parent, target, parentError * 2);
  const error = measureError(parent, chosen.map);
  // LOD uses accumulated simplification tolerance, not a guaranteed geometry
  // error bound. Vertex deviations and omitted-feature sizes remain diagnostics.
  const estimate = Math.ceil(parentError + chosen.interval);
  if (!Number.isFinite(estimate)) throw new Error('Invalid cumulative tolerance');
  const stats = { parent: parentLevel, targetPoints: target, totalPoints: chosen.points, retainedFraction: chosen.points / parentCount,
    simplifyIntervalMeters: chosen.interval, ...error, errorEstimateMeters: estimate, layers: {} };
  for (const [name, data] of Object.entries(chosen.map)) {
    for (const f of data.features) f.properties = null;
    const content = JSON.stringify(data);
    await writeFile(`public/basemap/${name}-${level}.geojson`, content);
    stats.layers[name] = { features: data.features.length, points: data.features.reduce((n, f) => n + count(f.geometry.coordinates), 0), bytes: Buffer.byteLength(content) };
  }
  config[`${level}ToleranceMeters`] = estimate;
  report.levels[level] = stats;
  console.log(`${level}: ${chosen.points}/${parentCount} vertices (${(stats.retainedFraction * 100).toFixed(2)}%), estimated error ${estimate} m`);
}
await writeFile('src/map-lod.json', JSON.stringify(config, null, 2) + '\n');
await writeFile('public/basemap/lod-stats.json', JSON.stringify(report, null, 2) + '\n');
