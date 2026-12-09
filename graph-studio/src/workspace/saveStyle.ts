import type { GraphChartType } from "../graph/types";
import type { ChartStyle } from "../schema/appearance/types";
import { createStyleDocument } from "../schema/styleProtocol";
import { saveLinkedWorkspaceDocument } from "./linkedDocument";
import type { WorkspaceFolder } from "./types";
export async function saveWorkspaceStyle(
  workspace: WorkspaceFolder,
  graphPath: string,
  chartType: GraphChartType,
  style: ChartStyle,
  isCurrent = () => true,
) {
  return saveLinkedWorkspaceDocument(
    workspace,
    graphPath,
    { kind: "style", document: createStyleDocument(chartType, style) },
    isCurrent,
  );
}
