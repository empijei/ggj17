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
  /** Allows vertical baseline / DC offset shift (Q / E) */
  baselineShift?: boolean;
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
}

export type ObstacleVisualStyle =
  | 'circuit-pillar'
  | 'circuit-rail'
  | 'circuit-node'
  | 'laser-bar'
  | 'phase-gate'
  | 'angled-blade'
  | 'shatter-wall'
  | 'locked-door';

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
  | 'lock-amp';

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
  action:
    | 'frequency'
    | 'amplitude'
    | 'shape-square'
    | 'any-shape'
    | 'phase-invert'
    | 'focus'
    | 'baseline'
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

export interface UserSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  reducedMotion: boolean;
  assistSpeed: number; // 0.75 | 1.0 | 1.25
  showGhost: boolean;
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
  phaseInvertCooldown: number;
  activePowerUps: ActivePowerUps;
  activeZoneLabel: string | null;
  assistSpeed: number;
  muted: boolean;
  activeInputDevice: 'keyboard' | 'gamepad' | 'pointer';
  activeTutorial: TutorialPromptDef | null;
  checkpointBanner: string | null;
  lastPickupAt: number;
}
