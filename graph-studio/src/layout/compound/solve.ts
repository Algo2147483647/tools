import type { PreparedCompound } from "./prepare";
import { layoutCompoundHierarchy } from "./hierarchy-layout";
import { arrangeCompound } from "./automatic";
import type { LayoutProblem, LayoutResult } from "./layout-plan";

export type CompoundSolveInput = Pick<PreparedCompound, "problem" | "sizes" | "theme">;
export interface CompoundSolution {
  problem: LayoutProblem;
  result: LayoutResult;
}
export function solveCompound(input: CompoundSolveInput): CompoundSolution {
  const placement = layoutCompoundHierarchy(
    input.problem.projection,
    input.sizes,
    input.theme,
    input.problem.showLabels,
    input.problem.labelSizes,
  );
  const problem: LayoutProblem = {
    ...input.problem,
    baseline: {
      boxes: Object.fromEntries(placement.boxes),
      routes: {},
      width: Math.max(placement.width, input.problem.minimumCanvas?.width ?? 0),
      height: Math.max(placement.height, input.problem.minimumCanvas?.height ?? 0),
    },
  };
  const result = arrangeCompound(problem);
  return { problem: { ...problem, baseline: result.geometry }, result };
}
