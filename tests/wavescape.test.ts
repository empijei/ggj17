import test from 'node:test';
import assert from 'node:assert/strict';
import {
  circleIntersectsCircle,
  circleIntersectsOrientedRect,
  crossedWaveDiscontinuity,
  evaluateEffectiveWaveAt,
  evaluateExpandingRadius,
  evaluatePulseLaserState,
  evaluateUnitWave,
  evaluateWaveAt,
} from '../src/wave/waveMath.ts';
import {
  LEVELS,
  decodeCustomLevel,
  encodeCustomLevel,
  validateLevelDef,
} from '../src/levels/index.ts';
import { sampleGhostAtX } from '../src/engine/ghost.ts';
import { DEFAULT_KEY_BINDINGS, formatKeyCode } from '../src/engine/storage.ts';
import {
  EndlessChunkGenerator,
  hashStringToSeed,
} from '../src/levels/endlessGenerator.ts';
import type { GhostSample, ModulatorZoneDef, WaveState } from '../src/types.ts';

test('unit waveforms (including Pulse PWM) stay within [-1, 1] and align rising zero-crossings', () => {
  for (const shape of ['sine', 'triangle', 'saw', 'square', 'pulse'] as const) {
    for (let i = 0; i < 200; i++) {
      const theta = (i / 200) * Math.PI * 6 - Math.PI * 2;
      const v = evaluateUnitWave(shape, theta, 0.28);
      assert.ok(v >= -1.0001 && v <= 1.0001, `${shape} out of bounds: ${v}`);
    }
  }
  assert.ok(Math.abs(evaluateUnitWave('sine', 0)) < 1e-6);
  assert.ok(Math.abs(evaluateUnitWave('triangle', 0)) < 1e-6);
  assert.ok(Math.abs(evaluateUnitWave('saw', 0)) < 1e-6);
  assert.equal(evaluateUnitWave('square', 0.1), 1);
  assert.equal(evaluateUnitWave('square', -0.1), -1);
  // Pulse PWM duty cycle check (25% high, 75% low)
  assert.equal(evaluateUnitWave('pulse', 0.2, 0.25), 1);
  assert.equal(evaluateUnitWave('pulse', Math.PI, 0.25), -1);
  assert.equal(evaluateUnitWave('pulse', Math.PI, 0.75), 1);
});

test('changing frequency preserves particle Y at dx = 0 and respects baselineY', () => {
  const base: WaveState = {
    shape: 'sine',
    amplitude: 2.5,
    frequency: 0.7,
    speed: 3.0,
    offset: 42,
    phaseRad: 1.23,
    baselineY: 1.1,
  };
  const yBefore = evaluateWaveAt(base, 0);
  const yAfter = evaluateWaveAt({ ...base, frequency: 1.85 }, 0);
  assert.equal(yBefore, yAfter);
  assert.ok(
    Math.abs(yBefore - (1.1 + 2.5 * Math.sin(1.23))) < 1e-6,
    'baselineY shifts wave vertically',
  );
});

test('square, pulse PWM, and sawtooth discontinuity detection flags phase-teleport edges', () => {
  assert.equal(crossedWaveDiscontinuity('sine', 3.0, 3.3), false);
  assert.equal(crossedWaveDiscontinuity('triangle', 3.0, 3.3), false);
  assert.equal(crossedWaveDiscontinuity('square', 3.0, 3.3), true);
  assert.equal(crossedWaveDiscontinuity('square', 1.0, 1.5), false);
  assert.equal(crossedWaveDiscontinuity('saw', 3.0, 3.3), true);
  assert.equal(crossedWaveDiscontinuity('saw', 0.1, 0.4), false);
  // Pulse wave with 0.25 duty jumps at θ = π/2 (~1.57) and 2π
  assert.equal(crossedWaveDiscontinuity('pulse', 1.4, 1.7, 0.25), true);
  assert.equal(crossedWaveDiscontinuity('pulse', 2.0, 2.5, 0.25), false);
});

test('flatline beam collapse and harmonic blend modulate wave cleanly', () => {
  const wave: WaveState = {
    shape: 'sine',
    amplitude: 3.0,
    frequency: 1.0,
    speed: 3.0,
    offset: 10,
    phaseRad: Math.PI / 2,
    baselineY: 1.2,
    flatlineBlend: 1.0,
  };
  assert.ok(Math.abs(evaluateWaveAt(wave, 0) - 1.2) < 1e-6);

  const dual: WaveState = {
    ...wave,
    flatlineBlend: 0,
    baselineY: 0,
    phaseRad: Math.PI / 4,
    harmonicMix: 0.5,
    harmonicRatio: 2,
  };
  const single = evaluateWaveAt({ ...dual, harmonicMix: 0 }, 0);
  const blended = evaluateWaveAt(dual, 0);
  assert.notEqual(single, blended);
});

test('beat-synced pulsing lasers and expanding rings follow BPM timing', () => {
  // At 120 BPM (2 beats/sec), 4-beat period = 2.0s cycle, duty 0.5 -> active [0..1s), off/telegraph [1..2s)
  assert.equal(evaluatePulseLaserState(0.2, 120, 4, 0.5, 0).state, 'active');
  assert.equal(evaluatePulseLaserState(1.2, 120, 4, 0.5, 0).state, 'off');
  assert.equal(evaluatePulseLaserState(1.9, 120, 4, 0.5, 0).state, 'telegraph');

  const rMin = evaluateExpandingRadius(0, 120, 0.8, 2.0, 4, 0);
  const rMax = evaluateExpandingRadius(1.0, 120, 0.8, 2.0, 4, 0);
  assert.ok(Math.abs(rMin - 0.8) < 1e-6);
  assert.ok(Math.abs(rMax - 2.0) < 1e-6);
});

test('key binding defaults and human-readable key labels work', () => {
  assert.equal(formatKeyCode(DEFAULT_KEY_BINDINGS.shapePulse), ';');
  assert.equal(formatKeyCode(DEFAULT_KEY_BINDINGS.flatline), 'C');
  assert.equal(formatKeyCode(DEFAULT_KEY_BINDINGS.focus), 'SHIFT');
  assert.equal(DEFAULT_KEY_BINDINGS.restart, 'Backspace');
  assert.equal(formatKeyCode(DEFAULT_KEY_BINDINGS.restart), 'BACKSPACE');
});

test('oriented rectangle (OBB) and circle collision accuracy', () => {
  assert.equal(circleIntersectsOrientedRect(0, 0, 0.2, 0, 0, 2, 2, 0), true);
  assert.equal(circleIntersectsOrientedRect(2, 0, 0.2, 0, 0, 2, 2, 0), false);
  assert.equal(
    circleIntersectsOrientedRect(1.0, 1.0, 0.2, 0, 0, 4, 0.5, 45),
    true,
  );
  assert.equal(
    circleIntersectsOrientedRect(1.0, -1.0, 0.2, 0, 0, 4, 0.5, 45),
    false,
  );
  assert.equal(circleIntersectsCircle(0, 0, 0.5, 0.9, 0, 0.5), true);
  assert.equal(circleIntersectsCircle(0, 0, 0.5, 1.2, 0, 0.5), false);
});

test('modulator zones (dampener, interference) smoothly modify wave Y', () => {
  const wave: WaveState = {
    shape: 'sine',
    amplitude: 2.0,
    frequency: 1.0,
    speed: 3.0,
    offset: 50,
    phaseRad: Math.PI / 2,
    baselineY: 0,
  };
  const damp: ModulatorZoneDef[] = [
    { id: 'z1', kind: 'dampener', xStart: 40, xEnd: 60, factor: 0.5 },
  ];
  assert.ok(Math.abs(evaluateEffectiveWaveAt(wave, 0, damp, 0) - 1.0) < 1e-6);

  const interf: ModulatorZoneDef[] = [
    {
      id: 'z2',
      kind: 'interference',
      xStart: 40,
      xEnd: 60,
      carrierAmplitude: 1.0,
      carrierFrequency: Math.PI / 100,
      carrierSpeed: 0,
    },
  ];
  assert.ok(Math.abs(evaluateEffectiveWaveAt(wave, 0, interf, 0) - 3.0) < 1e-6);
});

test('ghost replay interpolation handles smooth and square-teleport transitions', () => {
  const trace: GhostSample[] = [
    { x: 0, y: 0, s: 'sine' },
    { x: 2, y: 2, s: 'sine' },
    { x: 4, y: 2, s: 'square' },
    { x: 4.5, y: -2, s: 'square' },
  ];
  const mid = sampleGhostAtX(trace, 1);
  assert.ok(mid && Math.abs(mid.y - 1) < 1e-6 && mid.shape === 'sine');

  const jumped = sampleGhostAtX(trace, 4.25);
  assert.ok(jumped && jumped.y === -2);
  assert.equal(sampleGhostAtX(trace, 10), null);
});

test('endless generator produces deterministic, valid chunks from a daily seed', () => {
  const seed = hashStringToSeed('wavescape-daily-2026-12-28');
  const genA = new EndlessChunkGenerator(seed);
  const genB = new EndlessChunkGenerator(seed);

  for (let i = 0; i < 15; i++) {
    const a = genA.generateNextChunk();
    const b = genB.generateNextChunk();
    assert.deepEqual(a, b);
    assert.ok(a.nextX > 24);
    assert.ok(a.obstacles.length > 0);
  }
});

test('custom level URL codec round-trips cleanly', () => {
  const original = LEVELS[0];
  const encoded = encodeCustomLevel(original);
  const decoded = decodeCustomLevel(encoded);
  assert.ok(decoded);
  assert.equal(decoded.id, original.id);
  assert.equal(decoded.obstacles.length, original.obstacles.length);
  assert.equal(decodeCustomLevel('not-valid-base64!!!'), null);
});

test('all 10 built-in campaign levels pass schema validation', () => {
  assert.equal(LEVELS.length, 10);
  for (const level of LEVELS) {
    const errors = validateLevelDef(level);
    assert.deepEqual(
      errors,
      [],
      `Level ${level.id} had errors: ${errors.join(', ')}`,
    );
  }
});
