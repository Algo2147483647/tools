import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { datasetSchema, geometrySchema } from '../src/domain';
export function resolvedDataset(value: unknown) {
  const data = datasetSchema.parse(value);
  return { ...data, polities: data.polities.map(p => ({ ...p, territories: p.territories.map(t => {
    if (typeof t.geometry !== 'string') return { ...t, geometry: geometrySchema.parse(t.geometry) };
    const file = resolve('public/data', t.geometry), raw = JSON.parse(readFileSync(file, 'utf8'));
    return { ...t, geometry: geometrySchema.parse(raw.type === 'FeatureCollection' ? raw.features[0].geometry : raw.type === 'Feature' ? raw.geometry : raw) };
  }) })) };
}
