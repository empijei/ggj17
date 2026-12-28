export type WaveShape = 'sine' | 'triangle' | 'saw' | 'square';

export const ALL_WAVE_SHAPES: readonly WaveShape[] = [
  'sine',
  'triangle',
  'saw',
  'square',
];

export type MusicThemeId =
  | 'dorian-calm'
  | 'fsharp-pulse'
  | 'neon-shapes'
  | 'lydian-elegance'
  | 'cyber-interference';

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
}

export interface WaveState {
  shape: WaveShape;
  amplitude: number;
  frequency: number;
  speed: number;
  offset: number;
  phaseRad: number;
}

export type ObstacleVisualStyle =
  | 'circuit-pillar'
  | 'circuit-rail'
  | 'circuit-node'
  | 'laser-bar'
  | 'phase-gate'
  | 'angled-blade';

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
}

export type ModulatorZoneKind = 'amplifier' | 'dampener' | 'interference';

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
  /** Optional forced wave shape when entering */
  forceShape?: WaveShape;
}

export interface TutorialPromptDef {
  id: string;
  x: number;
  title: string;
  hintKeyboard: string;
  hintGamepad: string;
  action:
    | 'frequency'
    | 'amplitude'
    | 'shape-square'
    | 'any-shape'
    | 'phase-invert'
    | 'focus'
    | 'timed';
}

export interface GradientStop {
  /** Normalized progress along level [0..1] */
  t: number;
  /** RGB hex numbers for top and bottom of background */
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
  initialWave: Omit<WaveState, 'offset' | 'phaseRad'> & {
    offset?: number;
    phaseRad?: number;
  };
  limits: WaveLimits;
  initialPermissions: ControlPermissions;
  backgroundStops: GradientStop[];
  obstacles: ObstacleDef[];
  zones?: ModulatorZoneDef[];
  powerups?: PowerUpDef[];
  collectibles: CollectibleDef[];
  checkpoints: CheckpointDef[];
  activators: ActivatorDef[];
  tutorials: TutorialPromptDef[];
}

export type GameScreen = 'menu' | 'playing' | 'paused' | 'complete';

export type LevelRank = 'S' | 'A' | 'B' | 'C';

export interface LevelRecord {
  completed: boolean;
  bestRank: LevelRank;
  bestTime: number;
  fewestDeaths: number;
  bestCollected: number;
  totalCollectibles: number;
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
  hasNextLevel: boolean;
  progress: number;
  wave: WaveState;
  limits: WaveLimits;
  permissions: ControlPermissions;
  collected: number;
  totalCollectibles: number;
  deaths: number;
  elapsedSeconds: number;
  slowMoActive: boolean;
  focusEnergy: number; // 0..1
  focusActive: boolean;
  phaseInvertCooldown: number; // 0 = ready
  activePowerUps: ActivePowerUps;
  activeZoneLabel: string | null;
  assistSpeed: number; // 0.75 | 1.0 | 1.25
  muted: boolean;
  activeInputDevice: 'keyboard' | 'gamepad' | 'pointer';
  activeTutorial: TutorialPromptDef | null;
  checkpointBanner: string | null;
  lastPickupAt: number;
}
