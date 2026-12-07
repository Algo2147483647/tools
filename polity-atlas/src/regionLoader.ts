import type { Region, RegionReference } from './domain';
import type { loadTerritoryAsset } from './territoryClient';

type Loaded = Awaited<ReturnType<typeof loadTerritoryAsset>>;
type Entry = { reference: RegionReference; abort: AbortController; loaded?: Loaded; region?: Region; error?: string };

export class RegionLoader {
 private entries = new Map<string, Entry>();
 private target: RegionReference[] = [];
 private state: { regions: Region[]; error: string; pending: boolean } = { regions: [], error: '', pending: false };
 constructor(private load: typeof loadTerritoryAsset, private notify: () => void) {}

 update(references: RegionReference[], enabled?: ReadonlySet<string>) {
  this.target = references;
  // Explicit hiding takes effect even while a date transition is pending.
  if (enabled) this.publish(this.state.regions.filter(r => enabled.has(r.polityId)), this.state.error, this.state.pending);
  const wanted = new Map(references.map(r => [r.key, r]));
  for (const [key, entry] of this.entries) {
   if (wanted.get(key)?.territory.geometry !== entry.reference.territory.geometry) {
    entry.abort.abort();
    this.entries.delete(key);
   }
  }
  // Displayed Region objects retain their geometry until the next complete commit.
  for (const reference of references) {
   if (this.entries.has(reference.key)) continue;
   const entry: Entry = { reference, abort: new AbortController() };
   this.entries.set(reference.key, entry);
   this.load(reference.territory.geometry, entry.abort.signal).then(loaded => {
    if (this.entries.get(reference.key) !== entry) return;
    entry.loaded = loaded;
    this.tryCommit();
   }, error => {
    if (this.entries.get(reference.key) !== entry) return;
    entry.error = String(error);
    this.tryCommit();
   });
  }
  this.tryCommit();
 }

 private tryCommit() {
  const entries = this.target.map(r => this.entries.get(r.key)!);
  const errors = entries.flatMap(e => e.error ? [e.error] : []);
  if (errors.length || entries.some(e => !e.loaded)) {
   this.publish(this.state.regions, errors.join('\n'), true);
   return;
  }
  const regions: Region[] = [];
  try {
   for (let i = 0; i < entries.length; i++) {
    const entry = entries[i], reference = this.target[i], loaded = entry.loaded!;
    // The Worker has already prepared this asset; this only reads a ready result.
    // Do it for the whole target before replacing any displayed record.
    void loaded.geometry;
    if (!entry.region || entry.reference.territory !== reference.territory || entry.reference.color !== reference.color) {
     entry.region = { ...reference, asset: loaded.asset, geometryAt: loaded.geometryAt,
      territory: { ...reference.territory, get geometry() { return loaded.geometry; } } };
     entry.reference = reference;
    }
    regions.push(entry.region);
   }
  } catch (error) {
   this.publish(this.state.regions, String(error), true);
   return;
  }
  this.publish(regions, '', false);
 }

 private publish(regions: Region[], error: string, pending: boolean) {
  if (regions.length === this.state.regions.length && regions.every((r, i) => r === this.state.regions[i])) regions = this.state.regions;
  if (regions === this.state.regions && error === this.state.error && pending === this.state.pending) return;
  this.state = { regions, error, pending };
  this.notify();
 }

 snapshot() { return this.state; }

 dispose() {
  for (const entry of this.entries.values()) entry.abort.abort();
  this.entries.clear();
  this.target = [];
  this.state = { regions: [], error: '', pending: false };
 }
}
