import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { mergeCatalog, selectPolity } from '../src/eventProtocol';
import { mapEventCatalog } from '../src/events';
import { datasetSchema } from '../src/domain';
import { layout } from '../src/event-page/layout';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
it('loads German history in both views with complete references and distinct historical milestones', () => {
  const manifest = read('public/events/index.json');
  const files = manifest.eventFiles.map((f: string) => read(`public/events/${f}`));
  const catalog = mergeCatalog(files, manifest.edgeFiles.map((f: string) => read(`public/events/${f}`)));
  const germany = selectPolity(catalog, 'germany-nazi-government');
  const data = read('public/data/index.json');
  const polities = new Set(data.files.flatMap((f: string) => datasetSchema.parse(read(`public/data/${f}`)).polities.map(p => p.id)));
  const local = read('public/events/germany.events.json').events;
  for (const e of germany.events) {
    if (e.id in local) expect(e.name).toMatch(/[\u4e00-\u9fff]/);
    expect(e.notes).toEqual([]);
    expect(e.polity_ids.every(p => polities.has(p)), e.id).toBe(true);
    expect(germany.edges.some(r => r.source === e.id || r.target === e.id), e.id).toBe(true);
  }
  const byId = new Map(germany.events.map(e => [e.id, e]));
  expect(byId.get('de-dachau-open')!.time).toEqual({ type: 'Point', at: '1933-03-22' });
  expect(byId.get('de-t4-authorization')!.time).toEqual({ type: 'Point', at: '1939-10' });
  expect(byId.get('de-reims-surrender')!.time).toEqual({ type: 'Point', at: '1945-05-07' });
  expect(byId.get('de-berlin-surrender')!.time).toEqual({ type: 'Point', at: '1945-05-08' });
  expect(byId.get('de-munich-agreement')!.polity_ids).toContain('czechoslovak-republic-interwar');
  const mapped = mapEventCatalog(files).events.filter(e => e.polityIds.includes('germany-nazi-government'));
  expect(mapped.map(e => e.id).sort()).toEqual(germany.events.filter(e => e.space).map(e => e.id).sort());
  expect(mapped.some(e => e.id === 'de-poland-invasion')).toBe(false);
  const drawing = layout(germany, Date.UTC(2026, 11, 8));
  expect(drawing.nodes).toHaveLength(germany.events.length);
  expect(drawing.edges).toHaveLength(germany.edges.length);
  expect(drawing.edges.every(e => !e.path.includes('NaN'))).toBe(true);
});
