import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { mergeCatalog, selectPolity } from '../src/eventProtocol';
import { mapEventCatalog } from '../src/events';
import { datasetSchema } from '../src/domain';
import { layout } from '../src/event-page/layout';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
it('loads Soviet history with valid participants and shared events in both views', () => {
  const manifest = read('public/events/index.json');
  const files = manifest.eventFiles.map((f: string) => read(`public/events/${f}`));
  const catalog = mergeCatalog(files, manifest.edgeFiles.map((f: string) => read(`public/events/${f}`)));
  const soviet = selectPolity(catalog, 'union-of-soviet-socialist-republics');
  const data = read('public/data/index.json');
  const polities = data.files.flatMap((f: string) => datasetSchema.parse(read(`public/data/${f}`)).polities.map(p => p.id));
  expect(new Set(polities).size).toBe(polities.length);
  for (const e of soviet.events.filter(e => e.id.startsWith('su-'))) {
    expect(e.name).toMatch(/[\u4e00-\u9fff]/);
    expect(e.notes).toEqual([]);
    expect(e.polity_ids.every(p => polities.includes(p)), e.id).toBe(true);
    expect(soviet.edges.some(r => r.source === e.id || r.target === e.id), e.id).toBe(true);
  }
  for (const id of ['de-soviet-pact', 'sino-soviet-treaty', 'sino-soviet-border']) {
    expect(soviet.events.filter(e => e.id === id)).toHaveLength(1);
    expect(soviet.edges.some(e => e.id.startsWith('su:') && (e.source === id || e.target === id))).toBe(true);
  }
  const byId = new Map(soviet.events.map(e => [e.id, e]));
  expect(byId.get('su-cheka')!.time).toEqual({ type: 'Point', at: '1917-12-20' });
  expect(byId.get('su-union-formation')!.time).toEqual({ type: 'Point', at: '1922-12-30' });
  expect(byId.get('su-constitution1924')!.time).toEqual({ type: 'Point', at: '1924-01-31' });
  expect(byId.get('su-katyn-decision')!.time).toEqual({ type: 'Point', at: '1940-03-05' });
  expect(byId.get('su-katyn-massacre')!.time).toEqual({ type: 'Period', start: '1940-04', end: '1940-05' });
  expect(byId.get('su-gorbachev-resigns')!.time).toEqual({ type: 'Point', at: '1991-12-25' });
  expect(byId.get('su-union-dissolution')!.time).toEqual({ type: 'Point', at: '1991-12-26' });
  expect(byId.get('su-belovezha')!.polity_ids).toEqual(expect.arrayContaining(['russian-sfsr', 'ukraine', 'belarus']));
  expect(byId.get('su-belovezha')!.polity_ids).not.toContain('russian-federation');
  const mapped = mapEventCatalog(files).events.filter(e => e.polityIds.includes('union-of-soviet-socialist-republics'));
  expect(mapped.map(e => e.id).sort()).toEqual(soviet.events.filter(e => e.space).map(e => e.id).sort());
  expect(mapped.some(e => e.id === 'su-famine1931')).toBe(false);
  expect(mapped.some(e => e.id === 'su-apollo-soyuz')).toBe(false);
  const drawing = layout(soviet, Date.UTC(2026, 11, 8));
  expect(drawing.nodes).toHaveLength(soviet.events.length);
  expect(drawing.edges).toHaveLength(soviet.edges.length);
  expect(drawing.edges.every(e => !e.path.includes('NaN'))).toBe(true);
});
