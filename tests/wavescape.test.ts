import test from 'node:test';
import assert from 'node:assert/strict';
import {
  circleIntersectsCircle,
  circleIntersectsOrientedRect,
  crossedWaveDiscontinuity,
  evaluateEffectiveWaveAt,
  evaluateUnitWave,
  evaluateWaveAt,
} from '../src/wave/waveMath.ts';
import { LEVELS, validateLevelDef } from '../src/levels/index.ts';
import type { ModulatorZoneDef, WaveState } from '../src/types.ts';

test('unit waveforms stay within [-1, 1] and align rising zero-crossings', () => {
  for (const shape of ['sine', 'triangle', 'saw', 'square'] as const) {
    for (let i = 0; i < 200; i++) {
      const theta = (i / 200) * Math.PI * 6 - Math.PI * 2;
      const v = evaluateUnitWave(shape, theta);
      assert.ok(v >= -1.0001 && v <= 1.0001, `${shape} out of bounds: ${v}`);
    }
  }
  assert.ok(Math.abs(evaluateUnitWave('sine', 0)) < 1e-6);
  assert.ok(Math.abs(evaluateUnitWave('triangle', 0)) < 1e-6);
  assert.ok(Math.abs(evaluateUnitWave('saw', 0)) < 1e-6);
  assert.equal(evaluateUnitWave('square', 0.1), 1);
  assert.equal(evaluateUnitWave('square', -0.1), -1);
});

test('changing frequency preserves particle Y at dx = 0 (no vertical snapping)', () => {
  const base: WaveState = {
    shape: 'sine',
    amplitude: 2.5,
    frequency: 0.7,
    speed: 3.0,
    offset: 42,
    phaseRad: 1.23,
  };
  const yBefore = evaluateWaveAt(base, 0);
  const yAfter = evaluateWaveAt({ ...base, frequency: 1.85 }, 0);
  assert.equal(yBefore, yAfter);
});

test('square and sawtooth discontinuity detection flags phase-teleport edges', () => {
  // Sine and triangle never teleport
  assert.equal(crossedWaveDiscontinuity('sine', 3.0, 3.3), false);
  assert.equal(crossedWaveDiscontinuity('triangle', 3.0, 3.3), false);

  // Square flips across multiples of π
  assert.equal(crossedWaveDiscontinuity('square', 3.0, 3.3), true);
  assert.equal(crossedWaveDiscontinuity('square', 1.0, 1.5), false);

  // Sawtooth wraps across π (mod 2π)
  assert.equal(crossedWaveDiscontinuity('saw', 3.0, 3.3), true);
  assert.equal(crossedWaveDiscontinuity('saw', 0.1, 0.4), false);
});

test('oriented rectangle (OBB) and circle collision accuracy', () => {
  // Axis-aligned hit & miss
  assert.equal(circleIntersectsOrientedRect(0, 0, 0.2, 0, 0, 2, 2, 0), true);
  assert.equal(circleIntersectsOrientedRect(2, 0, 0.2, 0, 0, 2, 2, 0), false);

  // 45° rotated thin bar (width=4, height=0.5) covers diagonal point (1, 1)
  assert.equal(
    circleIntersectsOrientedRect(1.0, 1.0, 0.2, 0, 0, 4, 0.5, 45),
    true,
  );
  // Off-diagonal point (1, -1) is far from the 45° bar
  assert.equal(
    circleIntersectsOrientedRect(1.0, -1.0, 0.2, 0, 0, 4, 0.5, 45),
    false,
  );

  assert.equal(circleIntersectsCircle(0, 0, 0.5, 0.9, 0, 0.5), true);
  assert.equal(circleIntersectsCircle(0, 0, 0.5, 1.2, 0, 0.5), false);
});

test('modulator zones (dampener, amplifier, interference) smoothly modify wave Y', () => {
  const wave: WaveState = {
    shape: 'sine',
    amplitude: 2.0,
    frequency: 1.0,
    speed: 3.0,
    offset: 50,
    phaseRad: Math.PI / 2, // sin = 1 -> base Y = 2.0
  };
  const damp: ModulatorZoneDef[] = [
    { id: 'z1', kind: 'dampener', xStart: 40, xEnd: 60, factor: 0.5 },
  ];
  const yDamped = evaluateEffectiveWaveAt(wave, 0, damp, 0);
  assert.ok(Math.abs(yDamped - 1.0) < 1e-6);

  const interf: ModulatorZoneDef[] = [
    {
      id: 'z2',
      kind: 'interference',
      xStart: 40,
      xEnd: 60,
      carrierAmplitude: 1.0,
      carrierFrequency: Math.PI / 100, // at x=50 -> sin(π/2) = 1
      carrierSpeed: 0,
    },
  ];
  const ySuperposed = evaluateEffectiveWaveAt(wave, 0, interf, 0);
  assert.ok(Math.abs(ySuperposed - 3.0) < 1e-6);
});

test('all built-in levels pass schema validation', () => {
  assert.ok(LEVELS.length >= 5);
  for (const level of LEVELS) {
    const errors = validateLevelDef(level);
    assert.deepEqual(errors, [], `Level ${level.id} had errors: ${errors.join(', ')}`);
  }
});
