import type { LevelDef } from '../types.ts';
import { LEVEL_1_FREQUENCY } from './level1Frequency.ts';
import { LEVEL_2_AMPLITUDE } from './level2Amplitude.ts';
import { LEVEL_3_SHAPES } from './level3Shapes.ts';
import { LEVEL_4_ELEGANCE } from './level4Elegance.ts';
import { LEVEL_5_INTERFERENCE } from './level5Interference.ts';

export const LEVELS: readonly LevelDef[] = [
  LEVEL_1_FREQUENCY,
  LEVEL_2_AMPLITUDE,
  LEVEL_3_SHAPES,
  LEVEL_4_ELEGANCE,
  LEVEL_5_INTERFERENCE,
];

export function getLevelById(id: string): LevelDef | undefined {
  return LEVELS.find((lvl) => lvl.id === id);
}

/**
 * Basic runtime validation for level JSON/definitions (used by tests & future editor).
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
  for (const obs of level.obstacles) {
    if (seenObs.has(obs.id)) errors.push(`Duplicate obstacle id: ${obs.id}`);
    seenObs.add(obs.id);
    if (obs.kind === 'rect' && (!obs.width || !obs.height)) {
      errors.push(`Rect obstacle ${obs.id} missing width/height`);
    }
    if (obs.kind === 'circle' && !obs.radius) {
      errors.push(`Circle obstacle ${obs.id} missing radius`);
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
