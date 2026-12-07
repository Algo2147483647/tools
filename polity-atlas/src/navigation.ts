// Match cursor displacement near the viewport center to surface displacement.
// Distance is measured from the center of a unit-radius globe.
export function rotationSpeed(distance: number, verticalFovDegrees: number): number {
  return Math.min(0.65, Math.max(0, distance - 1) * Math.tan(verticalFovDegrees * Math.PI / 360) / Math.PI);
}

// Preserve OrbitControls wheel sensitivity, but scale height above the surface.
export function wheelZoomDistance(distance: number, deltaY: number, deltaMode = 0, pinch = false): number {
  const delta = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 100 : 1) * (pinch ? 10 : 1);
  const height = (distance - 1) * Math.pow(0.95, -1.2 * delta / 100);
  return 1 + Math.max(100 / 6371, Math.min(35000 / 6371, height));
}

