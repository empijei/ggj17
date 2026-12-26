export type WaveShape = 'sine' | 'triangle' | 'saw' | 'square';

export const ALL_WAVE_SHAPES: readonly WaveShape[] = [
  'sine',
  'triangle',
  'saw',
  'square',
];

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
  | 'laser-bar';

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
  /** Radius (for circle) */
  radius?: number;
  /** Optional vertical moving velocity (units/sec), wraps around [-5.5, 5.5] */
  velocityY?: number;
  /** Accent LED color (hex number e.g. 0xff2fa0) */
  accentColor?: number;
  /** Visual decoration style */
  style?: ObstacleVisualStyle;
  /** True if this is a central barrier intended to be bypassed via square-wave phase-teleport */
  teleportHint?: boolean;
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
  action: 'frequency' | 'amplitude' | 'shape-square' | 'any-shape';
}

export interface GradientStop {
  /** Normalized progress along level [0..1] */
  t: number;
  /** RGB hex strings for top and bottom of background */
  topColor: number;
  bottomColor: number;
}

export interface LevelDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  length: number;
  bpm: number;
  initialWave: Omit<WaveState, 'offset' | 'phaseRad'> & {
    offset?: number;
    phaseRad?: number;
  };
  limits: WaveLimits;
  initialPermissions: ControlPermissions;
  backgroundStops: GradientStop[];
  obstacles: ObstacleDef[];
  collectibles: CollectibleDef[];
  checkpoints: CheckpointDef[];
  activators: ActivatorDef[];
  tutorials: TutorialPromptDef[];
}

export type GameScreen = 'menu' | 'playing' | 'paused' | 'complete';

export interface HudSnapshot {
  screen: GameScreen;
  levelName: string;
  levelSubtitle: string;
  progress: number;
  wave: WaveState;
  limits: WaveLimits;
  permissions: ControlPermissions;
  collected: number;
  totalCollectibles: number;
  deaths: number;
  elapsedSeconds: number;
  slowMoActive: boolean;
  muted: boolean;
  activeInputDevice: 'keyboard' | 'gamepad' | 'pointer';
  activeTutorial: TutorialPromptDef | null;
  checkpointBanner: string | null;
  lastPickupAt: number;
}
