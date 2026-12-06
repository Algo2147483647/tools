import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt, datasetSchema, dayNumber, type HistoricalDate } from '../src/domain';
import { sphericalGeometry } from '../src/geo';

const polity = datasetSchema.parse(JSON.parse(readFileSync('public/data/deutsches-reich.json', 'utf8'))).polities[0];
const at = (date: HistoricalDate, point: [number, number]) => polity.territories.some(t => activeAt(t.period, date) && geoContains(sphericalGeometry(t.geometry), point));
const front = (date: string, point: [number, number]) => geoContains(sphericalGeometry(polity.territories.find(t => t.id === `front-${date}`)!.geometry), point);

describe('Deutsches Reich data', () => {
  it('keeps the event identity in one independent data file', () => {
    expect(polity.id).toBe('germany-nazi-government');
    expect(polity.name).toBe('Deutsches Reich');
    const placeholders = JSON.parse(readFileSync('public/data/wartime-polities.json', 'utf8'));
    expect(placeholders.polities.some((p: { id: string }) => p.id === polity.id)).toBe(false);
    expect(polity.territories).toHaveLength(15);
  });

  it('does not backdate Austria, the Sudetenland or the occupation of Prague', () => {
    expect(at({ year: 1938, month: 3, day: 12 }, [16.37, 48.21])).toBe(false);
    expect(at({ year: 1938, month: 3, day: 13 }, [16.37, 48.21])).toBe(true);
    expect(at({ year: 1938, month: 10, day: 9 }, [14.05, 50.66])).toBe(false);
    expect(at({ year: 1938, month: 10, day: 10 }, [14.05, 50.66])).toBe(true);
    expect(at({ year: 1939, month: 3, day: 14 }, [14.44, 50.08])).toBe(false);
    expect(at({ year: 1939, month: 3, day: 16 }, [14.44, 50.08])).toBe(true);
  });

  it('separates Danish mainland and Bornholm boundaries, excluding overseas territories', () => {
    expect(at({ year: 1940, month: 4, day: 9 }, [12.56, 55.68])).toBe(true);
    expect(at({ year: 1940, month: 4, day: 9 }, [14.93, 55.13])).toBe(false);
    expect(at({ year: 1940, month: 4, day: 10 }, [14.93, 55.13])).toBe(true);
    expect(at({ year: 1945, month: 5, day: 5 }, [12.56, 55.68])).toBe(false);
    expect(at({ year: 1945, month: 5, day: 8 }, [14.93, 55.13])).toBe(true);
    expect(at({ year: 1945, month: 5, day: 9 }, [14.93, 55.13])).toBe(false);
    for (const p of [[-51, 65], [-7, 62], [15, 78]] as [number, number][]) expect(at({ year: 1941 }, p)).toBe(false);
  });

  it('preserves unknown periods rather than interpolating war fronts or filling the Saar offensive', () => {
    expect(at({ year: 1934 }, [13.4, 52.52])).toBe(false);
    expect(at({ year: 1939, month: 9, day: 15 }, [6.85, 49.25])).toBe(false);
    for (const t of polity.territories.filter(t => t.id.startsWith('front-'))) {
      expect(dayNumber(t.period.end!) - dayNumber(t.period.start)).toBe(1);
      expect(activeAt(t.period, t.period.start)).toBe(true);
      expect(activeAt(t.period, t.period.end!)).toBe(false);
    }
    expect(at({ year: 1945, month: 3, day: 2 }, [13.4, 52.52])).toBe(false);
  });

  it('represents the retreat without classifying neutral or independent Axis capitals as German control', () => {
    expect(at({ year: 1943, month: 7, day: 1 }, [13.4, 52.52])).toBe(true);
    expect(front('1943-07-01', [21, 52.2])).toBe(true);
    expect(front('1945-03-01', [13.4, 52.52])).toBe(true);
    expect(front('1945-05-01', [13.4, 52.52])).toBe(false);
    expect(front('1945-05-01', [14.44, 50.08])).toBe(true);
    for (const date of ['1943-07-01', '1944-09-01', '1945-03-01', '1945-05-01']) {
      for (const p of [[-.13, 51.5], [7.45, 46.95], [18.07, 59.33], [26.1, 44.43], [23.32, 42.7]] as [number, number][]) expect(front(date, p), `${date} ${p}`).toBe(false);
    }
    expect(front('1943-07-01', [19.04, 47.5])).toBe(false);
    expect(front('1944-09-01', [19.04, 47.5])).toBe(true);
  });

  it('does not darken stable occupied areas by duplicating a dated front observation', () => {
    for (const point of [[10.75, 59.91], [12.56, 55.68], [13.4, 52.52]] as [number, number][]) {
      const hits = polity.territories.filter(t => activeAt(t.period, { year: 1943, month: 7, day: 1 }) && geoContains(sphericalGeometry(t.geometry), point));
      expect(hits).toHaveLength(1);
    }
  });
});
