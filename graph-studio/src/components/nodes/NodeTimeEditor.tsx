import { sanitizeTimelineClock, timelineClockCaption, type TimelineClock } from "../../graph/timeline/clock";
import { parseNodeTimeline } from "../../graph/timeline/time";

interface NodeTimeEditorProps {
  time: unknown;
  clock?: TimelineClock;
  readOnly: boolean;
  referenceTime?: number;
  onChange: (time: unknown) => void;
}

/** Keep incomplete text in the draft; only Save commits and validates it. */
export default function NodeTimeEditor({
  time,
  readOnly,
  referenceTime,
  clock = sanitizeTimelineClock(null),
  onChange,
}: NodeTimeEditorProps) {
  const value = time && typeof time === "object" && !Array.isArray(time) ? (time as Record<string, unknown>) : {};
  const mode = time === undefined ? "none" : "at" in value ? "instant" : value.end === null ? "ongoing" : "range";
  const relative = clock.mode === "relative";
  const start = value.at ?? value.start ?? "";
  const end = value.end ?? "";
  const inputValue = (v: unknown) => (typeof v === "number" || typeof v === "string" ? String(v) : "");
  const numeric = (v: unknown) =>
    relative && typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : v;
  const makeTime = (next: string, from: unknown, to: unknown) =>
    next === "none"
      ? undefined
      : {
          ...(relative ? { basis: "relative" } : {}),
          ...(next === "instant"
            ? { at: numeric(from) }
            : { start: numeric(from), end: next === "ongoing" ? null : numeric(to) }),
        };
  const parsed = parseNodeTimeline({ time }, referenceTime, clock);

  return (
    <section className="node-detail-section">
      <h2 className="node-detail-section-title">Event time</h2>
      {readOnly ? (
        <>
          <p className="node-detail-text">{parsed.label}</p>
          {parsed.status === "invalid" && <p className="node-detail-error">{parsed.message}</p>}
        </>
      ) : (
        <>
          <div className="node-time-editor">
            <label>
              Event kind
              <select
                className="node-detail-editor"
                aria-label="Event time kind"
                value={mode}
                onChange={(event) => {
                  const next = event.currentTarget.value;
                  onChange(makeTime(next, start, end));
                }}
              >
                <option value="none">Undated</option>
                <option value="instant">Instant event</option>
                <option value="range">Time interval</option>
                {!relative && <option value="ongoing">Ongoing event</option>}
              </select>
            </label>
            {mode !== "none" && (
              <label>
                {mode === "instant" ? "Time" : "Start"}
                <input
                  className="node-detail-editor"
                  aria-label={mode === "instant" ? "Event time" : "Event start"}
                  type="text"
                  spellCheck={false}
                  placeholder={relative ? "0 / -2 / 0.5" : "1969-07-16 or 1969-07-16T13:32:00Z"}
                  value={inputValue(start)}
                  onChange={(event) => onChange(makeTime(mode, event.currentTarget.value, end))}
                />
              </label>
            )}
            {mode === "range" && (
              <label>
                End
                <input
                  className="node-detail-editor"
                  aria-label="Event end"
                  type="text"
                  spellCheck={false}
                  placeholder={relative ? "6" : "1969-07-24T16:50:35Z"}
                  value={inputValue(end)}
                  onChange={(event) => onChange(makeTime("range", start, event.currentTarget.value))}
                />
              </label>
            )}
          </div>
          <p className="node-detail-editor-hint">
            {relative
              ? `${timelineClockCaption(clock)} · Numeric values support zero, negatives and decimals.`
              : `Use YYYY, YYYY-MM or YYYY-MM-DD; ISO date-times require Z or an offset. BCE uses astronomical years (221 BCE = -000220). Ongoing events extend to ${referenceTime === undefined ? "the current time" : new Date(referenceTime).toISOString()}.`}
          </p>
          {parsed.status === "invalid" && (
            <p className="node-detail-error" role="status">
              {parsed.message}
            </p>
          )}
        </>
      )}
    </section>
  );
}
