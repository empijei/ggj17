import type { WaveShape, WaveState } from '../types.ts';

const TWO_PI = Math.PI * 2;

/**
 * Wrap any angle in radians cleanly into [0, 2π).
 */
export function wrapAngle(rad: number): number {
  const m = rad % TWO_PI;
  return m < 0 ? m + TWO_PI : m;
}

/**
 * Evaluate normalized waveform in [-1, +1] for a given phase angle in radians.
 * All four waveforms share period 2π and align their rising zero-crossing at θ = 0.
 */
export function evaluateUnitWave(shape: WaveShape, theta: number): number {
  switch (shape) {
    case 'sine':
      return Math.sin(theta);

    case 'triangle':
      return (2 / Math.PI) * Math.asin(Math.sin(theta));

    case 'saw': {
      // Rising linear ramp from -1 to +1 over (-π, +π), jumping from +1 to -1 at θ ≡ π (mod 2π).
      const u = wrapAngle(theta + Math.PI) / TWO_PI;
      return 2 * u - 1;
    }

    case 'square':
      return Math.sin(theta) >= 0 ? 1 : -1;
  }
}

/**
 * Evaluate world Y of the wave at relative horizontal distance `dx` from the particle.
 * At `dx === 0`, this is the particle's exact Y coordinate.
 * Changing `frequency` pivots smoothly around `dx === 0` with zero vertical jump!
 */
export function evaluateWaveAt(state: WaveState, dx: number): number {
  const theta = state.frequency * dx + state.phaseRad;
  return state.amplitude * evaluateUnitWave(state.shape, theta);
}

/**
 * Compute visual tangent angle (in world coords, +Y up) for rotating the particle.
 */
export function evaluateWaveSlopeAngle(state: WaveState): number {
  if (state.shape === 'square') {
    return 0;
  }
  const eps = 0.02;
  const y0 = evaluateWaveAt(state, -eps);
  const y1 = evaluateWaveAt(state, eps);
  // Ignore discontinuous sawtooth jump for tangent rotation
  if (state.shape === 'saw' && Math.abs(y1 - y0) > state.amplitude * 0.9) {
    return Math.atan2(state.amplitude * state.frequency / Math.PI, 1);
  }
  return Math.atan2(y1 - y0, 2 * eps);
}

/**
 * Detect whether advancing phase from `prevPhaseRad` to `nextPhaseRad` crossed
 * a vertical discontinuity (phase-teleport edge) on Square or Sawtooth waveforms.
 *
 * When true, the particle teleports vertically across the edge instead of sweeping
 * through intermediate Y positions, enabling dodging obstacles in the middle of the lane!
 */
export function crossedWaveDiscontinuity(
  shape: WaveShape,
  prevPhaseRad: number,
  nextPhaseRad: number,
): boolean {
  if (shape === 'sine' || shape === 'triangle') {
    return false;
  }
  if (shape === 'square') {
    // Discontinuities occur at multiples of π (sin flips sign).
    const prevHalfCycle = Math.floor(prevPhaseRad / Math.PI);
    const nextHalfCycle = Math.floor(nextPhaseRad / Math.PI);
    return prevHalfCycle !== nextHalfCycle;
  }
  if (shape === 'saw') {
    // Discontinuity occurs at θ ≡ π (mod 2π) where (θ + π) crosses a multiple of 2π.
    const prevCycle = Math.floor((prevPhaseRad + Math.PI) / TWO_PI);
    const nextCycle = Math.floor((nextPhaseRad + Math.PI) / TWO_PI);
    return prevCycle !== nextCycle;
  }
  return false;
}

/**
 * Check if a world-space point (px, py) with particle radius `pr` collides
 * with an axis-aligned rectangle centered at (rx, ry) of size (rw, rh).
 */
export function circleIntersectsRect(
  px: number,
  py: number,
  pr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const closestX = Math.max(rx - halfW, Math.min(px, rx + halfW));
  const closestY = Math.max(ry - halfH, Math.min(py, ry + halfH));
  const dx = px - closestX;
  const dy = py - closestY;
  return dx * dx + dy * dy <= pr * pr;
}

/**
 * Check if a world-space circle (px, py, pr) intersects another circle (cx, cy, cr).
 */
export function circleIntersectsCircle(
  px: number,
  py: number,
  pr: number,
  cx: number,
  cy: number,
  cr: number,
): boolean {
  const dx = px - cx;
  const dy = py - cy;
  const r = pr + cr;
  return dx * dx + dy * dy <= r * r;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
