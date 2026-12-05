import { z } from 'zod';
import type { Polygon, MultiPolygon } from 'geojson';

export const CONTROL_TYPES = ['direct', 'indirect', 'military', 'contested', 'claimed', 'unknown'] as const;
export const CONTROL_LABELS: Record<ControlType, string> = {
  direct: 'Direct control', indirect: 'Indirect control', military: 'Military occupation',
  contested: 'Contested control', claimed: 'Claim only', unknown: 'Unspecified',
};
export type ControlType = typeof CONTROL_TYPES[number];
export type HistoricalDate = { year: number; month?: number; day?: number };
export const leapYear = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
export function daysInMonth(y: number, m: number) {
  return [31, leapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
// Proleptic Gregorian days; astronomical year 0 = 1 BCE. Never use JS Date/UTC.
export function dayNumber(d: HistoricalDate): number {
  const m = d.month ?? 1;
  const y = d.year - (m <= 2 ? 1 : 0);
  const era = Math.floor(y / 400), yo = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + (d.day ?? 1) - 1;
  return era * 146097 + yo * 365 + Math.floor(yo / 4) - Math.floor(yo / 100) + doy;
}
export function formatYear(y: number) { return y <= 0 ? `${1 - y} BCE` : String(y); }
export function formatDate(d: HistoricalDate) {
  return `${formatYear(d.year)}${d.month ? ` · ${String(d.month).padStart(2, '0')}${d.day ? `-${String(d.day).padStart(2, '0')}` : ''}` : ''}`;
}
export const dateSchema = z.object({ year: z.number().int().min(-10000).max(10000), month: z.number().int().min(1).max(12).optional(), day: z.number().int().min(1).max(31).optional() }).strict().superRefine((d, ctx) => {
  if (d.day && !d.month) ctx.addIssue({ code: 'custom', message: 'A day requires a month' });
  if (d.month && d.day && d.day > daysInMonth(d.year, d.month)) ctx.addIssue({ code: 'custom', message: 'Invalid day for this month' });
});
const periodSchema = z.object({ start: dateSchema, end: dateSchema.nullable() }).strict().superRefine((p, ctx) => {
  if (p.end && dayNumber(p.end) <= dayNumber(p.start)) ctx.addIssue({ code: 'custom', message: 'End must be after start (end is exclusive)' });
});
const position = z.tuple([z.number().finite().min(-180).max(180), z.number().finite().min(-90).max(90)]);
const ring = z.array(position).min(4).superRefine((r, ctx) => {
  if (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ctx.addIssue({ code: 'custom', message: 'GeoJSON rings must be closed' });
});
const polygon = z.array(ring).min(1);
const geometrySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('Polygon'), coordinates: polygon }).strict(),
  z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(polygon).min(1) }).strict(),
]);
export const datasetSchema = z.object({
  schemaVersion: z.literal(1),
  polities: z.array(z.object({
    id: z.string().min(1), name: z.string().min(1), color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    existence: z.object({ start: dateSchema, end: dateSchema.nullable(), status: z.enum(['ongoing', 'ended', 'unknown']) }).strict().superRefine((p, ctx) => {
      if (p.end && dayNumber(p.end) <= dayNumber(p.start)) ctx.addIssue({ code: 'custom', message: 'Existence end must follow start' });
      if (p.status === 'ongoing' && p.end) ctx.addIssue({ code: 'custom', message: 'An ongoing polity cannot have an end date' });
      if (p.status === 'ended' && !p.end) ctx.addIssue({ code: 'custom', message: 'An ended polity requires an end date' });
    }),
    territories: z.array(z.object({ id: z.string().min(1), period: periodSchema, controlType: z.enum(CONTROL_TYPES), geometry: geometrySchema }).strict()),
  }).strict()).min(1),
}).strict().superRefine((d, ctx) => {
  const ids = new Set<string>();
  for (const p of d.polities) {
    if (ids.has(p.id)) ctx.addIssue({ code: 'custom', message: `Duplicate polity ID: ${p.id}` });
    ids.add(p.id);
    const tids = new Set<string>();
    for (const t of p.territories) {
      if (tids.has(t.id)) ctx.addIssue({ code: 'custom', message: `Duplicate territory ID in ${p.id}: ${t.id}` });
      tids.add(t.id);
      if (dayNumber(t.period.start) < dayNumber(p.existence.start) || (p.existence.end && (!t.period.end || dayNumber(t.period.end) > dayNumber(p.existence.end)))) {
        ctx.addIssue({ code: 'custom', message: `Territory ${t.id} falls outside polity existence` });
      }
    }
  }
});
export type Dataset = z.infer<typeof datasetSchema>;
export type Polity = Dataset['polities'][number];
export type Territory = Polity['territories'][number];
export type Region = { key: string; polityId: string; color: string; territory: Territory };
export type Geometry = Polygon | MultiPolygon;
const dataFileName = z.string().regex(/^[a-zA-Z0-9_-]+\.json$/);
export const manifestSchema = z.object({ files: z.array(dataFileName).min(1), eventFiles: z.array(dataFileName).default([]), title: z.string(), notice: z.string().optional(), attribution: z.string().optional(), attributionUrl: z.string().url().optional() });
export type Manifest = z.infer<typeof manifestSchema>;
export function mergeDatasets(datasets: Dataset[]): Polity[] {
  const polities = datasets.flatMap(d => d.polities);
  datasetSchema.parse({ schemaVersion: 1, polities });
  return polities;
}
export function activeAt(p: { start: HistoricalDate; end: HistoricalDate | null }, date: HistoricalDate) {
  const t = dayNumber(date);
  return t >= dayNumber(p.start) && (!p.end || t < dayNumber(p.end));
}
export function activeRegions(polities: Polity[], date: HistoricalDate, enabled: Set<string>, controls: Set<ControlType>): Region[] {
  return polities.filter(p => enabled.has(p.id) && activeAt(p.existence, date)).flatMap(p => p.territories
    .filter(t => activeAt(t.period, date) && controls.has(t.controlType))
    .map(t => ({ key: JSON.stringify([p.id, t.id]), polityId: p.id, color: p.color, territory: t })));
}
export function timeBounds(polities: Polity[]) {
  const starts = polities.flatMap(p => [p.existence.start.year, ...p.territories.map(t => t.period.start.year)]);
  const ends = polities.flatMap(p => p.territories.map(t => t.period.end ? t.period.end.year - ((t.period.end.month ?? 1) === 1 && (t.period.end.day ?? 1) === 1 ? 1 : 0) : t.period.start.year));
  return { min: Math.min(...starts), max: Math.max(...starts, ...ends) };
}
export function errorText(error: unknown) {
  return error instanceof z.ZodError ? error.issues.slice(0, 4).map(i => `${i.path.join('.') || 'Data'}: ${i.message}`).join('\n') : error instanceof Error ? error.message : String(error);
}
