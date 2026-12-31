import type { LevelDef } from '../types.ts';

/**
 * Level 09: HARMONICS (Chapter 04 — Harmonic Singularity)
 *
 * Introduces:
 * - Harmonic Blend / Dual-Wave Mode (`Z / X` modulates a 2nd harmonic overtone on your primary wave!)
 * - Player Overclock Boost (`B` / Gamepad RT hold for high-speed risk/reward bursts!)
 * - Combined with Resonance Switches, Phase Warp Portals, and Interference Superposition.
 */
export const LEVEL_9_HARMONICS: LevelDef = {
  id: 'level-9-harmonics',
  index: 9,
  name: 'HARMONICS',
  badge: 'CHAPTER 04',
  subtitle: '09 // DUAL-WAVE HARMONIC BLEND & OVERCLOCK BOOST',
  description:
    'Layer a secondary harmonic onto your carrier wave with Z/X, trigger Overclock Boost (B) for rapid Focus recharge, and thread dual-wave vaults.',
  mechanicsTags: [
    'Harmonic Blend (Z/X)',
    'Overclock Boost (B)',
    'Warp Portals',
    'Resonance Switches',
  ],
  length: 255,
  bpm: 128,
  musicTheme: 'lydian-elegance',
  initialWave: {
    shape: 'sine',
    amplitude: 2.25,
    frequency: 0.78,
    speed: 3.9,
    offset: 0,
    phaseRad: 0,
    baselineY: 0,
    harmonicMix: 0.3,
    harmonicRatio: 2,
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
    shapes: ['sine', 'triangle', 'saw', 'square', 'pulse'],
    focus: true,
    phaseInvert: true,
    baselineShift: true,
    flatline: true,
    overclock: true,
    harmonicBlend: true,
  },
  backgroundStops: [
    { t: 0.0, topColor: 0x160a38, bottomColor: 0x124d69 },
    { t: 0.35, topColor: 0x261254, bottomColor: 0x1d7078 },
    { t: 0.7, topColor: 0x102945, bottomColor: 0x4f1e6b },
    { t: 1.0, topColor: 0x0b1f33, bottomColor: 0x28a38a },
  ],
  checkpoints: [
    { id: 'l9-cp1', x: 74, label: 'CHECKPOINT 01 // OVERCLOCK BOOST' },
    { id: 'l9-cp2', x: 140, label: 'CHECKPOINT 02 // SUPERPOSITION VAULT' },
    { id: 'l9-cp3', x: 198, label: 'CHECKPOINT 03 // HARMONIC FINALE' },
  ],
  activators: [],
  tutorials: [
    {
      id: 'l9-tut-harm',
      x: 2,
      title: 'HARMONIC BLEND (DUAL-WAVE MODE)',
      hintKeyboard:
        'Hold Z / X to dial the secondary harmonic overtone in or out — sculpt complex double-peaked waves!',
      hintGamepad:
        'Hold D-Pad Left/Right to dial the secondary harmonic overtone in or out!',
      hintTouch:
        'Slide the HARM bar bottom-left to dial the secondary harmonic overtone in or out!',
      action: 'harmonic',
    },
    {
      id: 'l9-tut-overclock',
      x: 76,
      title: 'OVERCLOCK BOOST UNLOCKED',
      hintKeyboard:
        'Hold B to engage Overclock speed boost — doubles your Focus recharge rate for aggressive bursts!',
      hintGamepad:
        'Hold RT to engage Overclock speed boost — doubles your Focus recharge rate!',
      hintTouch:
        'Hold ⚡ BOOST bottom-left to engage Overclock speed — doubles Focus recharge rate!',
      action: 'overclock',
    },
  ],
  switches: [
    { id: 'l9-sw1', x: 102, y: 2.2, accentColor: 0x3bf5d0 },
    { id: 'l9-sw2', x: 214, y: -2.1, accentColor: 0x3bf5d0 },
  ],
  portals: [
    {
      id: 'l9-port-mirror',
      x: 164,
      kind: 'mirror',
      accentColor: 0xd980ff,
      label: 'HARMONIC MIRROR WARP',
    },
  ],
  zones: [
    {
      id: 'l9-z-interf',
      kind: 'interference',
      xStart: 146,
      xEnd: 192,
      carrierAmplitude: 1.15,
      carrierFrequency: 0.34,
      carrierSpeed: 1.05,
      label: 'HARMONIC INTERFERENCE FIELD',
    },
  ],
  powerups: [
    { id: 'l9-pu-shield', kind: 'shield', x: 66, y: 0 },
    { id: 'l9-pu-magnet', kind: 'magnet', x: 134, y: 1.8 },
  ],
  obstacles: [
    // Section 1: Dual-wave Harmonic sculpting around staggered hubs & blades
    {
      id: 'l9-hub1',
      kind: 'circle',
      x: 24,
      y: 1.8,
      radius: 1.25,
      accentColor: 0x58a6ff,
      style: 'circuit-node',
    },
    {
      id: 'l9-hub2',
      kind: 'circle',
      x: 38,
      y: -1.8,
      radius: 1.25,
      accentColor: 0xd980ff,
      style: 'circuit-node',
    },
    {
      id: 'l9-blade1',
      kind: 'rect',
      x: 54,
      y: 2.4,
      width: 1.25,
      height: 5.0,
      angleDeg: 26,
      accentColor: 0x3bf5d0,
      style: 'angled-blade',
    },

    // Section 2: Overclock Boost + Shatter + Resonance Switch -> Locked Door
    {
      id: 'l9-sh1',
      kind: 'rect',
      x: 88,
      y: 0,
      width: 1.2,
      height: 9.2,
      shatterable: true,
      accentColor: 0xff9f1c,
      style: 'shatter-wall',
    },
    {
      id: 'l9-door1',
      kind: 'rect',
      x: 114,
      y: 0,
      width: 1.2,
      height: 9.6,
      linkedSwitchId: 'l9-sw1',
      accentColor: 0x3bf5d0,
      style: 'locked-door',
    },
    {
      id: 'l9-las1',
      kind: 'rect',
      x: 128,
      y: 0,
      width: 0.8,
      height: 8.8,
      pulseBeats: 4,
      pulseDuty: 0.42,
      pulsePhase: 1,
      accentColor: 0xff3b9a,
      style: 'pulsing-laser',
    },

    // Section 3: Superposition Vault + Mirror Warp Portal
    {
      id: 'l9-p-int1',
      kind: 'rect',
      x: 154,
      y: 3.1,
      width: 1.35,
      height: 4.8,
      accentColor: 0xd980ff,
      style: 'circuit-pillar',
    },
    {
      id: 'l9-p-int2',
      kind: 'rect',
      x: 176,
      y: -3.1,
      width: 1.35,
      height: 4.8,
      accentColor: 0x57f7ff,
      style: 'circuit-pillar',
    },
    {
      id: 'l9-orb1',
      kind: 'circle',
      x: 188,
      y: 0,
      radius: 0.85,
      orbitRadius: 2.0,
      orbitSpeed: 1.35,
      orbitPhase: 0,
      accentColor: 0xffb020,
      style: 'circuit-node',
    },

    // Section 4: Harmonic Finale — Phase Gates + Switch Door + Expanding Ring
    {
      id: 'l9-gate-tri',
      kind: 'rect',
      x: 206,
      y: 0,
      width: 1.0,
      height: 9.6,
      requiredShape: 'triangle',
      style: 'phase-gate',
    },
    {
      id: 'l9-door2',
      kind: 'rect',
      x: 226,
      y: 0,
      width: 1.2,
      height: 9.6,
      linkedSwitchId: 'l9-sw2',
      accentColor: 0x3bf5d0,
      style: 'locked-door',
    },
    {
      id: 'l9-fin-ring',
      kind: 'circle',
      x: 242,
      y: 0,
      radius: 1.0,
      expandMinRadius: 0.75,
      expandMaxRadius: 1.95,
      expandBeats: 3,
      expandPhase: 0,
      accentColor: 0xff6bd6,
      style: 'expanding-ring',
    },
  ],
  collectibles: [
    { id: 'l9-c01', x: 24, y: -2.0 },
    { id: 'l9-c02', x: 38, y: 2.0 },
    { id: 'l9-c03', x: 54, y: -2.1 },
    { id: 'l9-c04', x: 88, y: 0 },
    { id: 'l9-c05', x: 114, y: 0 },
    { id: 'l9-c06', x: 128, y: 0 },
    { id: 'l9-c07', x: 154, y: -2.1 },
    { id: 'l9-c08', x: 176, y: 2.1 },
    { id: 'l9-c09', x: 206, y: 0 },
    { id: 'l9-c10', x: 226, y: 0 },
    { id: 'l9-c11', x: 242, y: 2.6 },
  ],
};
