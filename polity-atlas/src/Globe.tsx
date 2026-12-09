import { Canvas, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState } from 'react';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { geoCentroid } from 'd3-geo';
import type { FeatureCollection } from 'geojson';
import type { Region } from './domain';
import { lonLatToVector, sphericalGeometry, vectorToLonLat } from './geo';
import { EventMarkers } from './EventMarkers';
import type { PointEvent } from './events';
import { VectorMap } from './VectorMap';
import type { Basemap } from './mapRenderer';
import type { PerspectiveCamera } from 'three';
import { rotationSpeed, wheelZoomDistance } from './navigation';
import type { MapLod } from './mapLod';

async function loadBasemap(suffix: string, signal: AbortSignal): Promise<Basemap> {
  const load = async (file: string): Promise<FeatureCollection> => {
    const response = await fetch(`${import.meta.env.BASE_URL}basemap/${file}${suffix}.geojson`, { signal });
    if (!response.ok) throw new Error(`Basemap ${file}: HTTP ${response.status}`);
    return response.json();
  };
  return { coast: await load('coastline') };
}

function Controls({ focus }: { focus: [number, number] | null }) {
  const { camera, gl, invalidate } = useThree();
  const controls = useRef<OrbitControls | null>(null);
  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    controls.current = orbit;
    // The globe has unit radius; camera limits specify altitude above its surface.
    const earthRadiusKm = 6371;
    orbit.enablePan = false;
    orbit.minDistance = 1 + 100 / earthRadiusKm;
    orbit.maxDistance = 1 + 35000 / earthRadiusKm;
    orbit.zoomSpeed = 0.6;
    const wheel = (event: WheelEvent) => {
      if (!orbit.enabled || !orbit.enableZoom) return;
      event.preventDefault();
      // Consume the wheel before OrbitControls applies its center-distance zoom.
      event.stopImmediatePropagation();
      const distance = camera.position.distanceTo(orbit.target);
      const next = wheelZoomDistance(distance, event.deltaY, event.deltaMode, event.ctrlKey);
      camera.position.sub(orbit.target).multiplyScalar(next / distance).add(orbit.target);
      orbit.update();
      // Near the surface a valid step can be below OrbitControls' change threshold.
      updateSpeed();
    };
    gl.domElement.addEventListener('wheel', wheel, { capture: true, passive: false });
    const updateSpeed = () => {
      orbit.rotateSpeed = rotationSpeed(camera.position.distanceTo(orbit.target), (camera as PerspectiveCamera).fov);
      invalidate();
    };
    updateSpeed();
    orbit.addEventListener('change', updateSpeed);
    return () => { gl.domElement.removeEventListener('wheel', wheel, true); orbit.dispose(); controls.current = null; };
  }, [camera, gl, invalidate]);
  useEffect(() => {
    if (!focus) return;
    const [x, y, z] = lonLatToVector(...focus);
    camera.position.set(x * 3.15, y * 3.15, z * 3.15);
    camera.lookAt(0, 0, 0); controls.current?.update(); invalidate();
  }, [focus, camera, invalidate]);
  return null;
}

export function Globe({ regions, selected, highlightedTerritory, focusRegion, onPick, events, selectedEvent, onEvent }: {
  regions: Region[]; selected: string; highlightedTerritory?: string; focusRegion: Region | undefined;
  onPick: (point: [number, number]) => void;
  events: PointEvent[]; selectedEvent?: PointEvent; onEvent: (event: PointEvent) => void;
}) {
  const [mapCanvas, setMapCanvas] = useState<HTMLCanvasElement | null>(null);
  const [timingOutput, setTimingOutput] = useState<HTMLOutputElement | null>(null);
  const [maps, setMaps] = useState<Partial<Record<MapLod, Basemap>>>({});
  const mapAbort = useRef<AbortController | null>(null), requestedDetail = useRef(new Set<string>());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [preparationError, setPreparationError] = useState('');
  const [focus, setFocus] = useState<[number, number] | null>(null);
  const initialFocus = useRef(false);
  useEffect(() => {
    if (!initialFocus.current && focusRegion) {
      initialFocus.current = true;
      setFocus(geoCentroid(sphericalGeometry(focusRegion.territory.geometry)));
    }
  }, [focusRegion]);
  useEffect(() => {
    if (selectedEvent) { initialFocus.current = true; setFocus([...selectedEvent.geometry.coordinates]); }
  }, [selectedEvent]);
  useEffect(() => {
    const abort = new AbortController();
    mapAbort.current = abort; requestedDetail.current.clear();
    (async () => {
      const map = await loadBasemap('-10km', abort.signal);
      if (abort.signal.aborted) return;
      setMaps(previous => ({ ...previous, '10km': map })); setBusy(false);
    })().catch(e => { if (!abort.signal.aborted) { setError(e.message); setBusy(false); } });
    return () => abort.abort();
  }, []);
  const ensureDetail = useCallback((level: MapLod) => {
    const abort = mapAbort.current;
    if (!abort || abort.signal.aborted || requestedDetail.current.has(level)) return;
    requestedDetail.current.add(level);
    void loadBasemap(level === 'original' ? '' : `-${level}`, abort.signal).then(map => {
      if (!abort.signal.aborted) setMaps(previous => ({ ...previous, [level]: map }));
    }).catch(e => { if (!abort.signal.aborted) setError(`Coastline detail: ${e.message}`); });
  }, []);
  return <div className="globe-stage">
    <canvas className="vector-map" ref={setMapCanvas} aria-hidden="true"/>
    <Canvas style={{ position: 'absolute', inset: 0 }} frameloop="demand" camera={{ position: [3.15, 0, 0], fov: 42, near: 0.01, far: 30 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }} fallback={<p className="map-status error">WebGL is unavailable in this browser.</p>}>
      <Controls focus={focus}/>
      <VectorMap canvas={mapCanvas} timingOutput={timingOutput} maps={maps} onDetailNeeded={ensureDetail} onPreparationError={setPreparationError} regions={regions} selected={selected} highlightedTerritory={highlightedTerritory}/>
      <mesh onClick={e => { if (e.delta < 4 && !busy) onPick(vectorToLonLat(e.point)); }}>
        <sphereGeometry args={[1, 192, 128]} />
        <meshBasicMaterial colorWrite={false}/>
      </mesh>
      <EventMarkers events={events} selected={selectedEvent?.id ?? ''} onSelect={onEvent}/>
    </Canvas>
    <output className="render-timing" ref={setTimingOutput} aria-label="Latest map render time" aria-live="off">Render — ms</output>
    {busy && <div className="map-status" role="status">Drawing map…</div>}
    {(error || preparationError) && <div className="map-status error" role="alert">{error || preparationError}</div>}
    <button className="globe-home icon-button" title={selectedEvent ? 'Center selected event' : 'Center selected polity'} aria-label={selectedEvent ? 'Center selected event' : 'Center selected polity'} disabled={!focusRegion && !selectedEvent} onClick={() => selectedEvent ? setFocus([...selectedEvent.geometry.coordinates]) : focusRegion && setFocus(geoCentroid(sphericalGeometry(focusRegion.territory.geometry)))}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></svg>
    </button>
  </div>;
}
