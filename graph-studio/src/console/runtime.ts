import { normalizeOrientation } from "../viewport/camera/quaternion";
import type { ChartStyle } from "../schema/appearance/types";
import type { CompoundView, GraphChartType } from "../graph/types";
import type { SpaceView } from "../graph/space";
import type { DomainInstruction } from "./domainRegistry";
import { numberArg, textArg } from "./domains";
import { isRecord } from "../shared/json";

export interface ConsoleEnvironment {
  inspectLayout?: (scope?: string, diagnose?: boolean) => unknown;
  style?: ChartStyle;
  referenceTime?: number;
  view?: {
    selection?: unknown;
    focusedKey?: string | null;
    activeType?: string;
    typeFilter?: import("../graph/typeFilter").TypeFilter;
    typeOptions?: string[];
    zoomPercent?: number;
    canBack?: boolean;
    canUp?: boolean;
    canUndo?: boolean;
    canRedo?: boolean;
    timelineRange?: unknown;
    compound?: CompoundView;
    spatial?: SpaceView;
  };
  layout?: {
    ready: boolean;
    busy: boolean;
    metrics?: unknown;
    diagnostics?: unknown;
    scope?: string;
    inspection?: unknown;
  };
}

/** Validate runtime effects during preparation; invocation occurs only after the full batch passes. */
export function validateRuntimeInstruction(
  instruction: DomainInstruction,
  _chart: GraphChartType,
  env: ConsoleEnvironment,
) {
  const { family, action, args } = instruction;
  if (family === "layout") return;
  if (!env.view) throw new Error("View service is unavailable.");
  if (family === "history") {
    if (action === "undo" ? !env.view.canUndo : !env.view.canRedo) throw new Error(`Nothing to ${action}.`);
    return;
  }
  if (action === "types") {
    const values = args.values as string[];
    if (args.selection === "single" && values.length > 1) throw new Error("Single selection allows at most one type.");
    if (values.some((value) => !env.view?.typeOptions?.includes(value)))
      throw new Error("Unknown type. Inspect the view's typeOptions first.");
  }
  if (
    action === "navigate" &&
    ((args.destination === "back" && !env.view.canBack) || (args.destination === "up" && !env.view.canUp))
  )
    throw new Error("Navigation target is unavailable.");
  if (action === "zoom" && (args.percent === undefined) === (args.fit === undefined))
    throw new Error("Provide exactly one of percent or fit:true.");
  if (action === "set") {
    if (!isRecord(args.patch) || !Object.keys(args.patch).length) throw new Error("patch must be a non-empty object.");
    const allowed = ["axes", "projection", "orientation", "labels", "grid", "hideBackPoints", "unitScale"];
    for (const [key, value] of Object.entries(args.patch)) {
      if (!allowed.includes(key)) throw new Error(`Unknown Spatial view field ${key}.`);
      if (["labels", "grid", "hideBackPoints"].includes(key) && typeof value !== "boolean")
        throw new Error(`${key} must be boolean.`);
      if (key === "projection" && !["orthographic", "perspective", "map"].includes(String(value)))
        throw new Error("Invalid projection.");
      if (key === "unitScale") numberArg(value, key);
      if (key === "orientation") {
        if (!Array.isArray(value)) throw new Error("orientation must be [x,y,z,w].");
        normalizeOrientation(value);
      }
      if (key === "unitScale" && ((value as number) < 0.1 || (value as number) > 100))
        throw new Error("unitScale must be within 0.1..100.");
      if (
        key === "axes" &&
        (!Array.isArray(value) ||
          value.length !== 3 ||
          value.some((v) => !Number.isSafeInteger(v) || v < 0) ||
          new Set(value).size !== 3)
      )
        throw new Error("axes must contain three distinct non-negative integer indices.");
    }
  } else if (action === "group") {
    if (args.id !== null) textArg(args.id, "id");
    if (args.collapsed === undefined && args.focus === undefined) throw new Error("Provide collapsed or focus.");
    for (const key of ["collapsed", "focus"])
      if (args[key] !== undefined && typeof args[key] !== "boolean") throw new Error(`${key} must be boolean.`);
    if (args.id === null && (args.focus !== true || args.collapsed !== undefined))
      throw new Error("Root only supports focus:true.");
  } else if (action === "timeline") {
    if (!("range" in args)) throw new Error("Provide a range or null.");
    if (args.range !== undefined && args.range !== null) {
      if (!isRecord(args.range) || Object.keys(args.range).some((k) => !["start", "end"].includes(k)))
        throw new Error("range must contain start and end.");
      if (numberArg(args.range.end, "end") < numberArg(args.range.start, "start"))
        throw new Error("Range end precedes start.");
    }
  }
}
