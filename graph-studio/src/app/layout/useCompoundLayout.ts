import { useEffect, useMemo, useRef, useState } from "react";
import { prepareCompound, type CompoundInput, type PreparedCompound } from "../../layout/compound/prepare";
import { assembleCompoundScene } from "../../layout/compound/scene";
import type { CompoundSolution } from "../../layout/compound/solve";
import { graphLayoutIdentity, layoutIdentity } from "../../schema/layoutGeometry";
import { useLayoutCache } from "../../layout/runtime/useLayoutCache";
import { LayoutJobChannel } from "../../layout/runtime/job";
import { computeCompound } from "./computeCompound";

export function useCompoundLayout(input: CompoundInput | null, generation: number) {
  const prepared = useMemo(() => (input ? prepareCompound(input) : null), [input]);
  const cache = useLayoutCache<CompoundSolution>(generation);
  const channel = useRef(new LayoutJobChannel());
  const key = prepared ? layoutIdentity([prepared.problem.fingerprint, prepared.problem.stored]) : "";
  const graphKey = useMemo(() => (input ? graphLayoutIdentity(input.dag) : ""), [input?.dag]);
  const scope = useMemo(
    () => (input ? layoutIdentity([generation, graphKey, input.view, input.selectedType]) : ""),
    [generation, graphKey, input?.view, input?.selectedType],
  );
  const [displayed, setDisplayed] = useState<{
    key: string;
    scope: string;
    prepared: PreparedCompound;
    solution: CompoundSolution;
  } | null>(null);
  const [failure, setFailure] = useState({ key: "", scope: "", error: "" });
  const hit = key ? cache.get(key) : undefined;
  useEffect(() => {
    channel.current.cancel();
    if (!prepared) return;
    if (hit) {
      cache.set(key, hit);
      setDisplayed({ key, scope, prepared, solution: hit });
      return;
    }
    const job = channel.current.begin(`${generation}:${key}`);
    const timer = setTimeout(() => {
      void computeCompound(prepared, job.signal)
        .then((solution) => {
          if (!job.current()) return;
          cache.set(key, solution);
          setDisplayed({ key, scope, prepared, solution });
          setFailure({ key, scope, error: "" });
          job.finish();
        })
        .catch((error) => {
          if (!job.current()) return;
          setFailure({ key, scope, error: error instanceof Error ? error.message : "Layout failed." });
          job.finish();
        });
    }, 100);
    return () => {
      clearTimeout(timer);
      channel.current.cancel();
    };
  }, [key, generation, scope]);
  const solution = hit ?? (displayed?.scope === scope ? displayed.solution : null);
  const current = Boolean(hit || (displayed?.scope === scope && displayed.key === key));
  const error = failure.key === key && failure.scope === scope && !current ? failure.error : "";
  const sceneInput = current ? prepared : displayed?.scope === scope ? displayed.prepared : null;
  const stage = useMemo(
    () => (sceneInput && solution ? assembleCompoundScene(sceneInput, solution.result) : null),
    [sceneInput, solution],
  );
  return {
    problem: solution && prepared && current ? { ...prepared.problem, baseline: solution.result.geometry } : null,
    stage,
    quality: solution?.result.quality,
    error,
    loading: Boolean(prepared && !current && !error),
  };
}
