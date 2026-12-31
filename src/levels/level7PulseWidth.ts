import type { LevelDef } from '../types.ts';

/**
 * Level 07: PULSE WIDTH (Chapter 03 — Pulse & Precision)
 *
 * Introduces:
 * - Pulse (PWM) Waveform (`;` / `5`) with adjustable duty cycle (`Z / X`)
 * - Flatline / Zero-Amplitude Beam (`C` hold) to thread needle-thin tunnels
 * - Phase Warp Portals (Mirror & Baseline Shift)
 */
export const LEVEL_7_PULSE_WIDTH: LevelDef = {
  id: 'level-7-pulse-width',
  index: 7,
  name: 'PULSE WIDTH',
  badge: 'CHAPTER 03',
  subtitle: '07 // PWM DUTY CYCLE, FLATLINE BEAM & WARP PORTALS',
  description:
    'Master asymmetric Pulse (PWM) waves with Z/X duty cycle, collapse into a Flatline Beam (C) for needle tunnels, and ride Phase Warp Portals.',
  mechanicsTags: [
    'Pulse PWM (;)',
    'Duty Cycle (Z/X)',
    'Flatline Beam (C)',
    'Warp Portals',
  ],
  length: 245,
  bpm: 122,
  musicTheme: 'pwm-synth',
  initialWave: {
    shape: 'pulse',
    amplitude: 2.3,
    frequency: 0.78,
    speed: 3.75,
    offset: 0,
    phaseRad: 0,
    baselineY: 0,
    dutyCycle: 0.28,
  },
  limits: {
    minAmplitude: 0.25,
    maxAmplitude: 3.85,
    minFrequency: 0.34,
    maxFrequency: 2.15,
  },
  initialPermissions: {
    amplitude: true,
    frequency: true,
    shapes: ['sine', 'triangle', 'saw', 'square', 'pulse'],
    focus: true,
    phaseInvert: true,
    baselineShift: true,
    flatline: true,
  },
  backgroundStops: [
    { t: 0.0, topColor: 0x260c36, bottomColor: 0x4f1559 },
    { t: 0.35, topColor: 0x161945, bottomColor: 0x5c184c },
    { t: 0.7, topColor: 0x0f2545, bottomColor: 0x1a6b78 },
    { t: 1.0, topColor: 0x1a103b, bottomColor: 0x28998c },
  ],
  checkpoints: [
    { id: 'l7-cp1', x: 68, label: 'CHECKPOINT 01 // FLATLINE TUNNELS' },
    { id: 'l7-cp2', x: 134, label: 'CHECKPOINT 02 // PHASE WARP PORTALS' },
    { id: 'l7-cp3', x: 192, label: 'CHECKPOINT 03 // PWM FINALE' },
  ],
  activators: [],
  tutorials: [
    {
      id: 'l7-tut-pwm',
      x: 2,
      title: 'PULSE (PWM) WAVEFORM UNLOCKED',
      hintKeyboard:
        'Press ; (or 5) for PULSE wave and hold Z / X to shift duty cycle — stay high or low longer!',
      hintGamepad:
        'Press D-Pad Up for PULSE wave and D-Pad Left/Right to shift duty cycle!',
      hintTouch:
        'Tap PWM bottom-right and slide the DUTY bar bottom-left — stay high or low longer!',
      action: 'shape-pulse',
    },
    {
      id: 'l7-tut-flatline',
      x: 70,
      title: 'FLATLINE BEAM UNLOCKED',
      hintKeyboard:
        'Hold C to collapse your wave into a straight laser beam and thread needle-thin corridors (watch heat)!',
      hintGamepad:
        'Hold RB to collapse your wave into a straight laser beam for needle-thin corridors!',
      hintTouch:
        'Hold FLAT bottom-left to collapse your wave into a straight beam (watch heat)!',
      action: 'flatline',
    },
    {
      id: 'l7-tut-portal',
      x: 136,
      title: 'PHASE WARP PORTALS',
      hintKeyboard:
        'Vertical Warp Portals instantly shift your baseline axis or mirror your wave polarity!',
      hintGamepad:
        'Vertical Warp Portals instantly shift your baseline axis or mirror your wave polarity!',
      action: 'timed',
    },
  ],
  portals: [
    {
      id: 'l7-port-shift-up',
      x: 146,
      kind: 'shift-baseline',
      targetBaselineY: 1.6,
      accentColor: 0x3bf5d0,
      label: 'WARP PORTAL // AXIS +1.6',
    },
    {
      id: 'l7-port-mirror',
      x: 168,
      kind: 'mirror',
      accentColor: 0xd980ff,
      label: 'WARP PORTAL // POLARITY MIRROR',
    },
    {
      id: 'l7-port-reset',
      x: 188,
      kind: 'shift-baseline',
      targetBaselineY: 0,
      accentColor: 0x3bf5d0,
      label: 'WARP PORTAL // AXIS CENTERED',
    },
  ],
  powerups: [
    { id: 'l7-pu-shield', kind: 'shield', x: 62, y: 0 },
    { id: 'l7-pu-magnet', kind: 'magnet', x: 128, y: 0 },
  ],
  obstacles: [
    // Section 1: PWM asymmetric timing + Pulse Phase Gate
    {
      id: 'l7-pwm-rail1',
      kind: 'rect',
      x: 24,
      y: 0,
      width: 14,
      height: 1.15,
      accentColor: 0xff6bd6,
      style: 'laser-bar',
      teleportHint: true,
    },
    {
      id: 'l7-pwm-top1',
      kind: 'rect',
      x: 24,
      y: 3.3,
      width: 4.5,
      height: 4.2,
      accentColor: 0xff3b9a,
      style: 'circuit-pillar',
    },
    {
      id: 'l7-gate-pulse',
      kind: 'rect',
      x: 42,
      y: 0,
      width: 1.05,
      height: 9.6,
      requiredShape: 'pulse',
      style: 'phase-gate',
    },
    {
      id: 'l7-pwm-bot2',
      kind: 'rect',
      x: 54,
      y: -3.1,
      width: 5.5,
      height: 4.4,
      accentColor: 0x57f7ff,
      style: 'circuit-pillar',
    },

    // Section 2: Needle-thin Flatline Beam tunnels!
    {
      id: 'l7-fl-t1',
      kind: 'rect',
      x: 86,
      y: 3.05,
      width: 14,
      height: 4.4,
      accentColor: 0x3bf5d0,
      style: 'circuit-rail',
    },
    {
      id: 'l7-fl-b1',
      kind: 'rect',
      x: 86,
      y: -3.05,
      width: 14,
      height: 4.4,
      accentColor: 0x3bf5d0,
      style: 'circuit-rail',
    },
    {
      id: 'l7-fl-hub',
      kind: 'circle',
      x: 103,
      y: 0,
      radius: 1.3,
      accentColor: 0xffb020,
      style: 'circuit-node',
    },
    {
      id: 'l7-fl-t2',
      kind: 'rect',
      x: 118,
      y: 2.95,
      width: 12,
      height: 4.5,
      accentColor: 0xff6bd6,
      style: 'circuit-rail',
    },
    {
      id: 'l7-fl-b2',
      kind: 'rect',
      x: 118,
      y: -2.95,
      width: 12,
      height: 4.5,
      accentColor: 0xff6bd6,
      style: 'circuit-rail',
    },

    // Section 3: Phase Warp Portal lane shifts
    {
      id: 'l7-warp-low',
      kind: 'rect',
      x: 157,
      y: -2.5,
      width: 12,
      height: 5.1,
      accentColor: 0x3bf5d0,
      style: 'circuit-rail',
    },
    {
      id: 'l7-warp-high',
      kind: 'rect',
      x: 178,
      y: 2.5,
      width: 12,
      height: 5.1,
      accentColor: 0xd980ff,
      style: 'circuit-rail',
    },

    // Section 4: Finale — Shatter Wall + Flatline Gate + Pulse Phase Gate
    {
      id: 'l7-fin-shatter',
      kind: 'rect',
      x: 204,
      y: 0,
      width: 1.2,
      height: 9.2,
      shatterable: true,
      accentColor: 0xff9f1c,
      style: 'shatter-wall',
    },
    {
      id: 'l7-fin-t',
      kind: 'rect',
      x: 220,
      y: 3.0,
      width: 12,
      height: 4.4,
      accentColor: 0x57f7ff,
      style: 'circuit-rail',
    },
    {
      id: 'l7-fin-b',
      kind: 'rect',
      x: 220,
      y: -3.0,
      width: 12,
      height: 4.4,
      accentColor: 0x57f7ff,
      style: 'circuit-rail',
    },
    {
      id: 'l7-fin-gate',
      kind: 'rect',
      x: 234,
      y: 0,
      width: 1.05,
      height: 9.6,
      requiredShape: 'pulse',
      style: 'phase-gate',
    },
  ],
  collectibles: [
    { id: 'l7-c01', x: 24, y: -2.2 },
    { id: 'l7-c02', x: 42, y: 0 },
    { id: 'l7-c03', x: 54, y: 2.2 },
    { id: 'l7-c04', x: 83, y: 0 },
    { id: 'l7-c05', x: 89, y: 0 },
    { id: 'l7-c06', x: 103, y: 2.4 },
    { id: 'l7-c07', x: 118, y: 0 },
    { id: 'l7-c08', x: 157, y: 1.8 },
    { id: 'l7-c09', x: 178, y: -1.8 },
    { id: 'l7-c10', x: 204, y: 0 },
    { id: 'l7-c11', x: 220, y: 0 },
    { id: 'l7-c12', x: 234, y: 0 },
  ],
};
