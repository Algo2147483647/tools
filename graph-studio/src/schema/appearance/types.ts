import type { GraphChartType } from "../../graph/types";

// Data shapes for definition.json. Defaults and constraints live in JSON.
// Update these types when changing field structure, enum values, or tuple lengths.
export type GraphAppearance = {
  version: 1;
  canvas: {
    padding: [number, number];
    minSize: [number, number];
    spacing: { columnGap: number; rowGap: number; edgeLaneGap: number };
  };
  nodes: {
    widths: [number, number];
    height: number;
    spacing: {
      channel: number;
    };
    spread: number;
    width: number;
  };
  display: {
    titleAlign: "left" | "center";
    titleOverflow: "ellipsis" | "clip" | "visible";
    titleWrap: boolean;
    edgeArrowStyle: "filled" | "open";
    showNodeDots: boolean;
    showEdgeLabels: boolean;
    showEdgeLabelBorders: boolean;
    showGroupStats: boolean;
    showGroupBorders: boolean;
    nodeCornerRadius: number;
    nodeShadow: boolean;
    shadowBlur: number;
    shadowOffset: number;
    shadowOpacity: number;
    sankeyLinkOpacity: number;
  };
  cssVars: Record<string, string>;
  css: string;
  palette: {
    categories: Array<[number, number, number]>;
    groups: Array<Array<string>>;
  };
  performance: {
    denseThresholds: [number, number, number];
    denseShadows: "preserve" | "disable";
  };
};
export type GraphGeometryAppearance = Pick<GraphAppearance, "canvas" | "nodes">;
export type GraphDisplayAppearance = GraphAppearance["display"];
export type TimelineViewSettings = {
  orientation: "vertical" | "horizontal";
  edgeRouting: "avoid" | "direct";
  typeColors: Record<string, string>;
  intervalWidth: number;
  intervalTitle: "outside" | "inside" | "hidden";
  intervalAlign: "start" | "center" | "end";
  intervalStyle: "soft" | "solid" | "outline";
  intervalBorder: "auto" | "none" | "solid" | "dashed";
  intervalBorderWidth: number;
  intervalBorderColor: string;
  intervalRadius: number;
  intervalTextColor: string;
  intervalTextColorMode: "theme" | "event" | "custom";
  pointMarker: {
    visible: boolean;
    shape: "auto" | "circle" | "square" | "diamond";
    size: number;
    fill: string;
    borderColor: string;
    borderWidth: number;
  };
  anchorMarker: {
    visible: boolean;
    shape: "auto" | "circle" | "square" | "diamond";
    size: number;
    fill: string;
    borderColor: string;
    borderWidth: number;
  };
  pointTextColor: string;
  pointDateVisible: boolean;
  pointDateColor: string;
  leaderStyle: "none" | "solid" | "dashed";
  leaderColor: string;
  leaderWidth: number;
  relativeTickStep: number;
  axis: "linear" | "adaptive";
  tickStep: number;
  tickUnit: "auto" | "second" | "minute" | "hour" | "day" | "week" | "month" | "year";
  compactness: number;
  locked: boolean;
  pins: Record<string, number>;
};
export type TimelineMarkerSettings = TimelineViewSettings["pointMarker"];
export type TimelineTickUnit = TimelineViewSettings["tickUnit"];
export type ChartDisplayOptions = {
  showNodeDetail: boolean;
  hideNodeBorders: boolean;
  alignNodeWidthsToMax: boolean;
};

export interface SankeyStyle {
  nodes: { id: string; color: string }[];
}

export interface SpatialStyle {
  nodes: {
    id: string;
    color?: string;
    radius?: number;
    opacity?: number;
    hollow?: boolean;
    label?: boolean;
    labelPriority?: number;
  }[];
  edges: {
    source: string;
    target: string;
    color?: string;
    width?: number;
    dashed?: boolean;
    directed?: boolean;
  }[];
  legend: {
    title: string;
    description: string;
    items: { label: string; radius: number; opacity: number; hollow: boolean }[];
  };
}

export interface ChartStyle extends ChartDisplayOptions {
  appearance: GraphAppearance;
  timeline?: TimelineViewSettings;
  spatial?: SpatialStyle;
  sankey?: SankeyStyle;
}

export type ChartStyles = Record<GraphChartType, ChartStyle>;

export interface ChartStyleDocument {
  format: "graph-studio-style";
  version: 1;
  chartType: GraphChartType;
  style: ChartStyle;
}
export type ChartStyleDocuments = Record<GraphChartType, ChartStyleDocument>;
