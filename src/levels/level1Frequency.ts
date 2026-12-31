import type { LevelDef } from '../types.ts';

/**
 * Level 01: FREQUENCY (Tutorial)
 *
 * A calm, generously spaced introductory level designed to let the player
 * comfortably learn each core wave mechanic one at a time:
 *   1. Frequency (A/D or Left/Right) — wide alternating pillars
 *   2. Amplitude (W/S or Up/Down) — spacious tunnel & compact center core
 *   3. Waveforms (H/J/K/L) & Square Phase-Teleport (L) — open sandbox + long center rail
 *   4. Gentle Finale combining frequency, amplitude, and shape control
 */
export const LEVEL_1_FREQUENCY: LevelDef = {
  id: 'level-1-frequency',
  index: 1,
  name: 'FREQUENCY',
  badge: 'TUTORIAL',
  subtitle: '01 // TUTORIAL — LEARN TO SCULPT THE WAVE',
  description:
    'A calm introduction to sculpting the wave: weave through wide circuit pillars, tune amplitude for corridors, and phase-teleport across cyan rails with Square wave.',
  mechanicsTags: ['Frequency', 'Amplitude', 'Square Teleport'],
  length: 215,
  bpm: 108,
  musicTheme: 'dorian-calm',
  initialWave: {
    shape: 'sine',
    amplitude: 2.35,
    frequency: 0.72,
    speed: 3.0,
    offset: 0,
    phaseRad: 0,
  },
  limits: {
    minAmplitude: 0.25,
    maxAmplitude: 3.8,
    minFrequency: 0.3,
    maxFrequency: 1.9,
  },
  initialPermissions: {
    amplitude: true,
    frequency: true,
    shapes: ['sine'],
  },
  // Purple -> cerulean -> emerald-teal progression inspired by old/Assets/Resources/Levels/Frequency.png
  backgroundStops: [
    { t: 0.0, topColor: 0x2c2459, bottomColor: 0x4b3f82 },
    { t: 0.35, topColor: 0x263f78, bottomColor: 0x3b6ca8 },
    { t: 0.7, topColor: 0x1a5b6e, bottomColor: 0x2ca388 },
    { t: 1.0, topColor: 0x16294a, bottomColor: 0x218b7e },
  ],
  checkpoints: [
    { id: 'cp-1', x: 52, label: 'CHECKPOINT 01 // AMPLITUDE' },
    { id: 'cp-2', x: 108, label: 'CHECKPOINT 02 // WAVEFORMS (H J K L)' },
    { id: 'cp-3', x: 172, label: 'CHECKPOINT 03 // FINALE' },
  ],
  activators: [
    {
      id: 'act-shapes',
      x: 108,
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
      x: 1.5,
      title: 'LESSON 1 — FREQUENCY',
      hintKeyboard:
        'Hold A / D (or ← / →) to compress & stretch the wave around the pillars',
      hintGamepad:
        'Tilt Left Stick ← / → to compress & stretch the wave around the pillars',
      hintTouch:
        'Pinch ↔ horizontally with 2 fingers to compress & stretch the wave around the pillars',
      action: 'frequency',
    },
    {
      id: 'tut-amp-shrink',
      x: 53.5,
      title: 'LESSON 2 — AMPLITUDE',
      hintKeyboard:
        'Hold S / ↓ to shrink wave height for the corridor, then W / ↑ to grow around the core',
      hintGamepad:
        'Tilt Left Stick ↓ to shrink for the corridor, then ↑ to grow around the core',
      hintTouch:
        'Pinch ↕ vertically with 2 fingers to shrink for the corridor, then spread apart around the core',
      action: 'amplitude',
    },
    {
      id: 'tut-square',
      x: 109.5,
      title: 'LESSON 3 — WAVEFORMS & PHASE TELEPORT',
      hintKeyboard:
        'Press H (Sine) J (Tri) K (Saw) L (Square) — Square edges teleport across cyan rails!',
      hintGamepad:
        'Press A/B/X/Y to morph shape — Y (Square) teleports across cyan center rails!',
      hintTouch:
        'Tap SINE / TRI / SAW / SQR bottom-right — Square edges teleport across cyan center rails!',
      action: 'shape-square',
    },
  ],
  obstacles: [
    // ==================== LESSON 1: FREQUENCY PILLARS (X: 20..44) ====================
    // Very wide spacing (12 units apart = 4 full seconds between pillars) & generous gaps
    {
      id: 's1-p1',
      kind: 'rect',
      x: 20,
      y: 3.15,
      width: 1.35,
      height: 4.9,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    {
      id: 's1-p2',
      kind: 'rect',
      x: 32,
      y: -3.15,
      width: 1.35,
      height: 4.9,
      accentColor: 0xffb020,
      style: 'circuit-pillar',
    },
    {
      id: 's1-p3',
      kind: 'rect',
      x: 44,
      y: 2.95,
      width: 1.35,
      height: 5.3,
      accentColor: 0x3bf5d0,
      style: 'circuit-pillar',
    },

    // ==================== LESSON 2: AMPLITUDE CORRIDOR & CORE (X: 66..98) ====================
    // Spacious mid-lane corridor: inner gap is y ∈ [-2.0, +2.0] (4 full units tall!)
    {
      id: 's2-ceil',
      kind: 'rect',
      x: 74,
      y: 3.8,
      width: 16,
      height: 3.6,
      accentColor: 0x3bf5d0,
      style: 'circuit-rail',
    },
    {
      id: 's2-floor',
      kind: 'rect',
      x: 74,
      y: -3.8,
      width: 16,
      height: 3.6,
      accentColor: 0x3bf5d0,
      style: 'circuit-rail',
    },
    // Friendly compact center core: raise amplitude above ~1.7 to glide over or under easily
    {
      id: 's2-core',
      kind: 'circle',
      x: 96,
      y: 0,
      radius: 1.15,
      accentColor: 0xffb020,
      style: 'circuit-node',
    },

    // ==================== LESSON 3: WAVEFORMS & PHASE TELEPORT (X: 128..166) ====================
    // Open playground from X=108..126 to experiment with H / J / K / L freely!
    // Long horizontal cyan center rail: switch to SQUARE (L) to teleport right across it!
    {
      id: 's3-rail-1',
      kind: 'rect',
      x: 139,
      y: 0,
      width: 22,
      height: 1.05,
      accentColor: 0x45f3ff,
      style: 'laser-bar',
      teleportHint: true,
    },
    // Wide top gate early on the rail -> comfortably enter via the bottom lane
    {
      id: 's3-gate-top',
      kind: 'rect',
      x: 132,
      y: 3.4,
      width: 1.35,
      height: 4.2,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    // Wide bottom gate 14 units later -> plenty of time for Square wave to teleport to the top lane!
    {
      id: 's3-gate-bot',
      kind: 'rect',
      x: 146,
      y: -3.4,
      width: 1.35,
      height: 4.2,
      accentColor: 0xffb020,
      style: 'circuit-pillar',
    },
    // Second relaxed center rail with no side gates — free practice for teleporting or arching
    {
      id: 's3-rail-2',
      kind: 'rect',
      x: 162,
      y: 0,
      width: 8,
      height: 1.0,
      accentColor: 0x45f3ff,
      style: 'laser-bar',
      teleportHint: true,
    },

    // ==================== LESSON 4: GENTLE FINALE (X: 180..206) ====================
    {
      id: 's4-p1',
      kind: 'rect',
      x: 180,
      y: 3.05,
      width: 1.35,
      height: 5.1,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    {
      id: 's4-p2',
      kind: 'rect',
      x: 191,
      y: -3.05,
      width: 1.35,
      height: 5.1,
      accentColor: 0x3bf5d0,
      style: 'circuit-pillar',
    },
    {
      id: 's4-core-final',
      kind: 'circle',
      x: 202,
      y: 0,
      radius: 1.1,
      accentColor: 0xffb020,
      style: 'circuit-node',
    },
  ],
  collectibles: [
    // Opening runway sightline
    { id: 'c-01', x: 8, y: 1.8 },
    { id: 'c-02', x: 13, y: -1.8 },
    // Lesson 1 safe pockets
    { id: 'c-03', x: 20, y: -2.0 },
    { id: 'c-04', x: 32, y: 2.0 },
    { id: 'c-05', x: 44, y: -2.0 },
    // Lesson 2 corridor & core arc
    { id: 'c-06', x: 69, y: 0.4 },
    { id: 'c-07', x: 74, y: -0.4 },
    { id: 'c-08', x: 79, y: 0.4 },
    { id: 'c-09', x: 96, y: 2.5 },
    // Lesson 3 waveform sandbox & teleport guide
    { id: 'c-10', x: 118, y: 2.0 },
    { id: 'c-11', x: 132, y: -2.2 },
    { id: 'c-12', x: 146, y: 2.2 },
    { id: 'c-13', x: 162, y: 2.0 },
    // Lesson 4 finale arc
    { id: 'c-14', x: 180, y: -2.0 },
    { id: 'c-15', x: 191, y: 2.0 },
    { id: 'c-16', x: 202, y: 2.4 },
    { id: 'c-17', x: 209, y: 0 },
  ],
};
