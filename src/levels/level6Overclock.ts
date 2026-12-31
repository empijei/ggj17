import type { LevelDef } from '../types.ts';

/**
 * Level 06: OVERCLOCK (Chapter 2 Finale)
 *
 * Showcases all remaining Phase 3 mechanics:
 * - Shatterable Barriers (slice through with Saw K or Square L!)
 * - Resonance Switches (touch switch node to dissolve linked locked door ahead!)
 * - Frequency Lock Fields (yellow jammer zone where frequency is locked — survive using Amp/Shapes/Baseline!)
 * - Baseline / DC Offset Shift (Q / E shifts the wave's vertical center axis up & down!)
 */
export const LEVEL_6_OVERCLOCK: LevelDef = {
  id: 'level-6-overclock',
  index: 6,
  name: 'OVERCLOCK',
  badge: 'CHAPTER 02',
  subtitle: '06 // SHATTER WALLS, SWITCHES, LOCK FIELDS & DC SHIFT',
  description:
    'Slice through amber Shatter Walls with Saw/Square, hit Resonance Switches to open locked doors, shift your baseline with Q/E, and survive Jammer Fields.',
  mechanicsTags: [
    'Shatter Walls',
    'Resonance Switches',
    'Lock Fields',
    'DC Shift (Q/E)',
  ],
  length: 245,
  bpm: 128,
  musicTheme: 'cyber-interference',
  initialWave: {
    shape: 'sine',
    amplitude: 2.1,
    frequency: 0.85,
    speed: 3.95,
    offset: 0,
    phaseRad: 0,
    baselineY: 0,
  },
  limits: {
    minAmplitude: 0.25,
    maxAmplitude: 3.85,
    minFrequency: 0.34,
    maxFrequency: 2.2,
  },
  initialPermissions: {
    amplitude: true,
    frequency: true,
    shapes: ['sine', 'triangle', 'saw', 'square'],
    focus: true,
    phaseInvert: true,
    baselineShift: true,
  },
  backgroundStops: [
    { t: 0.0, topColor: 0x2b102f, bottomColor: 0x5c2038 },
    { t: 0.35, topColor: 0x3b1b12, bottomColor: 0x263f66 },
    { t: 0.7, topColor: 0x16294a, bottomColor: 0x5c1f59 },
    { t: 1.0, topColor: 0x0f1f38, bottomColor: 0x1fa38a },
  ],
  checkpoints: [
    { id: 'l6-cp1', x: 68, label: 'CHECKPOINT 01 // RESONANCE SWITCHES' },
    { id: 'l6-cp2', x: 132, label: 'CHECKPOINT 02 // JAMMER FIELD' },
    { id: 'l6-cp3', x: 192, label: 'CHECKPOINT 03 // OVERCLOCK RUN' },
  ],
  activators: [],
  tutorials: [
    {
      id: 'l6-tut-shatter',
      x: 2,
      title: 'SHATTERABLE BARRIERS',
      hintKeyboard:
        'Amber cracked walls shatter on impact when riding SAW (K) or SQUARE (L)!',
      hintGamepad:
        'Amber cracked walls shatter on impact when riding SAW (X) or SQUARE (Y)!',
      hintTouch:
        'Amber cracked walls shatter on impact when riding SAW or SQR (tap bottom-right)!',
      action: 'any-shape',
    },
    {
      id: 'l6-tut-switch',
      x: 70,
      title: 'RESONANCE SWITCHES',
      hintKeyboard:
        'Touch the glowing green diamond switch to unlock the sealed barrier ahead!',
      hintGamepad:
        'Touch the glowing green diamond switch to unlock the sealed barrier ahead!',
      action: 'timed',
    },
    {
      id: 'l6-tut-baseline',
      x: 134,
      title: 'JAMMER FIELD + DC OFFSET (Q / E)',
      hintKeyboard:
        'Frequency is locked inside yellow Jammer fields — use Q / E to shift your wave axis up/down!',
      hintGamepad:
        'Frequency is locked inside yellow Jammer fields — use Amplitude + Shapes to adapt!',
      hintTouch:
        'Frequency is locked inside yellow Jammer fields — drag vertically or use the left AXIS rail!',
      action: 'baseline',
    },
  ],
  switches: [
    { id: 'l6-sw1', x: 86, y: 2.3, accentColor: 0x3bf5d0 },
    { id: 'l6-sw2', x: 112, y: -2.2, accentColor: 0x3bf5d0 },
    { id: 'l6-sw3', x: 204, y: 2.0, accentColor: 0x3bf5d0 },
  ],
  zones: [
    {
      id: 'l6-lock-freq',
      kind: 'lock-freq',
      xStart: 140,
      xEnd: 184,
      label: 'FREQUENCY JAMMER — USE Q/E & AMP',
    },
  ],
  powerups: [
    { id: 'l6-pu-shield', kind: 'shield', x: 60, y: 0 },
    { id: 'l6-pu-magnet', kind: 'magnet', x: 126, y: 0 },
  ],
  obstacles: [
    // Section 1: Shatterable Amber Barriers
    {
      id: 'l6-sh1',
      kind: 'rect',
      x: 24,
      y: 0,
      width: 1.2,
      height: 9.2,
      shatterable: true,
      accentColor: 0xff9f1c,
      style: 'shatter-wall',
    },
    {
      id: 'l6-p1',
      kind: 'rect',
      x: 38,
      y: 2.9,
      width: 1.35,
      height: 5.2,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    {
      id: 'l6-sh2',
      kind: 'rect',
      x: 52,
      y: 0,
      width: 1.2,
      height: 9.2,
      shatterable: true,
      accentColor: 0xff9f1c,
      style: 'shatter-wall',
    },

    // Section 2: Resonance Switches opening Locked Doors
    {
      id: 'l6-door1',
      kind: 'rect',
      x: 98,
      y: 0,
      width: 1.2,
      height: 9.6,
      linkedSwitchId: 'l6-sw1',
      accentColor: 0x3bf5d0,
      style: 'locked-door',
    },
    {
      id: 'l6-door2',
      kind: 'rect',
      x: 122,
      y: 0,
      width: 1.2,
      height: 9.6,
      linkedSwitchId: 'l6-sw2',
      accentColor: 0x3bf5d0,
      style: 'locked-door',
    },

    // Section 3: Frequency Jammer Field — elevated & lowered corridors (ideal for Q/E baseline shift!)
    {
      id: 'l6-low-block',
      kind: 'rect',
      x: 154,
      y: -2.4,
      width: 11,
      height: 5.2,
      accentColor: 0xffd166,
      style: 'circuit-rail',
    },
    {
      id: 'l6-high-block',
      kind: 'rect',
      x: 172,
      y: 2.4,
      width: 11,
      height: 5.2,
      accentColor: 0xffd166,
      style: 'circuit-rail',
    },

    // Section 4: Overclock Finale (Switch -> Door -> Shatter -> Teleport Rail!)
    {
      id: 'l6-door3',
      kind: 'rect',
      x: 214,
      y: 0,
      width: 1.15,
      height: 9.6,
      linkedSwitchId: 'l6-sw3',
      accentColor: 0x3bf5d0,
      style: 'locked-door',
    },
    {
      id: 'l6-sh3',
      kind: 'rect',
      x: 226,
      y: 0,
      width: 1.2,
      height: 9.2,
      shatterable: true,
      accentColor: 0xff9f1c,
      style: 'shatter-wall',
    },
    {
      id: 'l6-core-end',
      kind: 'circle',
      x: 236,
      y: 0,
      radius: 1.25,
      accentColor: 0xff3b9a,
      style: 'circuit-node',
    },
  ],
  collectibles: [
    { id: 'l6-c01', x: 24, y: 0 },
    { id: 'l6-c02', x: 38, y: -2.2 },
    { id: 'l6-c03', x: 52, y: 0 },
    { id: 'l6-c04', x: 98, y: 0 },
    { id: 'l6-c05', x: 122, y: 0 },
    { id: 'l6-c06', x: 154, y: 2.2 },
    { id: 'l6-c07', x: 172, y: -2.2 },
    { id: 'l6-c08', x: 214, y: 0 },
    { id: 'l6-c09', x: 226, y: 0 },
    { id: 'l6-c10', x: 236, y: 2.5 },
  ],
};
