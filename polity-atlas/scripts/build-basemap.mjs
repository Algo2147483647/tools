import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mapshaper from 'mapshaper';
import config from '../src/map-lod.json' with { type: 'json' };

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const levels = Object.keys(config.tolerancesMeters).filter(level => level !== 'original');
const requested = process.argv.slice(2);
if (requested.some(level => !levels.includes(level))) throw new Error(`Choose ${levels.join(', ')}.`);
// Build each level directly from the original; tolerances do not accumulate.
const input = Object.fromEntries(await Promise.all(['coastline'].map(async name =>
  [name + '.geojson', await readFile(`public/basemap/${name}.geojson`, 'utf8')])));
const report = requested.length
  ? JSON.parse(await readFile('public/basemap/lod-stats.json', 'utf8'))
  : { algorithm: 'Douglas-Peucker', levels: {} };
for (const level of levels) {
  if (requested.length && !requested.includes(level)) continue;
  const tolerance = config.tolerancesMeters[level];
  const output = await mapshaper.applyCommands(`-i coastline.geojson -simplify dp interval=${tolerance} keep-shapes -o target=* format=geojson geojson-type=FeatureCollection`, input);
  const clean = value => { const d = JSON.parse(value); return { ...d, features: d.features.filter(f => f.geometry) }; };
  const map = { coastline: clean(output['coastline.json']) };
  for (const [name, data] of Object.entries(map)) {
    await writeFile(`public/basemap/${name}-${level}.geojson`, JSON.stringify(data));
  }
  const checked = JSON.parse(execFileSync('python', ['scripts/preserve-coast-topology.py', level], {encoding:'utf8'}));
  report.levels[level] = { toleranceMeters: tolerance, ...checked };
  console.log(`${level}: ${checked.coastPoints} coastline points`);
}
await writeFile('public/basemap/lod-stats.json', JSON.stringify(report, null, 2) + '\n');

// Rebuild source-position mappings independently of all polity datasets.
execFileSync('python', ['scripts/build-coast-index.py'], { stdio: 'inherit' });
