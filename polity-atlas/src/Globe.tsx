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
import { rotationSpeed } from './navigation';

async function loadBasemap(suffix: string, signal: AbortSignal): Promise<Basemap> {
  const load = async (file: string): Promise<FeatureCollection> => {
    const response = await fetch(`${import.meta.env.BASE_URL}basemap/${file}${suffix}.geojson`, { signal });
    if (!response.ok) throw new Error(`Basemap ${file}: HTTP ${response.status}`);
    return response.json();
  };
  const [land, coast] = await Promise.all([load('land'), load('coastline')]);
  return { land, coast };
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
    const updateSpeed = () => {
      orbit.rotateSpeed = rotationSpeed(camera.position.distanceTo(orbit.target), (camera as PerspectiveCamera).fov);
      invalidate();
    };
    updateSpeed();
    orbit.addEventListener('change', updateSpeed);
    return () => { orbit.dispose(); controls.current = null; };
  }, [camera, gl, invalidate]);
  useEffect(() => {
    if (!focus) return;
    const [x, y, z] = lonLatToVector(...focus);
    camera.position.set(x * 3.15, y * 3.15, z * 3.15);
    camera.lookAt(0, 0, 0); controls.current?.update(); invalidate();
  }, [focus, camera, invalidate]);
  return null;
}

export function Globe({ regions, selected, focusRegion, onPick, events, selectedEvent, onEvent }: {
  regions: Region[]; selected: string; focusRegion: Region | undefined;
  onPick: (point: [number, number]) => void;
  events: PointEvent[]; selectedEvent?: PointEvent; onEvent: (event: PointEvent) => void;
}) {
  const [mapCanvas, setMapCanvas] = useState<HTMLCanvasElement | null>(null);
  const [timingOutput, setTimingOutput] = useState<HTMLOutputElement | null>(null);
  const [medium, setMedium] = useState<Basemap | null>(null);
  const [fine, setFine] = useState<Basemap | null>(null), [original, setOriginal] = useState<Basemap | null>(null);
  const mapAbort = useRef<AbortController | null>(null), requestedDetail = useRef(new Set<string>());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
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
      const map = await loadBasemap('-medium', abort.signal);
      if (abort.signal.aborted) return;
      setMedium(map); setBusy(false);
    })().catch(e => { if (!abort.signal.aborted) { setError(e.message); setBusy(false); } });
    return () => abort.abort();
  }, []);
  const ensureDetail = useCallback((level: 'fine' | 'original') => {
    const abort = mapAbort.current;
    if (!abort || abort.signal.aborted || requestedDetail.current.has(level)) return;
    requestedDetail.current.add(level);
    void loadBasemap(level === 'original' ? '' : `-${level}`, abort.signal).then(map => {
      if (!abort.signal.aborted) (level === 'original' ? setOriginal : setFine)(map);
    }).catch(e => { if (!abort.signal.aborted) setError(`Coastline detail: ${e.message}`); });
  }, []);
  return <div className="globe-stage">
    <canvas className="vector-map" ref={setMapCanvas} aria-hidden="true"/>
    <Canvas style={{ position: 'absolute', inset: 0 }} frameloop="demand" camera={{ position: [3.15, 0, 0], fov: 42, near: 0.01, far: 30 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }} fallback={<p className="map-status error">WebGL is unavailable in this browser.</p>}>
      <Controls focus={focus}/>
      <VectorMap canvas={mapCanvas} timingOutput={timingOutput} medium={medium} fine={fine} original={original} onDetailNeeded={ensureDetail} regions={regions} selected={selected}/>
      <mesh onClick={e => { if (e.delta < 4 && !busy) onPick(vectorToLonLat(e.point)); }}>
        <sphereGeometry args={[1, 192, 128]} />
        <meshBasicMaterial colorWrite={false}/>
      </mesh>
      <EventMarkers events={events} selected={selectedEvent?.id ?? ''} onSelect={onEvent}/>
    </Canvas>
    <output className="render-timing" ref={setTimingOutput} aria-label="Latest map render time" aria-live="off">Render — ms</output>
    {busy && <div className="map-status" role="status">Drawing map…</div>}
    {error && <div className="map-status error" role="alert">{error}</div>}
    <button className="globe-home icon-button" title={selectedEvent ? 'Center selected event' : 'Center selected polity'} aria-label={selectedEvent ? 'Center selected event' : 'Center selected polity'} disabled={!focusRegion && !selectedEvent} onClick={() => selectedEvent ? setFocus([...selectedEvent.geometry.coordinates]) : focusRegion && setFocus(geoCentroid(sphericalGeometry(focusRegion.territory.geometry)))}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></svg>
    </button>
  </div>;
}
