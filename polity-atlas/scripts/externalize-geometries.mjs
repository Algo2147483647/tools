import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { createHash, randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const args = process.argv.slice(2);
const option = key => args.includes(key) ? args[args.indexOf(key) + 1] : undefined;
const root = path.resolve(option('--root') ?? fileURLToPath(new URL('../', import.meta.url)));
const directory = path.join(root, 'public/geometries');
const dataDirectory = path.join(root, 'public/data');
await mkdir(directory, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(dataDirectory, 'index.json'), 'utf8'));
const occupied = new Set((await readdir(directory)).map(n => n.toLowerCase()));
const named = /^[a-z0-9]+(?:-[a-z0-9]+)*-[a-z0-9]{6}\.geojson$/;
const slug = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const stamp = d => `${d.year < 1 ? `${1 - d.year}-bce` : d.year}${d.month ? `-${String(d.month).padStart(2, '0')}` : ''}${d.day ? `-${String(d.day).padStart(2, '0')}` : ''}`;
function lastIncluded(end) {
  if (!end.month) return { year: end.year - 1 };
  if (!end.day) return end.month === 1 ? { year: end.year - 1, month: 12 } : { year: end.year, month: end.month - 1 };
  const date = new Date(0); date.setUTCFullYear(end.year, end.month - 1, end.day); date.setUTCDate(date.getUTCDate() - 1);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}
function descriptiveName(entries) {
  const polities = [...new Set(entries.map(e => slug(e.polity.name)))];
  const regions = [...new Set(entries.map(e => slug(e.territory.id).split('-')
    .filter(x => !/^\d+$/.test(x) && !['extent', 'cliopatria', 'present'].includes(x)).join('-')).filter(Boolean))];
  const periods = [...new Set(entries.map(e => JSON.stringify(e.territory.period)))];
  let period = 'shared';
  if (periods.length === 1) {
    const { start, end } = entries[0].territory.period;
    const first = stamp(start), last = end ? stamp(lastIncluded(end)) : 'present';
    period = first === last ? first : `${first}-to-${last}`;
  }
  return [polities.join('-and-').slice(0, 90).replace(/-$/, ''), regions.length === 1 ? regions[0] : '', period].filter(Boolean).join('-');
}
function allocate(base) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  for (;;) {
    const suffix = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
    const name = `${base}-${suffix}.geojson`;
    if (!occupied.has(name.toLowerCase())) { occupied.add(name.toLowerCase()); return name; }
  }
}
function geometryOf(data) {
  if (data.type === 'FeatureCollection') {
    if (data.features.length !== 1) throw new Error('Expected one territory feature');
    return data.features[0].geometry;
  }
  return data.type === 'Feature' ? data.geometry : data;
}
const groups = new Map(), datasets = [], sources = new Map();
for (const file of manifest.files) {
  const filename = path.join(dataDirectory, file);
  const text = await readFile(filename, 'utf8'), data = JSON.parse(text);
  datasets.push({ filename, data, text });
  for (const polity of data.polities) for (const territory of polity.territories) {
    let geometry = territory.geometry, source;
    if (typeof geometry === 'string') {
      source = path.resolve(path.dirname(filename), geometry);
      if (!sources.has(source)) sources.set(source, await readFile(source));
      geometry = geometryOf(JSON.parse(sources.get(source).toString('utf8')));
    }
    const hash = createHash('sha256').update(JSON.stringify(geometry)).digest('hex');
    if (!groups.has(hash)) groups.set(hash, { geometry, entries: [] });
    groups.get(hash).entries.push({ polity, territory, source, filename });
  }
}
const mapping = {}, targets = new Set(); let created = 0;
for (const { geometry, entries } of groups.values()) {
  // Reuse a readable existing filename even if the geometry's contents changed.
  const existing = entries.map(e => e.source).filter(s => s && path.dirname(s) === directory && named.test(path.basename(s))).sort()[0];
  const target = existing ?? path.join(directory, allocate(descriptiveName(entries)));
  targets.add(target);
  if (!existing) {
    const source = entries.find(e => e.source)?.source;
    await writeFile(target, source ? sources.get(source) : JSON.stringify({ type: 'Feature', properties: {}, geometry }), { flag: 'wx' }); created++;
  }
  for (const entry of entries) {
    if (entry.source && entry.source !== target) mapping[entry.source] = target;
    entry.territory.geometry = path.relative(path.dirname(entry.filename), target).split(path.sep).join('/');
  }
}
// Write references before removing superseded files; unrelated files are never deleted.
for (const { filename, data, text } of datasets) {
  const output = JSON.stringify(data, null, 2) + '\n';
  if (output !== text) await writeFile(filename, output);
}
for (const source of Object.keys(mapping)) {
  if (path.dirname(source) === directory && !targets.has(source)) await unlink(source);
}
if (option('--report')) await writeFile(path.resolve(option('--report')), JSON.stringify(mapping, null, 2));
console.log(`${groups.size} unique geometries, ${created} new readable names, ${Object.keys(mapping).length} old paths replaced.`);
