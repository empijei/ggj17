import type { ModulatorZoneDef, WaveShape, WaveState } from '../types.ts';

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
 * All waveforms share period 2π and align their rising zero-crossing at θ = 0.
 * For `pulse` (PWM), `dutyCycle` in (0.15, 0.85) controls the fraction of the cycle spent high (+1).
 */
export function evaluateUnitWave(
  shape: WaveShape,
  theta: number,
  dutyCycle = 0.28,
): number {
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

    case 'pulse': {
      const duty = clamp(dutyCycle, 0.15, 0.85);
      const u = wrapAngle(theta) / TWO_PI;
      return u < duty ? 1 : -1;
    }
  }
}

/**
 * Smooth edge ramp [0..1] for entering/exiting a horizontal modulator zone without harsh jumps.
 */
export function zoneBlendWeight(
  worldX: number,
  xStart: number,
  xEnd: number,
  edgeFade = 2.4,
): number {
  if (worldX <= xStart || worldX >= xEnd) return 0;
  const fade = Math.min(edgeFade, (xEnd - xStart) * 0.35);
  if (fade <= 0) return 1;
  const inWeight = clamp((worldX - xStart) / fade, 0, 1);
  const outWeight = clamp((xEnd - worldX) / fade, 0, 1);
  const w = Math.min(inWeight, outWeight);
  // Smoothstep easing
  return w * w * (3 - 2 * w);
}

/**
 * Evaluate ambient carrier wave contribution (superposition) at worldX, time.
 */
export function evaluateCarrierWaveAt(
  zone: ModulatorZoneDef,
  worldX: number,
  worldTime: number,
): number {
  if (zone.kind !== 'interference') return 0;
  const w = zoneBlendWeight(worldX, zone.xStart, zone.xEnd, 2.8);
  if (w <= 0) return 0;
  const amp = zone.carrierAmplitude ?? 1.1;
  const freq = zone.carrierFrequency ?? 0.45;
  const spd = zone.carrierSpeed ?? 1.2;
  return w * amp * Math.sin(freq * worldX - spd * worldTime);
}

/**
 * Evaluate base world Y of the player's wave at relative horizontal distance `dx` from the particle.
 * At `dx === 0`, this is the particle's base Y coordinate.
 * Changing `frequency` pivots smoothly around `dx === 0` with zero vertical jump!
 * Supports PWM `dutyCycle`, `harmonicMix` (dual-wave superposition), and `flatlineBlend` collapse.
 */
export function evaluateWaveAt(state: WaveState, dx: number): number {
  const theta = state.frequency * dx + state.phaseRad;
  const flatScale = 1 - clamp(state.flatlineBlend ?? 0, 0, 1);
  const baseUnit = evaluateUnitWave(state.shape, theta, state.dutyCycle ?? 0.28);
  const harmMix = clamp(state.harmonicMix ?? 0, 0, 0.65);
  const harmRatio = state.harmonicRatio ?? 2;
  const combined =
    harmMix > 0.001
      ? (baseUnit + harmMix * Math.sin(theta * harmRatio)) / (1 + harmMix * 0.5)
      : baseUnit;
  return (state.baselineY ?? 0) + state.amplitude * flatScale * combined;
}

/**
 * Evaluate effective world Y of the wave including any overlapping Modulator Zones
 * (Amplifier, Dampener, or Carrier Wave Interference superposition).
 */
export function evaluateEffectiveWaveAt(
  state: WaveState,
  dx: number,
  zones: readonly ModulatorZoneDef[] | undefined,
  worldTime: number,
): number {
  const base = state.baselineY ?? 0;
  let y = evaluateWaveAt(state, dx);
  if (!zones || zones.length === 0) return clamp(y, -4.75, 4.75);

  const worldX = state.offset + dx;
  let ampMultiplier = 1;
  let carrierOffset = 0;

  for (const zone of zones) {
    if (worldX <= zone.xStart || worldX >= zone.xEnd) continue;
    const w = zoneBlendWeight(worldX, zone.xStart, zone.xEnd);
    if (w <= 0) continue;

    if (zone.kind === 'amplifier' || zone.kind === 'dampener') {
      const target = zone.factor ?? (zone.kind === 'amplifier' ? 1.45 : 0.55);
      ampMultiplier *= 1 + (target - 1) * w;
    } else if (zone.kind === 'interference') {
      carrierOffset += evaluateCarrierWaveAt(zone, worldX, worldTime);
    }
  }

  y = clamp(base + (y - base) * ampMultiplier + carrierOffset, -4.75, 4.75);
  return y;
}

/**
 * Compute visual tangent angle (in world coords, +Y up) for rotating the particle.
 */
export function evaluateWaveSlopeAngle(
  state: WaveState,
  zones?: readonly ModulatorZoneDef[],
  worldTime = 0,
): number {
  if ((state.flatlineBlend ?? 0) > 0.92 && (!zones || zones.length === 0)) {
    return 0;
  }
  if (
    (state.shape === 'square' || state.shape === 'pulse') &&
    (state.harmonicMix ?? 0) < 0.01 &&
    (!zones || zones.length === 0)
  ) {
    return 0;
  }
  const eps = 0.03;
  const y0 = evaluateEffectiveWaveAt(state, -eps, zones, worldTime);
  const y1 = evaluateEffectiveWaveAt(state, eps, zones, worldTime);
  if (
    (state.shape === 'saw' ||
      state.shape === 'square' ||
      state.shape === 'pulse') &&
    Math.abs(y1 - y0) > state.amplitude * 0.85
  ) {
    return state.shape === 'square' || state.shape === 'pulse'
      ? 0
      : Math.atan2((state.amplitude * state.frequency) / Math.PI, 1);
  }
  return Math.atan2(y1 - y0, 2 * eps);
}

/**
 * Detect whether advancing phase from `prevPhaseRad` to `nextPhaseRad` crossed
 * a vertical discontinuity (phase-teleport edge) on Square, Pulse (PWM), or Sawtooth waveforms.
 *
 * When true, the particle teleports vertically across the edge instead of sweeping
 * through intermediate Y positions, enabling dodging obstacles in the middle of the lane!
 */
export function crossedWaveDiscontinuity(
  shape: WaveShape,
  prevPhaseRad: number,
  nextPhaseRad: number,
  dutyCycle = 0.28,
): boolean {
  if (shape === 'sine' || shape === 'triangle') {
    return false;
  }
  if (shape === 'square') {
    const prevHalfCycle = Math.floor(prevPhaseRad / Math.PI);
    const nextHalfCycle = Math.floor(nextPhaseRad / Math.PI);
    return prevHalfCycle !== nextHalfCycle;
  }
  if (shape === 'pulse') {
    const duty = clamp(dutyCycle, 0.15, 0.85);
    const prevCycle = Math.floor(prevPhaseRad / TWO_PI);
    const nextCycle = Math.floor(nextPhaseRad / TWO_PI);
    if (prevCycle !== nextCycle) return true;
    const prevU = wrapAngle(prevPhaseRad) / TWO_PI;
    const nextU = wrapAngle(nextPhaseRad) / TWO_PI;
    return (prevU < duty) !== (nextU < duty);
  }
  if (shape === 'saw') {
    const prevCycle = Math.floor((prevPhaseRad + Math.PI) / TWO_PI);
    const nextCycle = Math.floor((nextPhaseRad + Math.PI) / TWO_PI);
    return prevCycle !== nextCycle;
  }
  return false;
}

/**
 * Evaluate beat-synced pulsing laser state:
 * - 'active': beam is solid & lethal
 * - 'telegraph': beam is charging up (visual warning right before firing)
 * - 'off': beam is safe to cross
 */
export function evaluatePulseLaserState(
  elapsedSeconds: number,
  bpm: number,
  pulseBeats: number,
  pulseDuty = 0.45,
  pulsePhase = 0,
): { state: 'off' | 'telegraph' | 'active'; intensity: number } {
  const beats = elapsedSeconds * (bpm / 60) + pulsePhase;
  const period = Math.max(0.5, pulseBeats);
  const cyclePos = (((beats % period) + period) % period) / period;
  const duty = clamp(pulseDuty, 0.15, 0.8);
  const telegraphWindow = Math.min(0.22, (1 - duty) * 0.55);

  if (cyclePos < duty) {
    return { state: 'active', intensity: 1 };
  }
  if (cyclePos >= 1 - telegraphWindow) {
    const t = (cyclePos - (1 - telegraphWindow)) / telegraphWindow;
    return { state: 'telegraph', intensity: clamp(t, 0, 1) };
  }
  return { state: 'off', intensity: 0 };
}

/**
 * Evaluate beat-synced expanding harmonic ring radius.
 */
export function evaluateExpandingRadius(
  elapsedSeconds: number,
  bpm: number,
  minRadius: number,
  maxRadius: number,
  expandBeats = 2,
  expandPhase = 0,
): number {
  const beats = elapsedSeconds * (bpm / 60) + expandPhase;
  const period = Math.max(0.5, expandBeats);
  const wave = 0.5 - 0.5 * Math.cos((beats / period) * TWO_PI);
  return minRadius + (maxRadius - minRadius) * wave;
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
 * Check if a world-space circle (px, py, pr) intersects an oriented rectangle (OBB)
 * centered at (rx, ry), size (rw, rh), rotated CCW by `angleDeg` in +Y-up world coords.
 */
export function circleIntersectsOrientedRect(
  px: number,
  py: number,
  pr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  angleDeg = 0,
): boolean {
  if (!angleDeg) {
    return circleIntersectsRect(px, py, pr, rx, ry, rw, rh);
  }
  const rad = (-angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const tx = px - rx;
  const ty = py - ry;
  // Rotate point into rectangle's local axis-aligned space
  const localX = tx * cos - ty * sin;
  const localY = tx * sin + ty * cos;
  return circleIntersectsRect(localX, localY, pr, 0, 0, rw, rh);
}

/**
 * Shortest distance from a point (px, py) to an oriented rectangle's boundary (0 if inside).
 * Used for near-miss Graze detection!
 */
export function distanceToOrientedRect(
  px: number,
  py: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  angleDeg = 0,
): number {
  const rad = (-angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const tx = px - rx;
  const ty = py - ry;
  const localX = angleDeg ? tx * cos - ty * sin : tx;
  const localY = angleDeg ? tx * sin + ty * cos : ty;
  const dx = Math.max(0, Math.abs(localX) - rw * 0.5);
  const dy = Math.max(0, Math.abs(localY) - rh * 0.5);
  return Math.hypot(dx, dy);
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
