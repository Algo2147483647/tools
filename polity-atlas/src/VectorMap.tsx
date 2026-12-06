import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three';
import type { Region } from './domain';
import { useTerritoryLayers } from './useTerritoryLayers';
import { selectTerritoryLevel, type TerritoryLevel } from './territoryLod';
import { vectorToLonLat } from './geo';
import { mapLevels, pixelsPerMeter, selectMapLod, toleranceMeters, type MapLod } from './mapLod';
import { drawMap, prepareBasemap, type Basemap, type MapFrame, type PreparedBasemap } from './mapRenderer';

export function VectorMap({ canvas, timingOutput, maps, onDetailNeeded, regions, selected }: {
  canvas: HTMLCanvasElement | null; maps: Partial<Record<MapLod, Basemap>>;
  timingOutput: HTMLOutputElement | null;
  onDetailNeeded: (level: MapLod) => void; regions: Region[]; selected: string;
}) {
  const { camera, size, invalidate } = useThree();
  const [territoryLevel, setTerritoryLevel] = useState<TerritoryLevel>('10km');
  const [coastLevel, setCoastLevel] = useState<MapLod>('10km');
  const currentLod = useRef<MapLod>('10km');
  // Keep the last coherent map/layer pair interactive while finer data is prepared.
  const displayed = useRef<{ regions: Region[]; lod: MapLod; map: Basemap; layers: typeof layers } | null>(null);
  const lastDraw = useRef<{ key: string; map: Basemap | null; layers: unknown } | null>(null);
  const cache = useRef(new WeakMap<Basemap, PreparedBasemap>());
  const { layers, profile, ready } = useTerritoryLayers(regions, selected, territoryLevel, coastLevel, invalidate);

  useFrame(() => {
    if (!canvas) return;
    const distance = camera.position.length();
    const scale = pixelsPerMeter(distance, size.height, (camera as PerspectiveCamera).fov);
    const nextTerritoryLevel = selectTerritoryLevel(scale, territoryLevel);
    if (nextTerritoryLevel !== territoryLevel) setTerritoryLevel(nextTerritoryLevel);
    canvas.dataset.territoryLodTarget = nextTerritoryLevel;
    canvas.dataset.territoryProfile = JSON.stringify(profile);
    currentLod.current = selectMapLod(scale, currentLod.current);
    const desiredLod = currentLod.current;
    if (desiredLod !== '10km' && !maps[desiredLod]) onDetailNeeded(desiredLod);
    // Keep loaded coarser detail visible while the requested level loads.
    const lod = mapLevels.slice(0, mapLevels.indexOf(desiredLod) + 1).reverse().find(level => maps[level]);
    if (lod && lod !== coastLevel) setCoastLevel(lod);
    if (lod && lod === coastLevel && ready) displayed.current = { regions, lod, map: maps[lod]!, layers };
    const previous = displayed.current?.regions === regions ? displayed.current : null;
    const map = previous?.map ?? (lod ? maps[lod]! : null);
    const drawLayers = previous?.layers ?? [];
    const drawnLod = previous?.lod ?? lod;
    canvas.dataset.mapLodTarget = desiredLod;
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    const width = Math.round(size.width * dpr), height = Math.round(size.height * dpr);
    const key = `${width},${height},${camera.position.x},${camera.position.y},${camera.position.z},${(camera as PerspectiveCamera).fov}`;
    if (lastDraw.current?.key === key && lastDraw.current.map === map && lastDraw.current.layers === drawLayers) return;
    lastDraw.current = { key, map, layers: drawLayers };
    const start = performance.now();
    if (map && !cache.current.has(map)) cache.current.set(map, prepareBasemap(map));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const [lon, lat] = vectorToLonLat(camera.position);
    const frame: MapFrame = { width, height, dpr, distance, fov: (camera as PerspectiveCamera).fov, lon, lat, selected };
    const ctx = canvas.getContext('2d');
    const preparationMs = performance.now() - start;
    const phases = ctx ? drawMap(ctx, map ? cache.current.get(map)! : null, drawLayers, frame) : null;
    const elapsed = performance.now() - start;
    canvas.dataset.mapLod = drawnLod ?? 'loading';
    canvas.dataset.mapPreparing = String(!ready || coastLevel !== lod);
    canvas.dataset.cameraDistance = String(distance);
    canvas.dataset.mapToleranceMeters = drawnLod ? String(toleranceMeters(drawnLod)) : '';
    canvas.dataset.drawMs = elapsed.toFixed(1);
    canvas.dataset.drawProfile = JSON.stringify({ ...phases, preparationMs, totalMs: elapsed });
    if (timingOutput) {
      timingOutput.textContent = `Render ${elapsed.toFixed(1)} ms`;
      timingOutput.title = `Latest CPU map draw (not GPU presentation or page loading).\nPreparation: ${preparationMs.toFixed(1)} ms\nLand: ${(phases?.landMs ?? 0).toFixed(1)} ms\nCoast: ${(phases?.coastMs ?? 0).toFixed(1)} ms\nTerritories: ${(phases?.territoriesMs ?? 0).toFixed(1)} ms`;
    }
  });
  return null;
}
