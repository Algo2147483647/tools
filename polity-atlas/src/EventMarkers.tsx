import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, Sprite, Vector3, type PerspectiveCamera } from 'three';
import type { PointEvent } from './events';
import { lonLatToVector } from './geo';

function Marker({ event, texture, selected, onSelect }: { event: PointEvent; texture: CanvasTexture; selected: boolean; onSelect: (e: PointEvent) => void }) {
  const ref = useRef<Sprite>(null);
  const { camera, size } = useThree();
  const normal = useMemo(() => new Vector3(...lonLatToVector(...event.geometry.coordinates)), [event]);
  useFrame(() => {
    if (!ref.current) return;
    // Hide the entire marker when its geographic anchor is behind the horizon.
    ref.current.visible = normal.dot(camera.position) > 1.005;
    const distance = camera.position.distanceTo(ref.current.position);
    const scale = distance * 2 * Math.tan((camera as PerspectiveCamera).fov * Math.PI / 360) * (selected ? 11 : 7.5) / size.height;
    ref.current.scale.set(scale, scale, 1);
  });
  return <sprite ref={ref} position={normal.clone().multiplyScalar(1.005)} onClick={e => { e.stopPropagation(); if (e.delta < 4) onSelect(event); }}>
    <spriteMaterial map={texture} color={selected ? '#a35232' : '#253c4b'} transparent depthTest toneMapped={false}/>
  </sprite>;
}
export function EventMarkers({ events, selected, onSelect }: { events: PointEvent[]; selected: string; onSelect: (e: PointEvent) => void }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.beginPath(); ctx.arc(32, 32, 23, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke();
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return <>{events.map(event => <Marker key={event.id} event={event} texture={texture} selected={selected === event.id} onSelect={onSelect}/>)}</>;
}
