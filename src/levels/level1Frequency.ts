import type { LevelDef } from '../types.ts';

/**
 * Level 01: FREQUENCY
 *
 * Inspired by the original GGJ '17 Level1_Frequency (indigo -> blue -> teal gradient,
 * vertical PCB circuit pillars, glowing accents) and expanded into a full vertical slice
 * showcasing Frequency modulation, Amplitude corridors, and Square-wave Phase-Teleporting.
 */
export const LEVEL_1_FREQUENCY: LevelDef = {
  id: 'level-1-frequency',
  index: 1,
  name: 'FREQUENCY',
  subtitle: '01 // MODULATE WAVELENGTH & PHASE',
  length: 185,
  bpm: 116,
  initialWave: {
    shape: 'sine',
    amplitude: 2.6,
    frequency: 0.85,
    speed: 4.7,
    offset: 0,
    phaseRad: 0,
  },
  limits: {
    minAmplitude: 0.35,
    maxAmplitude: 3.8,
    minFrequency: 0.35,
    maxFrequency: 2.1,
  },
  initialPermissions: {
    amplitude: true,
    frequency: true,
    shapes: ['sine'],
  },
  // Rich purple -> cerulean -> emerald-teal progression inspired by old/Assets/Resources/Levels/Frequency.png
  backgroundStops: [
    { t: 0.0, topColor: 0x2c2459, bottomColor: 0x4b3f82 },
    { t: 0.35, topColor: 0x263f78, bottomColor: 0x3b6ca8 },
    { t: 0.7, topColor: 0x1a5b6e, bottomColor: 0x2ca388 },
    { t: 1.0, topColor: 0x16294a, bottomColor: 0x218b7e },
  ],
  checkpoints: [
    { id: 'cp-1', x: 48, label: 'CHECKPOINT 01 // AMPLITUDE' },
    { id: 'cp-2', x: 95, label: 'CHECKPOINT 02 // WAVEFORMS' },
    { id: 'cp-3', x: 146, label: 'CHECKPOINT 03 // FINALE' },
  ],
  activators: [
    {
      id: 'act-shapes',
      x: 95,
      permissions: {
        amplitude: true,
        frequency: true,
        shapes: ['sine', 'triangle', 'saw', 'square'],
      },
    },
  ],
  tutorials: [
    {
      id: 'tut-freq',
      x: 2,
      title: 'SCULPT THE WAVE',
      hintKeyboard:
        'A / D (← / →) tunes frequency • W / S (↑ / ↓) adjusts amplitude',
      hintGamepad:
        'Tilt Left Stick ← / → for frequency • ↑ / ↓ for amplitude',
      action: 'frequency',
    },
    {
      id: 'tut-amp',
      x: 50,
      title: 'NARROW CORRIDOR AHEAD',
      hintKeyboard: 'Hold S / ↓ to shrink amplitude and glide through the tunnel',
      hintGamepad: 'Tilt Left Stick ↓ to shrink amplitude and glide through',
      action: 'amplitude',
    },
    {
      id: 'tut-square',
      x: 96,
      title: 'WAVEFORMS + PHASE TELEPORT',
      hintKeyboard:
        'Press 4 (or L) for SQUARE — vertical edges teleport across center rails!',
      hintGamepad:
        'Press Y for SQUARE — vertical edges teleport across center rails!',
      action: 'shape-square',
    },
  ],
  obstacles: [
    // ==================== SECTION 1: FREQUENCY PILLARS (X: 16..44) ====================
    // Wide alternating circuit pillars matching Frequency.png
    {
      id: 's1-p1',
      kind: 'rect',
      x: 17,
      y: 2.55,
      width: 1.45,
      height: 6.1,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    {
      id: 's1-p2',
      kind: 'rect',
      x: 23.5,
      y: -2.55,
      width: 1.45,
      height: 6.1,
      accentColor: 0xffb020,
      style: 'circuit-pillar',
    },
    {
      id: 's1-p3',
      kind: 'rect',
      x: 29.5,
      y: 2.6,
      width: 1.5,
      height: 6.0,
      accentColor: 0xff5a5f,
      style: 'circuit-pillar',
    },
    {
      id: 's1-p4',
      kind: 'rect',
      x: 34.8,
      y: -2.6,
      width: 1.4,
      height: 6.0,
      accentColor: 0x3bf5d0,
      style: 'circuit-pillar',
    },
    {
      id: 's1-p5',
      kind: 'rect',
      x: 42.5,
      y: 2.5,
      width: 1.55,
      height: 6.2,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },

    // ==================== SECTION 2: AMPLITUDE CORRIDORS (X: 56..91) ====================
    // Narrow mid-lane tunnel: compress amplitude below ~1.25 to glide cleanly through
    {
      id: 's2-ceil',
      kind: 'rect',
      x: 64.5,
      y: 3.55,
      width: 13.5,
      height: 3.6,
      accentColor: 0x3bf5d0,
      style: 'circuit-rail',
    },
    {
      id: 's2-floor',
      kind: 'rect',
      x: 64.5,
      y: -3.55,
      width: 13.5,
      height: 3.6,
      accentColor: 0x3bf5d0,
      style: 'circuit-rail',
    },
    // Center core node: raise amplitude high to arch cleanly over or under
    {
      id: 's2-core',
      kind: 'circle',
      x: 78.5,
      y: 0,
      radius: 1.55,
      accentColor: 0xffb020,
      style: 'circuit-node',
    },
    // Quick frequency + amplitude duo before CP2
    {
      id: 's2-p1',
      kind: 'rect',
      x: 85.5,
      y: -2.7,
      width: 1.35,
      height: 5.8,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    {
      id: 's2-p2',
      kind: 'rect',
      x: 90.5,
      y: 2.7,
      width: 1.35,
      height: 5.8,
      accentColor: 0xff5a5f,
      style: 'circuit-pillar',
    },

    // ==================== SECTION 3: SQUARE PHASE-TELEPORT & MOVERS (X: 105..142) ====================
    // Signature central rail: impossible to cross vertically with a continuous wave while navigating
    // the top/bottom gates — designed for Square-wave phase-teleport!
    {
      id: 's3-rail-1',
      kind: 'rect',
      x: 114,
      y: 0,
      width: 14.5,
      height: 1.35,
      accentColor: 0x45f3ff,
      style: 'laser-bar',
      teleportHint: true,
    },
    // Top gate early on the rail -> forces you into the bottom lane first
    {
      id: 's3-gate-top',
      kind: 'rect',
      x: 109.5,
      y: 3.1,
      width: 1.4,
      height: 4.8,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    // Bottom gate later on the rail -> forces you to teleport UP across the center rail!
    {
      id: 's3-gate-bot',
      kind: 'rect',
      x: 118.5,
      y: -3.1,
      width: 1.4,
      height: 4.8,
      accentColor: 0xffb020,
      style: 'circuit-pillar',
    },

    // Moving vertical circuit nodes (homage to FallingObstacle.cs)
    {
      id: 's3-mover-1',
      kind: 'circle',
      x: 127.5,
      y: 2.4,
      radius: 0.95,
      velocityY: -2.1,
      accentColor: 0xff5a5f,
      style: 'circuit-node',
    },
    {
      id: 's3-mover-2',
      kind: 'circle',
      x: 133,
      y: -2.0,
      radius: 0.95,
      velocityY: 2.3,
      accentColor: 0x3bf5d0,
      style: 'circuit-node',
    },

    // Second shorter mid-lane phase rail
    {
      id: 's3-rail-2',
      kind: 'rect',
      x: 140,
      y: 0,
      width: 7.5,
      height: 1.25,
      accentColor: 0x45f3ff,
      style: 'laser-bar',
      teleportHint: true,
    },

    // ==================== SECTION 4: FINALE (X: 152..180) ====================
    {
      id: 's4-p1',
      kind: 'rect',
      x: 153,
      y: 2.55,
      width: 1.4,
      height: 6.1,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    {
      id: 's4-p2',
      kind: 'rect',
      x: 158.5,
      y: -2.55,
      width: 1.4,
      height: 6.1,
      accentColor: 0x3bf5d0,
      style: 'circuit-pillar',
    },
    // Final centerpiece phase-teleport gauntlet
    {
      id: 's4-rail-final',
      kind: 'rect',
      x: 168.5,
      y: 0,
      width: 12.5,
      height: 1.35,
      accentColor: 0x45f3ff,
      style: 'laser-bar',
      teleportHint: true,
    },
    {
      id: 's4-gate-bot',
      kind: 'rect',
      x: 164.8,
      y: -3.15,
      width: 1.35,
      height: 4.7,
      accentColor: 0xffb020,
      style: 'circuit-pillar',
    },
    {
      id: 's4-gate-top',
      kind: 'rect',
      x: 172.2,
      y: 3.15,
      width: 1.35,
      height: 4.7,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
  ],
  collectibles: [
    // Opening runway sightline
    { id: 'c-01', x: 7.4, y: 2.2 },
    { id: 'c-02', x: 11.1, y: -2.2 },
    // Section 1 troughs & peaks
    { id: 'c-03', x: 17, y: -2.3 },
    { id: 'c-04', x: 23.5, y: 2.3 },
    { id: 'c-05', x: 29.5, y: -2.4 },
    { id: 'c-06', x: 34.8, y: 2.4 },
    { id: 'c-07', x: 42.5, y: -2.4 },
    // Section 2 corridor & core
    { id: 'c-08', x: 61, y: 0.4 },
    { id: 'c-09', x: 65, y: -0.4 },
    { id: 'c-10', x: 69, y: 0.4 },
    { id: 'c-11', x: 78.5, y: 2.85 },
    { id: 'c-12', x: 85.5, y: 2.35 },
    { id: 'c-13', x: 90.5, y: -2.35 },
    // Section 3 phase-teleport sightline (bottom -> teleport -> top!)
    { id: 'c-14', x: 109.5, y: -2.35 },
    { id: 'c-15', x: 118.5, y: 2.35 },
    { id: 'c-16', x: 130.2, y: 0 },
    { id: 'c-17', x: 140, y: 2.2 },
    // Section 4 finale
    { id: 'c-18', x: 153, y: -2.4 },
    { id: 'c-19', x: 158.5, y: 2.4 },
    { id: 'c-20', x: 164.8, y: 2.35 },
    { id: 'c-21', x: 172.2, y: -2.35 },
    { id: 'c-22', x: 179.5, y: 0 },
  ],
};
