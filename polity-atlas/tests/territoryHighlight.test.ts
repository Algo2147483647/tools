import { expect, it } from 'vitest';
import { drawMap, type DrawLayer } from '../src/mapRenderer';

it('paints the exact selected territory last and leaves its sibling distinguishable', () => {
  const fills: { color: string; alpha: number }[] = [];
  const strokes: { color: string; width: number }[] = [];
  const target = { fillStyle: '', strokeStyle: '', globalAlpha: 1, lineWidth: 1 };
  const ctx = new Proxy(target, {
    get(object, key) {
      if (key === 'fill') return () => fills.push({ color: object.fillStyle, alpha: object.globalAlpha });
      if (key === 'stroke') return () => strokes.push({ color: object.strokeStyle, width: object.lineWidth });
      return key in object ? object[key as keyof typeof object] : () => {};
    },
  }) as unknown as CanvasRenderingContext2D;
  const geometry = { type: 'Polygon' as const, coordinates: [[[0, 0], [0, 5], [5, 5], [5, 0], [0, 0]]] };
  const layer = (key: string, color: string): DrawLayer => ({ key, color, polityId: 'same-polity', geometry,
    asset: { url: 'https://example.com/geometry.json', hash: key, hasCoast: false }, geometryAt: () => geometry,
    lines: { type: 'MultiLineString', coordinates: geometry.coordinates },
    territory: { id: key, controlType: 'direct', geometry, period: { start: { year: 1900 }, end: null } },
  });
  const layers = [layer('chosen', '#ff0000'), layer('sibling', '#00ff00')];
  drawMap(ctx, { land: [], coast: [] }, layers, {
    width: 600, height: 400, dpr: 2, distance: 3.15, fov: 42, lon: 0, lat: 0,
    selected: 'same-polity', highlightedTerritory: 'chosen',
  });
  expect(fills.slice(-2)).toEqual([{ color: '#00ff00', alpha: 0.35 }, { color: '#ff0000', alpha: 0.92 }]);
  expect(strokes.at(-1)).toEqual({ color: '#28251f', width: 5 });
  expect(layers.map(r => r.key)).toEqual(['chosen', 'sibling']);
});
