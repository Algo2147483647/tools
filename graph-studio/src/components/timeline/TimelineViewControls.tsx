import { getTimelineClock } from "../../graph/timeline/clock";
import type { StudioViewProps } from "../studio/types";
import TimelineRangeFilter from "./TimelineRangeFilter";
export default function TimelineViewControls({ session, viewport }: Pick<StudioViewProps, "session" | "viewport">) {
  const canLocate = Boolean(viewport.focusedKey && viewport.stage?.nodeMap[viewport.focusedKey]);
  return (
    <section className="timeline-view-controls" aria-label="Timeline view">
      <TimelineRangeFilter
        clock={getTimelineClock(session.state.dag?.metadata)}
        range={viewport.activeTimelineRange}
        onChange={viewport.changeTimelineRange}
      />
      <div className="workbench-actions">
        <button
          className="studio-button"
          disabled={!canLocate}
          onClick={() => {
            if (viewport.focusedKey) viewport.zoom.locateNode(viewport.focusedKey);
          }}
        >
          Locate selected event
        </button>
        <button className="studio-button" onClick={viewport.showAll}>
          Show all events
        </button>
      </div>
    </section>
  );
}
