import { dayNumber, daysInMonth, type HistoricalDate } from './domain';

export const TIMELINE_START_YEAR = 1500;

export function localToday(): HistoricalDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function withinTimeline(date: HistoricalDate, today: HistoricalDate) {
  return dayNumber(date) >= dayNumber({ year: TIMELINE_START_YEAR }) && dayNumber(date) <= dayNumber(today);
}

export function changeTimelineYear(date: HistoricalDate, year: number, today: HistoricalDate): HistoricalDate {
  const month = date.month ?? 1;
  const next = { year: Math.max(TIMELINE_START_YEAR, Math.min(today.year, year)), month, day: 1 };
  next.day = Math.min(date.day ?? 1, daysInMonth(next.year, month));
  return dayNumber(next) > dayNumber(today) ? { ...today } : next;
}

export function advanceHalfYear(date: HistoricalDate, today: HistoricalDate): HistoricalDate {
  const index = date.year * 12 + (date.month ?? 1) - 1 + 6;
  const year = Math.floor(index / 12), month = index % 12 + 1;
  const next = { year, month, day: Math.min(date.day ?? 1, daysInMonth(year, month)) };
  return dayNumber(next) > dayNumber(today) ? { ...today } : next;
}
