import type { LevelDef } from '../types.ts';
import { LEVEL_1_FREQUENCY } from './level1Frequency.ts';
import { LEVEL_2_AMPLITUDE } from './level2Amplitude.ts';
import { LEVEL_3_SHAPES } from './level3Shapes.ts';
import { LEVEL_4_ELEGANCE } from './level4Elegance.ts';
import { LEVEL_5_INTERFERENCE } from './level5Interference.ts';
import { LEVEL_6_OVERCLOCK } from './level6Overclock.ts';
import { LEVEL_7_PULSE_WIDTH } from './level7PulseWidth.ts';
import { LEVEL_8_RESONANCE } from './level8Resonance.ts';
import { LEVEL_9_HARMONICS } from './level9Harmonics.ts';
import { LEVEL_10_SINGULARITY } from './level10Singularity.ts';

export const LEVELS: readonly LevelDef[] = [
  LEVEL_1_FREQUENCY,
  LEVEL_2_AMPLITUDE,
  LEVEL_3_SHAPES,
  LEVEL_4_ELEGANCE,
  LEVEL_5_INTERFERENCE,
  LEVEL_6_OVERCLOCK,
  LEVEL_7_PULSE_WIDTH,
  LEVEL_8_RESONANCE,
  LEVEL_9_HARMONICS,
  LEVEL_10_SINGULARITY,
];

export function getLevelById(id: string): LevelDef | undefined {
  return LEVELS.find((lvl) => lvl.id === id);
}

/**
 * Basic runtime validation for level JSON/definitions (used by tests & level editor).
 */
export function validateLevelDef(level: LevelDef): string[] {
  const errors: string[] = [];
  if (!level.id) errors.push('Missing level id');
  if (!level.name) errors.push('Missing level name');
  if (level.length <= 20) errors.push('Level length must be > 20');
  if (level.limits.minAmplitude >= level.limits.maxAmplitude) {
    errors.push('Invalid amplitude limits');
  }
  if (level.limits.minFrequency >= level.limits.maxFrequency) {
    errors.push('Invalid frequency limits');
  }
  if (level.initialWave.speed <= 0) {
    errors.push('Wave speed must be > 0');
  }
  const seenObs = new Set<string>();
  const switchIds = new Set((level.switches ?? []).map((s) => s.id));
  for (const obs of level.obstacles) {
    if (seenObs.has(obs.id)) errors.push(`Duplicate obstacle id: ${obs.id}`);
    seenObs.add(obs.id);
    if (obs.kind === 'rect' && (!obs.width || !obs.height)) {
      errors.push(`Rect obstacle ${obs.id} missing width/height`);
    }
    if (obs.kind === 'circle' && !obs.radius) {
      errors.push(`Circle obstacle ${obs.id} missing radius`);
    }
    if (obs.linkedSwitchId && !switchIds.has(obs.linkedSwitchId)) {
      errors.push(
        `Obstacle ${obs.id} links missing switch ${obs.linkedSwitchId}`,
      );
    }
    if (obs.pulseBeats !== undefined && obs.pulseBeats <= 0) {
      errors.push(`Obstacle ${obs.id} has non-positive pulseBeats`);
    }
    if (
      obs.expandMinRadius !== undefined &&
      obs.expandMaxRadius !== undefined &&
      obs.expandMinRadius >= obs.expandMaxRadius
    ) {
      errors.push(`Obstacle ${obs.id} has invalid expand radius range`);
    }
  }
  if (level.portals) {
    const seenPortals = new Set<string>();
    for (const p of level.portals) {
      if (seenPortals.has(p.id)) errors.push(`Duplicate portal id: ${p.id}`);
      seenPortals.add(p.id);
      if (p.x <= 0 || p.x >= level.length) {
        errors.push(`Portal ${p.id} out of level bounds`);
      }
    }
  }
  if (level.zones) {
    for (const z of level.zones) {
      if (z.xStart >= z.xEnd) {
        errors.push(`Zone ${z.id} has xStart >= xEnd`);
      }
    }
  }
  return errors;
}

/**
 * Encode a custom LevelDef into a URL-safe base64 string for shareable links (`#custom=...`).
 */
export function encodeCustomLevel(level: LevelDef): string {
  const json = JSON.stringify(level);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Decode a URL-safe base64 level string back into a validated LevelDef.
 */
export function decodeCustomLevel(encoded: string): LevelDef | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const bin = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as LevelDef;
    const errs = validateLevelDef(parsed);
    return errs.length === 0 ? parsed : null;
  } catch {
    return null;
  }
}
