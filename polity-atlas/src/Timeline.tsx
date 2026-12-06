import { useEffect, useRef, useState } from 'react';
import { dateFromDayNumber, dateSchema, dayNumber, errorText, formatDate, type HistoricalDate } from './domain';
import { advanceHalfYear, changeTimelineYear, TIMELINE_START_YEAR, withinTimeline } from './calendar';
import { DayStepButton } from './DayStepButton';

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
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const playback = useRef({ date, today, onChange });
  playback.current = { date, today, onChange };
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const current = playback.current;
      const next = speed === 0.5 ? advanceHalfYear(current.date, current.today) : changeTimelineYear(current.date, current.date.year + 1, current.today);
      if (dayNumber(next) >= dayNumber(current.today)) setPlaying(false);
      if (dayNumber(next) > dayNumber(current.date)) {
        playback.current = { ...current, date: next };
        current.onChange(next);
      }
    }, speed === 0.5 ? 1000 : 1000 / speed);
    return () => window.clearInterval(timer);
  }, [playing, speed]);
  useEffect(() => {
    setYear(String(date.year)); setMonth(String(date.month ?? 1)); setDay(String(date.day ?? 1)); setError('');
  }, [date]);

  function commitDate() {
    setPlaying(false);
    const parsed = dateSchema.safeParse({ year: Number(year), month: Number(month), day: Number(day) });
    if (!parsed.success) { setError(errorText(parsed.error)); return; }
    if (!withinTimeline(parsed.data, today)) {
      setError(`Enter a date from ${TIMELINE_START_YEAR}-01-01 through ${today.year}-${String(today.month).padStart(2, '0')}-${String(today.day).padStart(2, '0')}.`);
      return;
    }
    onChange(parsed.data);
  }

  const currentDay = dayNumber(date);
  const selectedDay = useRef(currentDay);
  selectedDay.current = currentDay;
  function stepDay(direction: -1 | 1) {
    setPlaying(false);
    const next = selectedDay.current + direction;
    if (next < dayNumber({ year: TIMELINE_START_YEAR }) || next > dayNumber(today)) return false;
    selectedDay.current = next;
    onChange(dateFromDayNumber(next));
    return true;
  }
  return <section className="timeline" aria-label="Historical time">
    <div className="time-heading"><strong>{formatDate(date)}</strong>{coordinates && <span className="map-coordinates" aria-label="Map coordinates">{Math.abs(coordinates[1]).toFixed(2)}° {coordinates[1] >= 0 ? 'N' : 'S'} · {Math.abs(coordinates[0]).toFixed(2)}° {coordinates[0] >= 0 ? 'E' : 'W'}</span>}</div>
    <div className="slider-row"><span>{TIMELINE_START_YEAR}</span><input aria-label="Historical year" type="range" min={TIMELINE_START_YEAR} max={today.year} step="1" value={date.year} onChange={e => { setPlaying(false); onChange(changeTimelineYear(date, Number(e.target.value), today)); }}/><span>{today.year}</span></div>
    <div className="date-controls"><form onSubmit={e => { e.preventDefault(); commitDate(); }}>
      <label>Year<input aria-label="Year" inputMode="numeric" value={year} onChange={e => setYear(e.target.value)}/></label>
      <label>Month<input aria-label="Month" inputMode="numeric" value={month} onChange={e => setMonth(e.target.value)}/></label>
      <label>Day<input aria-label="Day" inputMode="numeric" value={day} onChange={e => setDay(e.target.value)}/></label>
      <button type="submit">Apply</button>
    </form><div className="step-buttons">
      <span className="playback-speed-wrap"><select className="playback-speed" aria-label="Playback speed" title="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
        {[0.5, 1, 2, 4, 5, 8, 10].map(value => <option key={value} value={value}>{value}×</option>)}
      </select></span>
      <DayStepButton disabled={currentDay <= dayNumber({ year: TIMELINE_START_YEAR })} onStep={() => stepDay(-1)} label="Previous day" symbol="≪"/>
      <DayStepButton disabled={currentDay >= dayNumber(today)} onStep={() => stepDay(1)} label="Next day" symbol="≫"/>
      <button className="icon-button playback-button" type="button" aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : `Play: ${speed} years per second`} aria-pressed={playing} disabled={!playing && currentDay >= dayNumber(today)} onClick={() => setPlaying(value => !value)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M8 5v14M16 5v14"/> : <path d="m8 5 10 7-10 7Z"/>}</svg>
      </button>
    </div></div>
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}
