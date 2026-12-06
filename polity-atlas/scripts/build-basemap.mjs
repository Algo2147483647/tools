import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mapshaper from 'mapshaper';
import config from '../src/map-lod.json' with { type: 'json' };

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const levels = Object.keys(config.tolerancesMeters).filter(level => level !== 'original');
const requested = process.argv.slice(2);
if (requested.some(level => !levels.includes(level))) throw new Error(`Choose ${levels.join(', ')}.`);
const count = c => !Array.isArray(c) ? 0 : typeof c[0] === 'number' ? 1 : c.reduce((n, a) => n + count(a), 0);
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


// Build each level directly from the original; tolerances do not accumulate.
const input = Object.fromEntries(await Promise.all(['land', 'coastline'].map(async name =>
  [name + '.geojson', await readFile(`public/basemap/${name}.geojson`, 'utf8')])));
const report = requested.length
  ? JSON.parse(await readFile('public/basemap/lod-stats.json', 'utf8'))
  : { algorithm: 'Douglas-Peucker', levels: {} };
for (const level of levels) {
  if (requested.length && !requested.includes(level)) continue;
  const tolerance = config.tolerancesMeters[level];
  const output = await mapshaper.applyCommands(`-i land.geojson coastline.geojson combine-files -simplify dp interval=${tolerance} keep-shapes -o target=* format=geojson geojson-type=FeatureCollection`, input);
  const clean = value => { const d = JSON.parse(value); return { ...d, features: d.features.filter(f => f.geometry) }; };
  const map = alignCoast({ land: clean(output['land.json']), coastline: clean(output['coastline.json']) });
  let totalPoints = 0;
  for (const [name, data] of Object.entries(map)) {
    totalPoints += data.features.reduce((n, f) => n + count(f.geometry.coordinates), 0);
    await writeFile(`public/basemap/${name}-${level}.geojson`, JSON.stringify(data));
  }
  report.levels[level] = { toleranceMeters: tolerance, totalPoints };
  console.log(`${level}: ${totalPoints} coordinate points`);
}
await writeFile('public/basemap/lod-stats.json', JSON.stringify(report, null, 2) + '\n');
