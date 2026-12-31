export type WaveShape = 'sine' | 'triangle' | 'saw' | 'square' | 'pulse';

export const ALL_WAVE_SHAPES: readonly WaveShape[] = [
  'sine',
  'triangle',
  'saw',
  'square',
  'pulse',
];

export type MusicThemeId =
  | 'dorian-calm'
  | 'fsharp-pulse'
  | 'neon-shapes'
  | 'lydian-elegance'
  | 'cyber-interference'
  | 'pwm-synth'
  | 'singularity-overdrive';

export interface WaveLimits {
  minAmplitude: number;
  maxAmplitude: number;
  minFrequency: number;
  maxFrequency: number;
}

export interface ControlPermissions {
  amplitude: boolean;
  frequency: boolean;
  shapes: WaveShape[];
  /** Allows 180° Phase Invert (F key / LB) */
  phaseInvert?: boolean;
  /** Allows Focus slow-motion (Shift / LT) */
  focus?: boolean;
  /** Allows vertical baseline / DC offset shift (Q / E) */
  baselineShift?: boolean;
  /** Allows Flatline / Zero-Amplitude beam collapse (C) */
  flatline?: boolean;
  /** Allows Overclock speed boost for 2× score & focus gain (B / RT) */
  overclock?: boolean;
  /** Allows Harmonic Blend secondary overtone modulation (Z / X) */
  harmonicBlend?: boolean;
}

export interface WaveState {
  shape: WaveShape;
  amplitude: number;
  frequency: number;
  speed: number;
  offset: number;
  phaseRad: number;
  /** Vertical baseline / DC offset in world units (default 0) */
  baselineY: number;
  /** Pulse (PWM) wave duty cycle in [0.2, 0.8] (default 0.28) */
  dutyCycle?: number;
  /** 0 = normal wave, 1 = fully collapsed flatline horizontal beam */
  flatlineBlend?: number;
  /** Secondary harmonic blend amount in [0, 0.65] (default 0) */
  harmonicMix?: number;
  /** Secondary harmonic frequency ratio (default 2) */
  harmonicRatio?: number;
}

export type ObstacleVisualStyle =
  | 'circuit-pillar'
  | 'circuit-rail'
  | 'circuit-node'
  | 'laser-bar'
  | 'phase-gate'
  | 'angled-blade'
  | 'shatter-wall'
  | 'locked-door'
  | 'pulsing-laser'
  | 'expanding-ring';

export interface ObstacleDef {
  id: string;
  kind: 'rect' | 'circle';
  /** Center X in world units */
  x: number;
  /** Center Y in world units (+Y is up, visible band is [-5, 5]) */
  y: number;
  /** Full width (for rect) */
  width?: number;
  /** Full height (for rect) */
  height?: number;
  /** Optional rotation in degrees (for angled rect obstacles, CCW in +Y-up world) */
  angleDeg?: number;
  /** Radius (for circle) */
  radius?: number;
  /** Optional vertical moving velocity (units/sec), wraps around [-5.5, 5.5] */
  velocityY?: number;
  /** Optional orbital motion around (x, y) */
  orbitRadius?: number;
  orbitSpeed?: number;
  orbitPhase?: number;
  /** Accent LED color (hex number e.g. 0xff2fa0) */
  accentColor?: number;
  /** Visual decoration style */
  style?: ObstacleVisualStyle;
  /** True if this is a central barrier intended to be bypassed via square-wave phase-teleport */
  teleportHint?: boolean;
  /** If set, this obstacle is a Waveform Phase Gate that lets the electron pass safely when riding this waveform! */
  requiredShape?: WaveShape;
  /** If true, shatters harmlessly on impact when riding a sharp waveform (Saw or Square)! */
  shatterable?: boolean;
  /** If set, this barrier opens/dissolves when the Resonance Switch with this id is triggered! */
  linkedSwitchId?: string;
  /** Beat-synced pulsing laser: period in musical beats (e.g. 2 or 4) */
  pulseBeats?: number;
  /** Active firing fraction of pulse cycle (0..1, default 0.45) */
  pulseDuty?: number;
  /** Beat phase offset for staggered pulsing emitters */
  pulsePhase?: number;
  /** Beat-synced expanding harmonic ring: min/max radius and cycle length in beats */
  expandMinRadius?: number;
  expandMaxRadius?: number;
  expandBeats?: number;
  expandPhase?: number;
}

export type PhasePortalKind = 'mirror' | 'shift-baseline' | 'shape-shift';

export interface PhasePortalDef {
  id: string;
  x: number;
  kind: PhasePortalKind;
  targetBaselineY?: number;
  targetShape?: WaveShape;
  accentColor?: number;
  label?: string;
}

export interface ResonanceSwitchDef {
  id: string;
  x: number;
  y: number;
  /** Optional waveform required to trigger this switch */
  requiredShape?: WaveShape;
  accentColor?: number;
}

export type ModulatorZoneKind =
  | 'amplifier'
  | 'dampener'
  | 'interference'
  | 'lock-freq'
  | 'lock-amp'
  | 'boost'
  | 'brake';

export interface ModulatorZoneDef {
  id: string;
  kind: ModulatorZoneKind;
  xStart: number;
  xEnd: number;
  /** Multiplier for amplifier (>1) or dampener (<1) */
  factor?: number;
  /** Ambient carrier wave params for interference (superposition) zones */
  carrierAmplitude?: number;
  carrierFrequency?: number;
  carrierSpeed?: number;
  label?: string;
}

export type PowerUpKind = 'shield' | 'magnet' | 'ghost';

export interface PowerUpDef {
  id: string;
  kind: PowerUpKind;
  x: number;
  y: number;
}

export interface CollectibleDef {
  id: string;
  x: number;
  y: number;
}

export interface CheckpointDef {
  id: string;
  x: number;
  label?: string;
}

export interface ActivatorDef {
  id: string;
  x: number;
  permissions: ControlPermissions;
  forceShape?: WaveShape;
}

export interface TutorialPromptDef {
  id: string;
  x: number;
  title: string;
  hintKeyboard: string;
  hintGamepad: string;
  hintTouch?: string;
  action:
    | 'frequency'
    | 'amplitude'
    | 'shape-square'
    | 'shape-pulse'
    | 'any-shape'
    | 'phase-invert'
    | 'focus'
    | 'baseline'
    | 'flatline'
    | 'overclock'
    | 'harmonic'
    | 'timed';
}

export interface GradientStop {
  t: number;
  topColor: number;
  bottomColor: number;
}

export interface LevelDef {
  id: string;
  index: number;
  name: string;
  badge: string;
  subtitle: string;
  description: string;
  mechanicsTags: string[];
  length: number;
  bpm: number;
  musicTheme: MusicThemeId;
  /** True for Endless / Daily procedural arcade levels */
  isEndless?: boolean;
  endlessSeedLabel?: string;
  initialWave: Omit<WaveState, 'offset' | 'phaseRad' | 'baselineY'> & {
    offset?: number;
    phaseRad?: number;
    baselineY?: number;
  };
  limits: WaveLimits;
  initialPermissions: ControlPermissions;
  backgroundStops: GradientStop[];
  obstacles: ObstacleDef[];
  switches?: ResonanceSwitchDef[];
  portals?: PhasePortalDef[];
  zones?: ModulatorZoneDef[];
  powerups?: PowerUpDef[];
  collectibles: CollectibleDef[];
  checkpoints: CheckpointDef[];
  activators: ActivatorDef[];
  tutorials: TutorialPromptDef[];
}

export type GameScreen = 'menu' | 'playing' | 'paused' | 'complete' | 'editor';

export type LevelRank = 'S' | 'A' | 'B' | 'C';

export interface GhostSample {
  /** World X offset */
  x: number;
  /** World Y position */
  y: number;
  /** Shape at sample */
  s: WaveShape;
}

export interface LevelRecord {
  completed: boolean;
  bestRank: LevelRank;
  bestTime: number;
  fewestDeaths: number;
  bestCollected: number;
  totalCollectibles: number;
  bestGhost?: GhostSample[];
}

export interface EndlessRecord {
  bestDistance: number;
  bestScore: number;
  dailyDate?: string;
  dailyBestScore?: number;
  dailyBestDistance?: number;
}

export interface KeyBindings {
  ampUp: string;
  ampDown: string;
  freqLeft: string;
  freqRight: string;
  shapeSine: string;
  shapeTriangle: string;
  shapeSaw: string;
  shapeSquare: string;
  shapePulse: string;
  phaseInvert: string;
  focus: string;
  baselineUp: string;
  baselineDown: string;
  modDown: string;
  modUp: string;
  flatline: string;
  overclock: string;
  pause: string;
  restart: string;
}

export interface UserSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  reducedMotion: boolean;
  assistSpeed: number; // 0.75 | 1.0 | 1.25
  showGhost: boolean;
  invertGamepadAmp: boolean;
  invertGamepadFreq: boolean;
  showPerfHud: boolean;
  keyBindings: KeyBindings;
}

export interface ActivePowerUps {
  shield: boolean;
  magnetRemaining: number;
  ghostRemaining: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  levelId: string;
  levelIndex: number;
  levelName: string;
  levelSubtitle: string;
  isEndless: boolean;
  endlessScore: number;
  endlessDistance: number;
  hasNextLevel: boolean;
  isCustomPlaytest: boolean;
  progress: number;
  wave: WaveState;
  limits: WaveLimits;
  permissions: ControlPermissions;
  lockedByZone: { frequency: boolean; amplitude: boolean };
  collected: number;
  totalCollectibles: number;
  deaths: number;
  elapsedSeconds: number;
  slowMoActive: boolean;
  focusEnergy: number;
  focusActive: boolean;
  flatlineEnergy: number;
  flatlineActive: boolean;
  flatlineOverheated: boolean;
  overclockActive: boolean;
  launchCountdown: number;
  fps: number;
  showPerfHud: boolean;
  keyBindings: KeyBindings;
  phaseInvertCooldown: number;
  activePowerUps: ActivePowerUps;
  activeZoneLabel: string | null;
  assistSpeed: number;
  muted: boolean;
  activeInputDevice: 'keyboard' | 'gamepad' | 'touch' | 'pointer';
  activeTutorial: TutorialPromptDef | null;
  checkpointBanner: string | null;
  lastPickupAt: number;
}
