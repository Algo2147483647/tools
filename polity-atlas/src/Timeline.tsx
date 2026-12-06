import { useEffect, useState } from 'react';
import { dateFromDayNumber, dateSchema, dayNumber, errorText, formatDate, type HistoricalDate } from './domain';
import { changeTimelineYear, TIMELINE_START_YEAR, withinTimeline } from './calendar';

// This control knows only calendar dates, never polity or event records.
export function Timeline({ date, today, coordinates, onChange }: {
  date: HistoricalDate;
  today: HistoricalDate;
  coordinates: [number, number] | null;
  onChange: (date: HistoricalDate) => void;
}) {
  const [year, setYear] = useState(String(date.year));
  const [month, setMonth] = useState(String(date.month ?? 1));
  const [day, setDay] = useState(String(date.day ?? 1));
  const [error, setError] = useState('');
  useEffect(() => {
    setYear(String(date.year)); setMonth(String(date.month ?? 1)); setDay(String(date.day ?? 1)); setError('');
  }, [date]);

  function commitDate() {
    const parsed = dateSchema.safeParse({ year: Number(year), month: Number(month), day: Number(day) });
    if (!parsed.success) { setError(errorText(parsed.error)); return; }
    if (!withinTimeline(parsed.data, today)) {
      setError(`Enter a date from ${TIMELINE_START_YEAR}-01-01 through ${today.year}-${String(today.month).padStart(2, '0')}-${String(today.day).padStart(2, '0')}.`);
      return;
    }
    onChange(parsed.data);
  }

  const currentDay = dayNumber(date);
  return <section className="timeline" aria-label="Historical time">
    <div className="time-heading"><strong>{formatDate(date)}</strong>{coordinates && <span className="map-coordinates" aria-label="Map coordinates">{Math.abs(coordinates[1]).toFixed(2)}° {coordinates[1] >= 0 ? 'N' : 'S'} · {Math.abs(coordinates[0]).toFixed(2)}° {coordinates[0] >= 0 ? 'E' : 'W'}</span>}</div>
    <div className="slider-row"><span>{TIMELINE_START_YEAR}</span><input aria-label="Historical year" type="range" min={TIMELINE_START_YEAR} max={today.year} step="1" value={date.year} onChange={e => onChange(changeTimelineYear(date, Number(e.target.value), today))}/><span>{today.year}</span></div>
    <div className="date-controls"><form onSubmit={e => { e.preventDefault(); commitDate(); }}>
      <label>Year<input aria-label="Year" inputMode="numeric" value={year} onChange={e => setYear(e.target.value)}/></label>
      <label>Month<input aria-label="Month" inputMode="numeric" value={month} onChange={e => setMonth(e.target.value)}/></label>
      <label>Day<input aria-label="Day" inputMode="numeric" value={day} onChange={e => setDay(e.target.value)}/></label>
      <button type="submit">Apply</button>
    </form><div className="step-buttons">
      <button disabled={currentDay <= dayNumber({ year: TIMELINE_START_YEAR })} onClick={() => onChange(dateFromDayNumber(currentDay - 1))} aria-label="Previous day" title="Previous day">←</button>
      <button disabled={currentDay >= dayNumber(today)} onClick={() => onChange(dateFromDayNumber(currentDay + 1))} aria-label="Next day" title="Next day">→</button>
    </div></div>
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}
