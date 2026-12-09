import { isRecord } from "../shared/json";
import type { GraphDocument } from "../graph/types";
import type { TimelineViewSettings } from "./appearance/types";
import { LAYOUT_VIEW_CONFIG_KEYS } from "./layoutConfig";

export type LayoutPoint = [number, number];

export function timelineLayoutSettings(settings: Partial<TimelineViewSettings>) {
  return Object.fromEntries(
    LAYOUT_VIEW_CONFIG_KEYS.filter((key) => settings[key] !== undefined).map((key) => [key, settings[key]]),
  ) as Partial<Pick<TimelineViewSettings, (typeof LAYOUT_VIEW_CONFIG_KEYS)[number]>>;
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (isRecord(value))
    return `{${Object.keys(value)
      .filter((k) => value[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
/** Stable non-security cache identity; associations themselves do not change geometry. */
export function layoutIdentity(value: unknown): string {
  const text = canonical(value);
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return `${text.length}:${(a >>> 0).toString(16)}:${(b >>> 0).toString(16)}`;
}
export function graphLayoutIdentity(graph: GraphDocument): string {
  const metadata = { ...graph.metadata };
  delete metadata.layout;
  delete metadata.style;
  return layoutIdentity({ ...graph, metadata });
}
