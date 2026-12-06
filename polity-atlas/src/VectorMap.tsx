import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { MultiLineString } from 'geojson';
import type { PerspectiveCamera } from 'three';
import type { Region } from './domain';
import { sphericalGeometry, vectorToLonLat } from './geo';
import { fineErrorPixels, selectMapLod, type MapLod } from './mapLod';
import { drawMap, prepareBasemap, type Basemap, type MapFrame, type PreparedBasemap } from './mapRenderer';

export function VectorMap({ canvas, timingOutput, medium, fine, original, onDetailNeeded, regions, selected }: {
  canvas: HTMLCanvasElement | null; medium: Basemap | null; fine: Basemap | null; original: Basemap | null;
  timingOutput: HTMLOutputElement | null;
  onDetailNeeded: (level: 'fine' | 'original') => void; regions: Region[]; selected: string;
}) {
  const { camera, size } = useThree();
  const currentLod = useRef<MapLod>('medium');
  const lastDraw = useRef<{ key: string; map: Basemap | null; layers: unknown } | null>(null);
  const cache = useRef(new WeakMap<Basemap, PreparedBasemap>());
  const layers = useMemo(() => [...regions].sort((a, b) => Number(a.polityId === selected) - Number(b.polityId === selected)).map(r => {
    const geometry = sphericalGeometry(r.territory.geometry);
    const lines: MultiLineString = { type: 'MultiLineString', coordinates: geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat() };
    return { ...r, geometry, lines };
  }), [regions, selected]);

  useFrame(() => {
    if (!canvas) return;
    const distance = camera.position.length();
    const errorPixels = fineErrorPixels(distance, size.height, (camera as PerspectiveCamera).fov);
    currentLod.current = selectMapLod(errorPixels, currentLod.current);
    const desiredLod = currentLod.current;
    if ((desiredLod === 'fine' || desiredLod === 'original') && !fine) onDetailNeeded('fine');
    if (desiredLod === 'original' && !original) onDetailNeeded('original');
    const map = desiredLod === 'original' && original ? original
      : (desiredLod === 'fine' || desiredLod === 'original') && fine ? fine
      : medium;
    const lod = map === original && original ? 'original' : map === fine && fine ? 'fine' : map ? 'medium' : 'loading';
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    const width = Math.round(size.width * dpr), height = Math.round(size.height * dpr);
    const key = `${width},${height},${camera.position.x},${camera.position.y},${camera.position.z},${(camera as PerspectiveCamera).fov}`;
    if (lastDraw.current?.key === key && lastDraw.current.map === map && lastDraw.current.layers === layers) return;
    lastDraw.current = { key, map, layers };
    const start = performance.now();
    if (map && !cache.current.has(map)) cache.current.set(map, prepareBasemap(map));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const [lon, lat] = vectorToLonLat(camera.position);
    const frame: MapFrame = { width, height, dpr, distance, fov: (camera as PerspectiveCamera).fov, lon, lat, selected };
    const ctx = canvas.getContext('2d');
    const preparationMs = performance.now() - start;
    const phases = ctx ? drawMap(ctx, map ? cache.current.get(map)! : null, layers, frame) : null;
    const elapsed = performance.now() - start;
    canvas.dataset.mapLod = lod;
    canvas.dataset.drawMs = elapsed.toFixed(1);
    canvas.dataset.drawProfile = JSON.stringify({ ...phases, preparationMs, totalMs: elapsed });
    if (timingOutput) {
      timingOutput.textContent = `Render ${elapsed.toFixed(1)} ms`;
      timingOutput.title = `Latest CPU map draw (not GPU presentation or page loading).\nPreparation: ${preparationMs.toFixed(1)} ms\nLand: ${(phases?.landMs ?? 0).toFixed(1)} ms\nCoast: ${(phases?.coastMs ?? 0).toFixed(1)} ms\nTerritories: ${(phases?.territoriesMs ?? 0).toFixed(1)} ms`;
    }
  });
  return null;
}
