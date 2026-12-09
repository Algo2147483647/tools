import type { GraphAppearance } from "../../schema/appearance/defaults";
import type { GraphChartType } from "../../graph/types";
import type { TimelineViewSettings } from "../../schema/appearance/types";
import {
  mapChartTypes,
  chartStylesEqual,
  type ChartStyle,
  type ChartStyles,
  type ChartDisplayOptions,
} from "../../schema/appearance/styles";

type ChartOverrides = Pick<ChartStyle, "spatial" | "sankey">;

interface AppearanceTransaction {
  label: string;
  before: GraphAppearance;
  after: GraphAppearance;
  beforeDisplay?: ChartDisplayOptions;
  afterDisplay?: ChartDisplayOptions;
  overrides?: { before: ChartOverrides; after: ChartOverrides };
  beforeTimeline?: TimelineViewSettings;
  afterTimeline?: TimelineViewSettings;
}

interface AppearanceHistory extends ChartStyle {
  undoStack: AppearanceTransaction[];
  redoStack: AppearanceTransaction[];
}

type AppearanceHistoryAction =
  | { type: "replace"; style: ChartStyle }
  | {
      type: "commit";
      appearance: GraphAppearance;
      label: string;
      display?: ChartDisplayOptions;
      overrides?: ChartOverrides;
      timeline?: { before: TimelineViewSettings; after: TimelineViewSettings };
    }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "toggleDisplay"; key: "showNodeDetail" | "hideNodeBorders" | "alignNodeWidthsToMax" };

function createAppearanceHistory(style: ChartStyle): AppearanceHistory {
  return { ...style, undoStack: [], redoStack: [] };
}

type ChartPreferencesState = Record<GraphChartType, AppearanceHistory>;

export function createChartPreferences(styles: ChartStyles): ChartPreferencesState {
  return mapChartTypes((type) => createAppearanceHistory(styles[type]));
}

export function getChartStyles(state: ChartPreferencesState): ChartStyles {
  return mapChartTypes((type) => {
    const { undoStack: _undo, redoStack: _redo, ...style } = state[type];
    return style;
  });
}

export function chartPreferencesReducer(
  state: ChartPreferencesState,
  input: { chartType: GraphChartType; action: AppearanceHistoryAction },
): ChartPreferencesState {
  const history = appearanceHistoryReducer(state[input.chartType], input.action);
  return history === state[input.chartType] ? state : { ...state, [input.chartType]: history };
}

function appearanceHistoryReducer(state: AppearanceHistory, action: AppearanceHistoryAction): AppearanceHistory {
  switch (action.type) {
    case "replace":
      return createAppearanceHistory(action.style);
    case "toggleDisplay":
      return { ...state, [action.key]: !state[action.key] };
    case "commit": {
      const beforeDisplay = {
        showNodeDetail: state.showNodeDetail,
        hideNodeBorders: state.hideNodeBorders,
        alignNodeWidthsToMax: state.alignNodeWidthsToMax,
      };
      const beforeOverrides: ChartOverrides = { spatial: state.spatial, sankey: state.sankey };
      const afterOverrides = action.overrides ?? beforeOverrides;
      if (
        chartStylesEqual(
          {
            appearance: state.appearance,
            ...beforeDisplay,
            timeline: action.timeline?.before ?? state.timeline,
            ...beforeOverrides,
          },
          {
            appearance: action.appearance,
            ...(action.display ?? beforeDisplay),
            timeline: action.timeline?.after ?? state.timeline,
            ...afterOverrides,
          },
        )
      )
        return state;
      const transaction = {
        label: action.label,
        before: state.appearance,
        after: action.appearance,
        ...(action.display ? { beforeDisplay, afterDisplay: action.display } : {}),
        ...(action.overrides ? { overrides: { before: beforeOverrides, after: afterOverrides } } : {}),
        ...(action.timeline
          ? {
              beforeTimeline: structuredClone(action.timeline.before),
              afterTimeline: structuredClone(action.timeline.after),
            }
          : {}),
      };
      return {
        ...state,
        ...action.display,
        appearance: action.appearance,
        ...(action.timeline ? { timeline: action.timeline.after } : {}),
        ...action.overrides,
        undoStack: [...state.undoStack, transaction].slice(-100),
        redoStack: [],
      };
    }
    case "undo": {
      const transaction = state.undoStack.at(-1);
      return transaction
        ? {
            ...state,
            appearance: transaction.before,
            ...transaction.beforeDisplay,
            ...transaction.overrides?.before,
            ...(transaction.beforeTimeline ? { timeline: transaction.beforeTimeline } : {}),
            undoStack: state.undoStack.slice(0, -1),
            redoStack: [...state.redoStack, transaction],
          }
        : state;
    }
    case "redo": {
      const transaction = state.redoStack.at(-1);
      return transaction
        ? {
            ...state,
            appearance: transaction.after,
            ...transaction.afterDisplay,
            ...transaction.overrides?.after,
            ...(transaction.afterTimeline ? { timeline: transaction.afterTimeline } : {}),
            undoStack: [...state.undoStack, transaction].slice(-100),
            redoStack: state.redoStack.slice(0, -1),
          }
        : state;
    }
  }
}
