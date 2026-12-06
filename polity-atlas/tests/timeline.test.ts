import { afterEach, describe, expect, it, vi } from 'vitest';
import { advanceHalfYear, changeTimelineYear, localToday, TIMELINE_START_YEAR, withinTimeline } from '../src/calendar';

afterEach(() => vi.useRealTimers());
describe('Independent calendar timeline', () => {
  it('advances six calendar months with valid month ends and a today limit', () => {
    const today = {year:2026,month:12,day:6};
    expect(advanceHalfYear({year:1980,month:1,day:15},today)).toEqual({year:1980,month:7,day:15});
    expect(advanceHalfYear({year:1980,month:7,day:15},today)).toEqual({year:1981,month:1,day:15});
    expect(advanceHalfYear({year:1979,month:8,day:31},today)).toEqual({year:1980,month:2,day:29});
    expect(advanceHalfYear({year:1980,month:8,day:31},today)).toEqual({year:1981,month:2,day:28});
    expect(advanceHalfYear({year:2026,month:8,day:31},today)).toEqual(today);
  });
  it('takes today from the local clock, including a new calendar year', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2031, 0, 1, 0, 1));
    expect(localToday()).toEqual({ year: 2031, month: 1, day: 1 });
    expect(TIMELINE_START_YEAR).toBe(1500);
  });
  it('accepts only dates from 1500-01-01 through today', () => {
    const today = { year: 2026, month: 12, day: 6 };
    expect(withinTimeline({ year: 1499, month: 12, day: 31 }, today)).toBe(false);
    expect(withinTimeline({ year: 1500, month: 1, day: 1 }, today)).toBe(true);
    expect(withinTimeline(today, today)).toBe(true);
    expect(withinTimeline({ year: 2026, month: 12, day: 7 }, today)).toBe(false);
  });
  it('changes the year while keeping the month/day valid', () => {
    const today = { year: 2026, month: 12, day: 6 };
    expect(changeTimelineYear({ year: 1940, month: 2, day: 29 }, 1941, today)).toEqual({ year: 1941, month: 2, day: 28 });
    expect(changeTimelineYear({ year: 1940, month: 8, day: 15 }, 1947, today)).toEqual({ year: 1947, month: 8, day: 15 });
  });
  it('does not let the year slider select a date after today', () => {
    const today = { year: 2026, month: 3, day: 2 };
    expect(changeTimelineYear({ year: 1940, month: 12, day: 31 }, 2026, today)).toEqual(today);
  });
});
