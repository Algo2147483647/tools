// Match cursor displacement near the viewport center to surface displacement.
// Distance is measured from the center of a unit-radius globe.
export function rotationSpeed(distance: number, verticalFovDegrees: number): number {
  return Math.min(0.65, Math.max(0, distance - 1) * Math.tan(verticalFovDegrees * Math.PI / 360) / Math.PI);
}
