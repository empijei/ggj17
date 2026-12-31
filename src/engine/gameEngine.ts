import type {
  ActivePowerUps,
  ControlPermissions,
  GameScreen,
  GhostSample,
  HudSnapshot,
  LevelDef,
  ModulatorZoneDef,
  ObstacleDef,
  PowerUpDef,
  TutorialPromptDef,
  UserSettings,
  WaveShape,
  WaveState,
} from '../types.ts';
import { ALL_WAVE_SHAPES } from '../types.ts';
import {
  circleIntersectsCircle,
  circleIntersectsOrientedRect,
  clamp,
  crossedWaveDiscontinuity,
  distanceToOrientedRect,
  evaluateEffectiveWaveAt,
  evaluateExpandingRadius,
  evaluatePulseLaserState,
  evaluateWaveSlopeAngle,
} from '../wave/waveMath.ts';
import { InputManager } from './input.ts';
import { applyPinchAmplitude, applyPinchFrequency } from './touchGestures.ts';
import { ProceduralAudioEngine } from '../audio/proceduralAudio.ts';
import { DEFAULT_SETTINGS } from './storage.ts';
import { sampleGhostAtX, type GhostPose } from './ghost.ts';
import { EndlessChunkGenerator } from '../levels/endlessGenerator.ts';

export interface LiveObstacle extends ObstacleDef {
  currentX: number;
  currentY: number;
  currentRadius?: number;
  pulseState?: 'off' | 'telegraph' | 'active';
  pulseIntensity?: number;
  passedGate?: boolean;
  shattered?: boolean;
}

export interface LiveCollectible {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

export interface TrailPoint {
  x: number;
  y: number;
  age: number;
  broken?: boolean;
}

export interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

export interface TeleportFlash {
  x: number;
  yFrom: number;
  yTo: number;
  life: number;
  maxLife: number;
}

export interface RenderState {
  level: LevelDef;
  screen: GameScreen;
  wave: WaveState;
  particleX: number;
  particleY: number;
  particleAngle: number;
  particleAlive: boolean;
  invulnerable: boolean;
  activePowerUps: ActivePowerUps;
  focusActive: boolean;
  flatlineActive: boolean;
  overclockActive: boolean;
  launchCountdown: number;
  respawnProgress: number;
  ghostPose: GhostPose | null;
  obstacles: LiveObstacle[];
  zones: ModulatorZoneDef[];
  powerups: PowerUpDef[];
  triggeredSwitchIds: Set<string>;
  triggeredPortalIds: Set<string>;
  collectibles: LiveCollectible[];
  collectedPowerUpIds: Set<string>;
  reachedCheckpoints: Set<string>;
  trail: readonly TrailPoint[];
  trailCount: number;
  bursts: readonly BurstParticle[];
  burstCount: number;
  teleportFlashes: readonly TeleportFlash[];
  teleportFlashCount: number;
  screenShake: number;
  reducedMotion: boolean;
  slowMoFactor: number;
  time: number;
  completeFade: number;
}

interface SavedCheckpoint {
  wave: WaveState;
  permissions: ControlPermissions;
  label: string;
}

const AMP_CHANGE_SPEED = 2.6;
const FREQ_CHANGE_BASE = 0.42;
const FREQ_CHANGE_SCALE = 0.95;
const BASELINE_CHANGE_SPEED = 3.0;
const BASELINE_LIMIT = 2.6;
const DUTY_CHANGE_SPEED = 0.75;
const HARMONIC_CHANGE_SPEED = 0.65;
const PARTICLE_COLLISION_RADIUS = 0.21;
const COLLECTIBLE_RADIUS = 0.46;
const POWERUP_RADIUS = 0.52;
const SWITCH_RADIUS = 0.58;
const GRAZE_MARGIN = 0.55;
const WORLD_HALF_HEIGHT = 5.0;
const RESPAWN_DELAY = 0.72;
const LAUNCH_COUNTDOWN_DURATION = 0.65;
const SLOW_MO_DURATION = 1.85;
const PHASE_INVERT_COOLDOWN = 0.45;
const SHIELD_IFRAME_DURATION = 1.1;
const MAGNET_DURATION = 8.5;
const GHOST_DURATION = 3.8;
const FIXED_DT = 1 / 120;

const TRAIL_POOL_SIZE = 96;
const BURST_POOL_SIZE = 180;
const FLASH_POOL_SIZE = 24;

export class GameEngine {
  private level: LevelDef;
  private hasNextLevel = false;
  private isCustomPlaytest = false;
  private screen: GameScreen = 'menu';
  private wave: WaveState;
  private permissions: ControlPermissions;
  private unlockAllControls = false;
  private settings: UserSettings = { ...DEFAULT_SETTINGS };

  private obstacles: LiveObstacle[] = [];
  private zones: ModulatorZoneDef[] = [];
  private powerups: PowerUpDef[] = [];
  private collectibles: LiveCollectible[] = [];
  private collectedPowerUpIds = new Set<string>();
  private triggeredSwitchIds = new Set<string>();
  private triggeredPortalIds = new Set<string>();
  private reachedCheckpoints = new Set<string>();
  private triggeredActivators = new Set<string>();
  private dismissedTutorials = new Set<string>();
  private grazedObstacleIds = new Set<string>();
  private activeTutorial: TutorialPromptDef | null = null;
  private tutorialShownElapsed = 0;

  // Endless mode streaming state
  private endlessGen: EndlessChunkGenerator | null = null;
  private endlessSeed = 0;
  private endlessBonusScore = 0;

  // Ghost replay recording & playback
  private playbackGhost: readonly GhostSample[] | undefined;
  private recordedGhost: GhostSample[] = [];
  private lastGhostRecordX = -10;

  private savedCheckpoint: SavedCheckpoint | null = null;
  private checkpointBanner: string | null = null;
  private checkpointBannerTimer = 0;

  private particleAlive = true;
  private respawnTimer = 0;
  private launchCountdown = 0;
  private slowMoTimer = 0;
  private shieldIframes = 0;
  private phaseInvertCooldown = 0;
  private focusEnergy = 1.0;
  private focusActive = false;
  private flatlineEnergy = 1.0;
  private flatlineActive = false;
  private flatlineOverheated = false;
  private overclockActive = false;
  private activePowerUps: ActivePowerUps = {
    shield: false,
    magnetRemaining: 0,
    ghostRemaining: 0,
  };

  private screenShake = 0;
  private completeFade = 0;

  private deaths = 0;
  private elapsedSeconds = 0;
  private worldTime = 0;
  private lastPickupAt = 0;
  private activeInputDevice: 'keyboard' | 'gamepad' | 'touch' | 'pointer' =
    'keyboard';
  private smoothedFps = 60;

  // Engine-level buffers for frame-rate independent direct touch deltas & targets
  private pendingPinchAmpDelta = 0;
  private pendingPinchFreqDelta = 0;
  private pendingTouchBaselineDelta = 0;
  private pendingBaselineTarget: number | null = null;
  private pendingModTarget: number | null = null;

  // Pre-allocated zero-GC object pools for trail, bursts, and teleport flashes
  private trailPool: TrailPoint[] = Array.from({ length: TRAIL_POOL_SIZE }, () => ({
    x: 0,
    y: 0,
    age: 0,
    broken: false,
  }));
  private trailCount = 0;

  private burstPool: BurstParticle[] = Array.from(
    { length: BURST_POOL_SIZE },
    () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 0.1,
      color: 0xffffff,
    }),
  );
  private burstCount = 0;

  private flashPool: TeleportFlash[] = Array.from(
    { length: FLASH_POOL_SIZE },
    () => ({
      x: 0,
      yFrom: 0,
      yTo: 0,
      life: 0,
      maxLife: 1,
    }),
  );
  private flashCount = 0;

  private accumulator = 0;
  private lastFrameMs = 0;
  private rafId: number | null = null;
  private hudEmitCounter = 0;

  readonly input = new InputManager();
  readonly audio = new ProceduralAudioEngine();

  private onHudUpdate?: (snapshot: HudSnapshot) => void;
  private onRender?: (state: RenderState) => void;
  private onRestartRequest?: () => void;
  private onLevelComplete?: (result: {
    levelId: string;
    isEndless: boolean;
    dailyDate?: string;
    elapsedSeconds: number;
    deaths: number;
    collected: number;
    totalCollectibles: number;
    endlessScore: number;
    endlessDistance: number;
    ghostTrace: GhostSample[];
  }) => void;

  constructor(level: LevelDef, hasNextLevel = false) {
    this.level = level;
    this.hasNextLevel = hasNextLevel;
    this.wave = this.makeInitialWave(level);
    this.permissions = this.clonePermissions(level.initialPermissions);
    this.activeInputDevice = this.input.getActiveDevice();
    this.resetLevelEntities();
  }

  private makeInitialWave(level: LevelDef): WaveState {
    return {
      shape: level.initialWave.shape,
      amplitude: level.initialWave.amplitude,
      frequency: level.initialWave.frequency,
      speed: level.initialWave.speed,
      offset: level.initialWave.offset ?? 0,
      phaseRad: level.initialWave.phaseRad ?? 0,
      baselineY: level.initialWave.baselineY ?? 0,
      dutyCycle: level.initialWave.dutyCycle ?? 0.28,
      flatlineBlend: 0,
      harmonicMix: level.initialWave.harmonicMix ?? 0,
      harmonicRatio: level.initialWave.harmonicRatio ?? 2,
    };
  }

  private clonePermissions(p: ControlPermissions): ControlPermissions {
    if (this.unlockAllControls) {
      return {
        amplitude: true,
        frequency: true,
        shapes: [...ALL_WAVE_SHAPES],
        phaseInvert: true,
        focus: true,
        baselineShift: true,
        flatline: true,
        overclock: true,
        harmonicBlend: true,
      };
    }
    return {
      amplitude: p.amplitude,
      frequency: p.frequency,
      shapes: [...p.shapes],
      phaseInvert: Boolean(p.phaseInvert),
      focus: Boolean(p.focus),
      baselineShift: Boolean(p.baselineShift),
      flatline: Boolean(p.flatline),
      overclock: Boolean(p.overclock),
      harmonicBlend: Boolean(p.harmonicBlend),
    };
  }

  private resetLevelEntities(): void {
    this.obstacles = this.level.obstacles.map((o) => ({
      ...o,
      currentX: o.x,
      currentY: o.y,
      currentRadius: o.radius,
      pulseState: o.pulseBeats ? 'active' : undefined,
      pulseIntensity: 1,
      passedGate: false,
      shattered: false,
    }));
    this.zones = [...(this.level.zones ?? [])];
    this.powerups = [...(this.level.powerups ?? [])];
    this.collectibles = this.level.collectibles.map((c) => ({
      ...c,
      collected: false,
    }));
    this.collectedPowerUpIds.clear();
    this.triggeredSwitchIds.clear();
    this.triggeredPortalIds.clear();
    this.reachedCheckpoints.clear();
    this.triggeredActivators.clear();
    this.dismissedTutorials.clear();
    this.grazedObstacleIds.clear();
    this.activeTutorial = null;
    this.savedCheckpoint = null;
    this.checkpointBanner = null;
    this.checkpointBannerTimer = 0;
    this.trailCount = 0;
    this.burstCount = 0;
    this.flashCount = 0;
    this.recordedGhost = [];
    this.lastGhostRecordX = -10;
    this.endlessBonusScore = 0;
    this.particleAlive = true;
    this.respawnTimer = 0;
    this.launchCountdown = 0;
    this.slowMoTimer = 0;
    this.shieldIframes = 0;
    this.phaseInvertCooldown = 0;
    this.focusEnergy = 1.0;
    this.focusActive = false;
    this.flatlineEnergy = 1.0;
    this.flatlineActive = false;
    this.flatlineOverheated = false;
    this.overclockActive = false;
    this.activePowerUps = {
      shield: false,
      magnetRemaining: 0,
      ghostRemaining: 0,
    };
    this.screenShake = 0;
    this.completeFade = 0;
    this.deaths = 0;
    this.elapsedSeconds = 0;
  }

  setCallbacks(
    onRender: (state: RenderState) => void,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onLevelComplete?: GameEngine['onLevelComplete'],
    onRestartRequest?: () => void,
  ): void {
    this.onRender = onRender;
    this.onHudUpdate = onHudUpdate;
    this.onLevelComplete = onLevelComplete;
    this.onRestartRequest = onRestartRequest;
  }

  applySettings(settings: UserSettings): void {
    this.settings = {
      ...settings,
      keyBindings: { ...settings.keyBindings },
    };
    this.input.setConfig(
      this.settings.keyBindings,
      this.settings.invertGamepadAmp,
      this.settings.invertGamepadFreq,
    );
    this.audio.setVolumes(
      settings.masterVolume,
      settings.musicVolume,
      settings.sfxVolume,
    );
    this.emitHud();
  }

  setLevelPreview(level: LevelDef, hasNextLevel: boolean): void {
    this.level = level;
    this.hasNextLevel = hasNextLevel;
    this.isCustomPlaytest = false;
    this.endlessGen = null;
    this.wave = this.makeInitialWave(level);
    this.permissions = this.clonePermissions(level.initialPermissions);
    this.resetLevelEntities();
    this.emitHud();
  }

  private clearPendingDirectInputs(): void {
    this.pendingPinchAmpDelta = 0;
    this.pendingPinchFreqDelta = 0;
    this.pendingTouchBaselineDelta = 0;
    this.pendingBaselineTarget = null;
    this.pendingModTarget = null;
  }

  enterEditorScreen(): void {
    this.screen = 'editor';
    this.input.clearTransientControls();
    this.clearPendingDirectInputs();
    this.audio.setPaused(true);
    this.emitHud();
  }

  startLoop(): void {
    if (this.rafId !== null) return;
    this.input.attach();
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.lastFrameMs = performance.now();
    this.emitHud();
    const tick = (now: number) => {
      const rawDt = Math.min(
        0.05,
        Math.max(0, (now - this.lastFrameMs) / 1000),
      );
      this.lastFrameMs = now;
      this.update(rawDt);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.detach();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.audio.stopMusic();
  }

  private readonly onVisibilityChange = (): void => {
    if (document.hidden && this.screen === 'playing') {
      this.setPaused(true);
    }
  };

  startLevel(
    level: LevelDef = this.level,
    options?: {
      hasNextLevel?: boolean;
      unlockAll?: boolean;
      playbackGhost?: readonly GhostSample[];
      endlessSeed?: number;
      isCustomPlaytest?: boolean;
    },
  ): void {
    this.level = level;
    this.hasNextLevel = options?.hasNextLevel ?? this.hasNextLevel;
    this.unlockAllControls = options?.unlockAll ?? this.unlockAllControls;
    this.playbackGhost = options?.playbackGhost;
    this.isCustomPlaytest = Boolean(options?.isCustomPlaytest);

    this.wave = this.makeInitialWave(this.level);
    this.permissions = this.clonePermissions(this.level.initialPermissions);
    this.resetLevelEntities();

    if (level.isEndless) {
      this.endlessSeed = options?.endlessSeed ?? Date.now();
      this.endlessGen = new EndlessChunkGenerator(this.endlessSeed);
      this.ensureEndlessChunksAhead();
    } else {
      this.endlessGen = null;
    }

    this.screen = 'playing';
    this.input.clearTransientControls();
    this.clearPendingDirectInputs();
    this.launchCountdown = LAUNCH_COUNTDOWN_DURATION;
    this.audio.unlock();
    this.audio.setVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings.sfxVolume,
    );
    this.audio.setPaused(false);
    this.audio.startMusic(this.level.bpm, this.level.musicTheme);
    this.emitHud();
  }

  restartFromStart(): void {
    this.startLevel(this.level, {
      hasNextLevel: this.hasNextLevel,
      unlockAll: this.unlockAllControls,
      playbackGhost: this.playbackGhost,
      endlessSeed: this.level.isEndless ? this.endlessSeed : undefined,
      isCustomPlaytest: this.isCustomPlaytest,
    });
  }

  returnToMenu(): void {
    this.screen = 'menu';
    this.endlessGen = null;
    this.input.clearTransientControls();
    this.clearPendingDirectInputs();
    this.wave = this.makeInitialWave(this.level);
    this.permissions = this.clonePermissions(this.level.initialPermissions);
    this.resetLevelEntities();
    this.audio.setPaused(true);
    this.emitHud();
  }

  setPaused(paused: boolean): void {
    if (this.screen !== 'playing' && this.screen !== 'paused') return;
    this.screen = paused ? 'paused' : 'playing';
    if (paused) {
      this.input.clearTransientControls();
      this.clearPendingDirectInputs();
    }
    this.audio.setPaused(paused);
    this.emitHud();
  }

  toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  selectShapeFromUI(shape: WaveShape, isTouch = false): void {
    if (this.screen !== 'playing') return;
    this.input.requestShapeFromUI(shape, isTouch);
  }

  triggerPhaseInvertFromUI(isTouch = false): void {
    if (this.screen !== 'playing') return;
    this.input.requestPhaseInvertFromUI(isTouch);
  }

  setFocusFromUI(held: boolean, isTouch = false): void {
    if (held && this.screen !== 'playing') return;
    this.input.setFocusFromUI(held, isTouch);
  }

  setFlatlineFromUI(held: boolean, isTouch = false): void {
    if (held && this.screen !== 'playing') return;
    this.input.setFlatlineFromUI(held, isTouch);
  }

  setOverclockFromUI(held: boolean, isTouch = false): void {
    if (held && this.screen !== 'playing') return;
    this.input.setOverclockFromUI(held, isTouch);
  }

  setBaselineFromUI(baselineY: number, isTouch = false): void {
    if (this.screen !== 'playing') return;
    this.input.setBaselineTargetFromUI(baselineY, isTouch);
  }

  setModNormalizedFromUI(normalized: number, isTouch = false): void {
    if (this.screen !== 'playing') return;
    this.input.setModTargetFromUI(normalized, isTouch);
  }

  private ensureEndlessChunksAhead(): void {
    if (!this.endlessGen) return;
    while (this.endlessGen.getCursorX() < this.wave.offset + 52) {
      const chunk = this.endlessGen.generateNextChunk();
      for (const o of chunk.obstacles) {
        this.obstacles.push({
          ...o,
          currentX: o.x,
          currentY: o.y,
          passedGate: false,
          shattered: false,
        });
      }
      for (const c of chunk.collectibles) {
        this.collectibles.push({ ...c, collected: false });
      }
      for (const z of chunk.zones) {
        this.zones.push(z);
      }
      for (const p of chunk.powerups) {
        this.powerups.push(p);
      }
    }

    // Prune far-behind entities to keep memory constant over infinite runs
    const pruneX = this.wave.offset - 24;
    if (this.obstacles.length > 60) {
      this.obstacles = this.obstacles.filter((o) => o.x > pruneX);
      this.collectibles = this.collectibles.filter((c) => c.x > pruneX);
      this.zones = this.zones.filter((z) => z.xEnd > pruneX);
      this.powerups = this.powerups.filter((p) => p.x > pruneX);
    }
  }

  private update(realDt: number): void {
    this.worldTime += realDt;
    if (realDt > 0.001) {
      const instantFps = 1 / realDt;
      this.smoothedFps = this.smoothedFps * 0.9 + instantFps * 0.1;
    }
    const frame = this.input.poll();
    this.activeInputDevice = frame.activeDevice;

    if (this.screen !== 'playing') {
      this.clearPendingDirectInputs();
    } else {
      this.pendingPinchAmpDelta += frame.pinchAmplitudeDelta;
      this.pendingPinchFreqDelta += frame.pinchFrequencyDelta;
      this.pendingTouchBaselineDelta += frame.touchBaselineDelta;
      if (frame.requestedBaselineY !== null) {
        this.pendingBaselineTarget = frame.requestedBaselineY;
      }
      if (frame.requestedModNormalized !== null) {
        this.pendingModTarget = frame.requestedModNormalized;
      }
    }

    if (this.screen === 'editor') {
      return;
    }

    if (frame.pausePressed) {
      if (this.screen === 'playing') {
        this.setPaused(true);
      } else if (this.screen === 'paused') {
        this.setPaused(false);
      }
    }

    if (frame.restartPressed) {
      if (this.screen === 'complete') {
        this.restartFromStart();
      } else if (this.screen === 'playing' || this.screen === 'paused') {
        if (this.onRestartRequest) {
          this.onRestartRequest();
        } else {
          this.restartFromStart();
        }
      }
    }

    if (this.screen === 'menu') {
      this.wave.phaseRad +=
        this.wave.frequency * this.wave.speed * realDt * 0.45;
      this.wave.amplitude = 2.0 + Math.sin(this.worldTime * 0.6) * 0.55;
      this.renderFrame();
      return;
    }

    if (this.screen === 'paused') {
      this.renderFrame();
      return;
    }

    if (this.screen === 'complete') {
      this.completeFade = Math.min(1, this.completeFade + realDt * 1.6);
      this.updateVisualEffects(realDt);
      this.renderFrame();
      return;
    }

    this.accumulator += realDt;
    while (this.accumulator >= FIXED_DT) {
      frame.pinchAmplitudeDelta = this.pendingPinchAmpDelta;
      frame.pinchFrequencyDelta = this.pendingPinchFreqDelta;
      frame.touchBaselineDelta = this.pendingTouchBaselineDelta;
      frame.requestedBaselineY = this.pendingBaselineTarget;
      frame.requestedModNormalized = this.pendingModTarget;
      this.clearPendingDirectInputs();

      this.stepSimulation(FIXED_DT, frame);
      frame.requestedShape = null;
      frame.phaseInvertPressed = false;
      this.accumulator -= FIXED_DT;
    }

    const slowFactor = this.getCurrentTimeScale();
    this.audio.updateWaveState(this.wave, this.level.limits, slowFactor);

    this.renderFrame();

    this.hudEmitCounter++;
    if (this.hudEmitCounter >= 3) {
      this.hudEmitCounter = 0;
      this.emitHud();
    }
  }

  private getZoneSpeedMultiplier(): number {
    let mult = 1;
    for (const z of this.zones) {
      if (this.wave.offset >= z.xStart && this.wave.offset <= z.xEnd) {
        if (z.kind === 'boost') mult *= z.factor ?? 1.35;
        if (z.kind === 'brake') mult *= z.factor ?? 0.72;
      }
    }
    return mult;
  }

  private getCurrentTimeScale(): number {
    let scale = this.settings.assistSpeed;
    if (this.launchCountdown > 0) {
      const t = 1 - this.launchCountdown / LAUNCH_COUNTDOWN_DURATION;
      scale *= 0.25 + 0.75 * (t * t);
    }
    if (this.slowMoTimer > 0) {
      const t = 1 - this.slowMoTimer / SLOW_MO_DURATION;
      scale *= 0.62 + 0.38 * (t * t);
    }
    if (this.focusActive) {
      scale *= 0.52;
    }
    if (this.overclockActive) {
      scale *= 1.38;
    }
    scale *= this.getZoneSpeedMultiplier();
    return scale;
  }

  private getZoneLockState(): {
    frequency: boolean;
    amplitude: boolean;
    label: string | null;
  } {
    let lockFreq = false;
    let lockAmp = false;
    let label: string | null = null;

    for (const z of this.zones) {
      if (this.wave.offset >= z.xStart && this.wave.offset <= z.xEnd) {
        if (z.kind === 'lock-freq') lockFreq = true;
        if (z.kind === 'lock-amp') lockAmp = true;
        label =
          z.label ??
          (z.kind === 'amplifier'
            ? 'AMPLIFIER FIELD'
            : z.kind === 'dampener'
              ? 'DAMPENER FIELD'
              : z.kind === 'lock-freq'
                ? 'FREQUENCY JAMMER'
                : z.kind === 'lock-amp'
                  ? 'AMPLITUDE JAMMER'
                  : z.kind === 'boost'
                    ? 'OVERCLOCK BOOST ZONE'
                    : z.kind === 'brake'
                      ? 'DAMPENING BRAKE ZONE'
                      : 'INTERFERENCE ZONE');
      }
    }
    return { frequency: lockFreq, amplitude: lockAmp, label };
  }

  private getEndlessScore(): number {
    return Math.floor(this.wave.offset * 10 + this.endlessBonusScore);
  }

  private stepSimulation(
    realDt: number,
    frame: ReturnType<InputManager['poll']>,
  ): void {
    this.updateVisualEffects(realDt);

    if (this.checkpointBannerTimer > 0) {
      this.checkpointBannerTimer = Math.max(
        0,
        this.checkpointBannerTimer - realDt,
      );
      if (this.checkpointBannerTimer === 0) {
        this.checkpointBanner = null;
      }
    }

    if (!this.particleAlive) {
      this.respawnTimer -= realDt;
      if (this.respawnTimer <= 0) {
        this.respawnAtCheckpoint();
      }
      return;
    }

    if (this.launchCountdown > 0) {
      this.launchCountdown = Math.max(0, this.launchCountdown - realDt);
    }
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - realDt);
    }
    if (this.shieldIframes > 0) {
      this.shieldIframes = Math.max(0, this.shieldIframes - realDt);
    }
    if (this.phaseInvertCooldown > 0) {
      this.phaseInvertCooldown = Math.max(0, this.phaseInvertCooldown - realDt);
    }
    if (this.activePowerUps.magnetRemaining > 0) {
      this.activePowerUps.magnetRemaining = Math.max(
        0,
        this.activePowerUps.magnetRemaining - realDt,
      );
    }
    if (this.activePowerUps.ghostRemaining > 0) {
      this.activePowerUps.ghostRemaining = Math.max(
        0,
        this.activePowerUps.ghostRemaining - realDt,
      );
    }

    // Overclock boost (B / RT): speed-up with 2× Focus recharge & Endless score rate
    this.overclockActive = Boolean(
      this.permissions.overclock && frame.overclockHeld && !frame.focusHeld,
    );
    if (this.overclockActive && this.level.isEndless) {
      this.endlessBonusScore += realDt * 45;
    }

    // Focus slow-mo (Shift / LT)
    if (this.permissions.focus && frame.focusHeld && this.focusEnergy > 0.04) {
      this.focusActive = true;
      this.focusEnergy = Math.max(0, this.focusEnergy - realDt * 0.32);
      if (this.focusEnergy <= 0.01) {
        this.focusActive = false;
      }
    } else {
      this.focusActive = false;
      const rechargeRate = this.overclockActive ? 0.28 : 0.14;
      this.focusEnergy = Math.min(1, this.focusEnergy + realDt * rechargeRate);
    }

    // Flatline / Zero-Amplitude Beam (C / RB) with overheat protection
    if (
      this.permissions.flatline &&
      frame.flatlineHeld &&
      !this.flatlineOverheated &&
      this.flatlineEnergy > 0.02
    ) {
      this.flatlineActive = true;
      this.flatlineEnergy = Math.max(0, this.flatlineEnergy - realDt * 0.45);
      if (this.flatlineEnergy <= 0.02) {
        this.flatlineActive = false;
        this.flatlineOverheated = true;
      }
    } else {
      this.flatlineActive = false;
      this.flatlineEnergy = Math.min(1, this.flatlineEnergy + realDt * 0.26);
      if (this.flatlineOverheated && this.flatlineEnergy >= 0.38) {
        this.flatlineOverheated = false;
      }
    }
    const targetFlatline = this.flatlineActive ? 1 : 0;
    const currentFlatline = this.wave.flatlineBlend ?? 0;
    this.wave.flatlineBlend =
      currentFlatline + (targetFlatline - currentFlatline) * Math.min(1, realDt * 18);

    // In Endless mode, gently escalate speed over distance!
    if (this.level.isEndless) {
      this.wave.speed = Math.min(
        5.9,
        this.level.initialWave.speed + this.wave.offset * 0.0045,
      );
      this.ensureEndlessChunksAhead();
    }

    const timeScale = this.getCurrentTimeScale();
    const dt = realDt * timeScale;
    this.elapsedSeconds += realDt;

    const zoneLocks = this.getZoneLockState();

    // 1. Apply player wave controls (respecting Lock Fields!)
    const { limits } = this.level;
    if (this.permissions.amplitude && !zoneLocks.amplitude) {
      if (Math.abs(frame.amplitudeAxis) > 0.01) {
        this.wave.amplitude = clamp(
          this.wave.amplitude + frame.amplitudeAxis * AMP_CHANGE_SPEED * dt,
          limits.minAmplitude,
          limits.maxAmplitude,
        );
      }
      if (Math.abs(frame.pinchAmplitudeDelta) > 1e-5) {
        this.wave.amplitude = applyPinchAmplitude(
          this.wave.amplitude,
          frame.pinchAmplitudeDelta,
          limits.minAmplitude,
          limits.maxAmplitude,
        );
      }
    }

    if (this.permissions.frequency && !zoneLocks.frequency) {
      if (Math.abs(frame.frequencyAxis) > 0.01) {
        const normFreq =
          (this.wave.frequency - limits.minFrequency) /
          Math.max(0.001, limits.maxFrequency - limits.minFrequency);
        const speedFactor =
          FREQ_CHANGE_BASE + Math.pow(normFreq, 1.15) * FREQ_CHANGE_SCALE;
        this.wave.frequency = clamp(
          this.wave.frequency - frame.frequencyAxis * speedFactor * dt,
          limits.minFrequency,
          limits.maxFrequency,
        );
      }
      if (Math.abs(frame.pinchFrequencyDelta) > 1e-5) {
        this.wave.frequency = applyPinchFrequency(
          this.wave.frequency,
          frame.pinchFrequencyDelta,
          limits.minFrequency,
          limits.maxFrequency,
        );
      }
    }

    if (this.permissions.baselineShift) {
      if (frame.requestedBaselineY !== null) {
        this.wave.baselineY = clamp(
          frame.requestedBaselineY,
          -BASELINE_LIMIT,
          BASELINE_LIMIT,
        );
      } else {
        if (Math.abs(frame.baselineAxis) > 0.01) {
          this.wave.baselineY = clamp(
            this.wave.baselineY + frame.baselineAxis * BASELINE_CHANGE_SPEED * dt,
            -BASELINE_LIMIT,
            BASELINE_LIMIT,
          );
        }
        if (Math.abs(frame.touchBaselineDelta) > 1e-5) {
          this.wave.baselineY = clamp(
            this.wave.baselineY + frame.touchBaselineDelta * (BASELINE_LIMIT * 2),
            -BASELINE_LIMIT,
            BASELINE_LIMIT,
          );
        }
      }
    }

    // Z / X modulation (or touch slider): adjusts PWM Duty Cycle on Pulse wave, or Harmonic Blend when enabled
    if (frame.requestedModNormalized !== null) {
      const norm = clamp(frame.requestedModNormalized, 0, 1);
      if (this.wave.shape === 'pulse') {
        this.wave.dutyCycle = 0.18 + norm * (0.82 - 0.18);
      } else if (this.permissions.harmonicBlend) {
        this.wave.harmonicMix = norm * 0.62;
      }
    } else if (Math.abs(frame.modAxis) > 0.01) {
      if (this.wave.shape === 'pulse') {
        this.wave.dutyCycle = clamp(
          (this.wave.dutyCycle ?? 0.28) + frame.modAxis * DUTY_CHANGE_SPEED * realDt,
          0.18,
          0.82,
        );
      } else if (this.permissions.harmonicBlend) {
        this.wave.harmonicMix = clamp(
          (this.wave.harmonicMix ?? 0) +
            frame.modAxis * HARMONIC_CHANGE_SPEED * realDt,
          0,
          0.62,
        );
      }
    }

    if (
      frame.requestedShape &&
      frame.requestedShape !== this.wave.shape &&
      this.permissions.shapes.includes(frame.requestedShape)
    ) {
      this.wave.shape = frame.requestedShape;
      this.audio.playShapeSwitch(frame.requestedShape);
      this.emitHud();
    }

    let didManualInvert = false;
    if (
      this.permissions.phaseInvert &&
      frame.phaseInvertPressed &&
      this.phaseInvertCooldown <= 0
    ) {
      const yBefore = evaluateEffectiveWaveAt(
        this.wave,
        0,
        this.zones,
        this.worldTime,
      );
      this.wave.phaseRad += Math.PI;
      const yAfter = evaluateEffectiveWaveAt(
        this.wave,
        0,
        this.zones,
        this.worldTime,
      );
      this.phaseInvertCooldown = PHASE_INVERT_COOLDOWN;
      didManualInvert = true;
      this.audio.playPhaseInvert();
      this.pushTeleportFlash(this.wave.offset, yBefore, yAfter, 0.3);
      this.pushTrailPoint(this.wave.offset, yAfter, true);
      this.emitHud();
    }

    if (this.activeTutorial) {
      this.tutorialShownElapsed += realDt;
      const done =
        (this.activeTutorial.action === 'frequency' &&
          (Math.abs(frame.frequencyAxis) > 0.15 ||
            Math.abs(frame.pinchFrequencyDelta) > 0.003)) ||
        (this.activeTutorial.action === 'amplitude' &&
          (Math.abs(frame.amplitudeAxis) > 0.15 ||
            Math.abs(frame.pinchAmplitudeDelta) > 0.003)) ||
        (this.activeTutorial.action === 'shape-square' &&
          this.wave.shape === 'square') ||
        (this.activeTutorial.action === 'shape-pulse' &&
          this.wave.shape === 'pulse') ||
        (this.activeTutorial.action === 'any-shape' &&
          this.wave.shape !== 'sine') ||
        (this.activeTutorial.action === 'phase-invert' && didManualInvert) ||
        (this.activeTutorial.action === 'focus' && this.focusActive) ||
        (this.activeTutorial.action === 'baseline' &&
          (Math.abs(frame.baselineAxis) > 0.15 ||
            Math.abs(frame.touchBaselineDelta) > 0.003 ||
            frame.requestedBaselineY !== null)) ||
        (this.activeTutorial.action === 'flatline' && this.flatlineActive) ||
        (this.activeTutorial.action === 'overclock' && this.overclockActive) ||
        (this.activeTutorial.action === 'harmonic' &&
          (Math.abs(frame.modAxis) > 0.15 ||
            frame.requestedModNormalized !== null)) ||
        (this.activeTutorial.action === 'timed' &&
          this.tutorialShownElapsed > 4.5);

      if (done && this.tutorialShownElapsed > 1.6) {
        this.dismissedTutorials.add(this.activeTutorial.id);
        this.activeTutorial = null;
        this.emitHud();
      } else if (this.wave.offset > this.activeTutorial.x + 36) {
        this.dismissedTutorials.add(this.activeTutorial.id);
        this.activeTutorial = null;
        this.emitHud();
      }
    }

    // 2. Advance moving, orbiting, beat-pulsing, & expanding obstacles
    for (const obs of this.obstacles) {
      if (obs.shattered) continue;
      if (obs.orbitRadius && obs.orbitSpeed) {
        const ang = (obs.orbitPhase ?? 0) + this.elapsedSeconds * obs.orbitSpeed;
        obs.currentX = obs.x + Math.cos(ang) * obs.orbitRadius;
        obs.currentY = obs.y + Math.sin(ang) * obs.orbitRadius;
      } else if (obs.velocityY) {
        obs.currentY += obs.velocityY * dt;
        const limit =
          WORLD_HALF_HEIGHT + (obs.radius ?? (obs.height ?? 1) * 0.5) + 0.5;
        if (obs.currentY < -limit) obs.currentY += limit * 2;
        if (obs.currentY > limit) obs.currentY -= limit * 2;
      }
      if (obs.pulseBeats) {
        const pulse = evaluatePulseLaserState(
          this.elapsedSeconds,
          this.level.bpm,
          obs.pulseBeats,
          obs.pulseDuty ?? 0.45,
          obs.pulsePhase ?? 0,
        );
        obs.pulseState = pulse.state;
        obs.pulseIntensity = pulse.intensity;
      }
      if (obs.expandMinRadius !== undefined && obs.expandMaxRadius !== undefined) {
        obs.currentRadius = evaluateExpandingRadius(
          this.elapsedSeconds,
          this.level.bpm,
          obs.expandMinRadius,
          obs.expandMaxRadius,
          obs.expandBeats ?? 2,
          obs.expandPhase ?? 0,
        );
      }
    }

    // 3. Advance wave offset & phase
    const prevOffset = this.wave.offset;
    const prevPhase = this.wave.phaseRad;
    const prevY = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.zones,
      this.worldTime,
    );

    const dOffset = this.wave.speed * dt;
    this.wave.offset += dOffset;
    this.wave.phaseRad += this.wave.frequency * dOffset;

    let nextY = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.zones,
      this.worldTime,
    );

    // Phase Warp Portals (mirror wave, shift baseline, or morph shape on crossing!)
    let didPortalWarp = false;
    if (this.level.portals) {
      for (const portal of this.level.portals) {
        if (
          !this.triggeredPortalIds.has(portal.id) &&
          this.wave.offset >= portal.x
        ) {
          this.triggeredPortalIds.add(portal.id);
          const yBeforeWarp = nextY;
          if (portal.kind === 'mirror') {
            this.wave.phaseRad += Math.PI;
            this.wave.baselineY = -this.wave.baselineY;
            this.checkpointBanner = portal.label ?? 'PHASE WARP // MIRRORED';
          } else if (portal.kind === 'shift-baseline') {
            this.wave.baselineY = clamp(
              portal.targetBaselineY ?? 0,
              -BASELINE_LIMIT,
              BASELINE_LIMIT,
            );
            this.checkpointBanner = portal.label ?? 'PHASE WARP // AXIS SHIFT';
          } else if (portal.kind === 'shape-shift' && portal.targetShape) {
            this.wave.shape = portal.targetShape;
            this.checkpointBanner =
              portal.label ??
              `PHASE WARP // ${portal.targetShape.toUpperCase()}`;
          }
          nextY = evaluateEffectiveWaveAt(
            this.wave,
            0,
            this.zones,
            this.worldTime,
          );
          this.checkpointBannerTimer = 1.6;
          this.audio.playWarpPortal();
          this.pushTeleportFlash(this.wave.offset, yBeforeWarp, nextY, 0.34);
          this.pushTrailPoint(this.wave.offset, nextY, true);
          this.spawnBurst(
            this.wave.offset,
            nextY,
            portal.accentColor ?? 0xd980ff,
            22,
          );
          didPortalWarp = true;
          this.emitHud();
        }
      }
    }

    // Record compact Ghost sample every ~0.45 world units (campaign levels)
    if (
      !this.level.isEndless &&
      this.wave.offset - this.lastGhostRecordX >= 0.45
    ) {
      this.lastGhostRecordX = this.wave.offset;
      this.recordedGhost.push({
        x: Math.round(this.wave.offset * 100) / 100,
        y: Math.round(nextY * 100) / 100,
        s: this.wave.shape,
      });
    }

    const didTeleport =
      didManualInvert ||
      didPortalWarp ||
      ((this.wave.flatlineBlend ?? 0) < 0.85 &&
        crossedWaveDiscontinuity(
          this.wave.shape,
          prevPhase,
          this.wave.phaseRad,
          this.wave.dutyCycle ?? 0.28,
        ));

    if (
      didTeleport &&
      !didManualInvert &&
      !didPortalWarp &&
      Math.abs(nextY - prevY) > 0.6
    ) {
      this.pushTeleportFlash(this.wave.offset, prevY, nextY, 0.28);
      this.pushTrailPoint(this.wave.offset, nextY, true);
      this.audio.playPhaseTeleport();
    } else if (!didManualInvert && !didPortalWarp) {
      this.pushTrailPoint(this.wave.offset, nextY, false);
    }

    // 4. Activators, Tutorials, Checkpoints
    for (const act of this.level.activators) {
      if (!this.triggeredActivators.has(act.id) && this.wave.offset >= act.x) {
        this.triggeredActivators.add(act.id);
        if (!this.unlockAllControls) {
          this.permissions = this.clonePermissions(act.permissions);
        }
        if (act.forceShape) {
          this.wave.shape = act.forceShape;
        }
        this.emitHud();
      }
    }

    for (const tut of this.level.tutorials) {
      if (
        !this.dismissedTutorials.has(tut.id) &&
        this.activeTutorial?.id !== tut.id &&
        this.wave.offset >= tut.x &&
        this.wave.offset < tut.x + 22
      ) {
        this.activeTutorial = tut;
        this.tutorialShownElapsed = 0;
        this.emitHud();
      }
    }

    for (const cp of this.level.checkpoints) {
      if (!this.reachedCheckpoints.has(cp.id) && this.wave.offset >= cp.x) {
        this.reachedCheckpoints.add(cp.id);
        this.savedCheckpoint = {
          wave: { ...this.wave },
          permissions: this.clonePermissions(this.permissions),
          label: cp.label ?? 'CHECKPOINT REACHED',
        };
        this.checkpointBanner = this.savedCheckpoint.label;
        this.checkpointBannerTimer = 2.2;
        this.audio.playCheckpoint();
        this.spawnBurst(this.wave.offset, nextY, 0x3bf5d0, 14);
        this.emitHud();
      }
    }

    // 5. Resonance Switches (unlocks linked barriers ahead!)
    if (this.level.switches) {
      for (const sw of this.level.switches) {
        if (this.triggeredSwitchIds.has(sw.id)) continue;
        if (Math.abs(sw.x - this.wave.offset) > 1.3) continue;
        if (sw.requiredShape && sw.requiredShape !== this.wave.shape) continue;
        if (
          circleIntersectsCircle(
            this.wave.offset,
            nextY,
            PARTICLE_COLLISION_RADIUS,
            sw.x,
            sw.y,
            SWITCH_RADIUS,
          )
        ) {
          this.triggeredSwitchIds.add(sw.id);
          this.audio.playSwitchTrigger();
          this.spawnBurst(sw.x, sw.y, sw.accentColor ?? 0x3bf5d0, 22);
          this.checkpointBanner = 'RESONANCE DOOR UNLOCKED';
          this.checkpointBannerTimer = 1.6;
          this.emitHud();
        }
      }
    }

    // 6. Power-Up pickups
    for (const pu of this.powerups) {
      if (this.collectedPowerUpIds.has(pu.id)) continue;
      if (Math.abs(pu.x - this.wave.offset) > 1.2) continue;
      if (
        circleIntersectsCircle(
          this.wave.offset,
          nextY,
          PARTICLE_COLLISION_RADIUS,
          pu.x,
          pu.y,
          POWERUP_RADIUS,
        )
      ) {
        this.collectedPowerUpIds.add(pu.id);
        this.audio.playPowerUp();
        if (pu.kind === 'shield') {
          this.activePowerUps.shield = true;
          this.checkpointBanner = 'CAPACITOR SHIELD ACTIVE';
          this.checkpointBannerTimer = 1.8;
          this.spawnBurst(pu.x, pu.y, 0x57f7ff, 20);
        } else if (pu.kind === 'magnet') {
          this.activePowerUps.magnetRemaining = MAGNET_DURATION;
          this.checkpointBanner = 'NODE MAGNET ACTIVE';
          this.checkpointBannerTimer = 1.8;
          this.spawnBurst(pu.x, pu.y, 0xffd166, 20);
        } else if (pu.kind === 'ghost') {
          this.activePowerUps.ghostRemaining = GHOST_DURATION;
          this.checkpointBanner = 'PHASE GHOST — INTANGIBLE';
          this.checkpointBannerTimer = 1.8;
          this.spawnBurst(pu.x, pu.y, 0xd980ff, 20);
        }
        this.emitHud();
      }
    }

    // 7. Energy Node collectibles (with Magnet attraction)
    const magnetOn = this.activePowerUps.magnetRemaining > 0;
    for (const col of this.collectibles) {
      if (col.collected) continue;
      if (magnetOn) {
        const dist = Math.hypot(col.x - this.wave.offset, col.y - nextY);
        if (dist < 4.5 && dist > 0.05) {
          const pull = (1 - dist / 4.5) * 14 * realDt;
          col.x += ((this.wave.offset - col.x) / dist) * pull;
          col.y += ((nextY - col.y) / dist) * pull;
        }
      }
      if (Math.abs(col.x - this.wave.offset) > 1.2) continue;
      if (
        circleIntersectsCircle(
          this.wave.offset,
          nextY,
          PARTICLE_COLLISION_RADIUS,
          col.x,
          col.y,
          COLLECTIBLE_RADIUS,
        )
      ) {
        col.collected = true;
        this.lastPickupAt = performance.now();
        this.focusEnergy = Math.min(1, this.focusEnergy + 0.14);
        this.endlessBonusScore += 150;
        this.audio.playPickup();
        this.spawnBurst(col.x, col.y, 0xffc857, 16);
        this.emitHud();
      }
    }

    // 8. Obstacle collision + Phase Gates + Shatterable Barriers + Linked Doors + Graze
    const intangible =
      this.activePowerUps.ghostRemaining > 0 || this.shieldIframes > 0;

    if (!intangible) {
      const hitObs = didTeleport
        ? this.findCollidingObstacle(this.wave.offset, nextY)
        : this.findSweptCollidingObstacle(
            prevOffset,
            prevY,
            this.wave.offset,
            nextY,
          );

      if (hitObs) {
        if (this.activePowerUps.shield) {
          this.activePowerUps.shield = false;
          this.shieldIframes = SHIELD_IFRAME_DURATION;
          this.screenShake = this.settings.reducedMotion ? 0 : 0.25;
          this.audio.playShieldBreak();
          this.spawnBurst(this.wave.offset, nextY, 0x57f7ff, 26);
          this.checkpointBanner = 'SHIELD ABSORBED IMPACT';
          this.checkpointBannerTimer = 1.4;
          this.emitHud();
        } else {
          this.triggerDeath(this.wave.offset, nextY);
          return;
        }
      } else {
        this.checkNearMissGraze(this.wave.offset, nextY);
      }
    }

    // 9. End-of-level finish gate (campaign & custom levels)
    if (!this.level.isEndless && this.wave.offset >= this.level.length) {
      this.finishLevelRun();
    }
  }

  private finishLevelRun(): void {
    this.screen = 'complete';
    this.completeFade = 0;
    this.input.clearTransientControls();
    this.clearPendingDirectInputs();
    this.audio.playLevelComplete();
    const py = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.zones,
      this.worldTime,
    );
    this.spawnBurst(this.wave.offset, py, 0xffffff, 36);
    const collectedCount = this.collectibles.filter((c) => c.collected).length;
    if (this.onLevelComplete) {
      this.onLevelComplete({
        levelId: this.level.id,
        isEndless: Boolean(this.level.isEndless),
        dailyDate: this.level.id.startsWith('daily-')
          ? this.level.endlessSeedLabel
          : undefined,
        elapsedSeconds: this.elapsedSeconds,
        deaths: this.deaths,
        collected: collectedCount,
        totalCollectibles: this.collectibles.length,
        endlessScore: this.getEndlessScore(),
        endlessDistance: Math.floor(this.wave.offset),
        ghostTrace: this.recordedGhost,
      });
    }
    this.emitHud();
  }

  private findSweptCollidingObstacle(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): LiveObstacle | null {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / 0.12));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      const hit = this.findCollidingObstacle(sx, sy);
      if (hit) return hit;
    }
    return null;
  }

  private findCollidingObstacle(px: number, py: number): LiveObstacle | null {
    for (const obs of this.obstacles) {
      if (obs.shattered) continue;
      if (obs.linkedSwitchId && this.triggeredSwitchIds.has(obs.linkedSwitchId)) {
        continue;
      }
      // Beat-synced pulsing lasers are safe while off or telegraphing!
      if (obs.pulseBeats && obs.pulseState !== 'active') {
        continue;
      }

      const activeRadius = obs.currentRadius ?? obs.radius ?? 0.5;
      const boundR =
        obs.kind === 'rect'
          ? Math.hypot(obs.width ?? 1, obs.height ?? 1) * 0.5
          : activeRadius;
      if (
        Math.abs(obs.currentX - px) >
        boundR + PARTICLE_COLLISION_RADIUS + 0.15
      ) {
        continue;
      }

      const intersects =
        obs.kind === 'rect'
          ? circleIntersectsOrientedRect(
              px,
              py,
              PARTICLE_COLLISION_RADIUS,
              obs.currentX,
              obs.currentY,
              obs.width ?? 1,
              obs.height ?? 1,
              obs.angleDeg ?? 0,
            )
          : circleIntersectsCircle(
              px,
              py,
              PARTICLE_COLLISION_RADIUS,
              obs.currentX,
              obs.currentY,
              activeRadius,
            );

      if (!intersects) continue;

      // Waveform Phase Gate
      if (obs.requiredShape && obs.requiredShape === this.wave.shape) {
        if (!obs.passedGate) {
          obs.passedGate = true;
          this.focusEnergy = Math.min(1, this.focusEnergy + 0.18);
          this.endlessBonusScore += this.overclockActive ? 200 : 100;
          this.audio.playPhaseGatePass();
          this.spawnBurst(px, py, obs.accentColor ?? 0x3bf5d0, 14);
        }
        continue;
      }

      // Shatterable Barrier: breaks harmlessly if riding a sharp waveform (Saw, Square, or Pulse)!
      if (
        obs.shatterable &&
        (this.wave.shape === 'saw' ||
          this.wave.shape === 'square' ||
          this.wave.shape === 'pulse')
      ) {
        obs.shattered = true;
        this.screenShake = this.settings.reducedMotion ? 0 : 0.16;
        this.focusEnergy = Math.min(1, this.focusEnergy + 0.2);
        this.endlessBonusScore += this.overclockActive ? 240 : 120;
        this.audio.playShatter();
        this.spawnBurst(obs.currentX, py, 0xff9f1c, 26);
        this.spawnBurst(obs.currentX, py, 0xffffff, 10);
        continue;
      }

      return obs;
    }
    return null;
  }

  private checkNearMissGraze(px: number, py: number): void {
    for (const obs of this.obstacles) {
      if (
        this.grazedObstacleIds.has(obs.id) ||
        obs.requiredShape ||
        obs.shattered ||
        (obs.pulseBeats && obs.pulseState !== 'active') ||
        (obs.linkedSwitchId && this.triggeredSwitchIds.has(obs.linkedSwitchId))
      ) {
        continue;
      }
      if (Math.abs(obs.currentX - px) > 2.5) continue;
      const activeRadius = obs.currentRadius ?? obs.radius ?? 0.5;
      const dist =
        obs.kind === 'rect'
          ? distanceToOrientedRect(
              px,
              py,
              obs.currentX,
              obs.currentY,
              obs.width ?? 1,
              obs.height ?? 1,
              obs.angleDeg ?? 0,
            )
          : Math.max(
              0,
              Math.hypot(px - obs.currentX, py - obs.currentY) - activeRadius,
            );
      if (
        dist > PARTICLE_COLLISION_RADIUS &&
        dist < PARTICLE_COLLISION_RADIUS + GRAZE_MARGIN
      ) {
        this.grazedObstacleIds.add(obs.id);
        this.focusEnergy = Math.min(1, this.focusEnergy + 0.12);
        this.endlessBonusScore += 40;
        this.spawnBurst(px, py, 0x8df8ff, 6);
      }
    }
  }

  private triggerDeath(x: number, y: number): void {
    this.particleAlive = false;
    this.screenShake = this.settings.reducedMotion ? 0 : 0.42;
    this.deaths += 1;
    this.audio.playDeath();
    this.spawnBurst(x, y, 0xff5a5f, 28);
    this.spawnBurst(x, y, 0xffffff, 14);

    if (this.level.isEndless) {
      // Endless Arcade run ends on fatal impact and saves high score!
      this.screen = 'complete';
      this.completeFade = 0;
      const collectedCount = this.collectibles.filter((c) => c.collected).length;
      if (this.onLevelComplete) {
        this.onLevelComplete({
          levelId: this.level.id,
          isEndless: true,
          dailyDate: this.level.id.startsWith('daily-')
            ? this.level.endlessSeedLabel
            : undefined,
          elapsedSeconds: this.elapsedSeconds,
          deaths: 1,
          collected: collectedCount,
          totalCollectibles: collectedCount,
          endlessScore: this.getEndlessScore(),
          endlessDistance: Math.floor(this.wave.offset),
          ghostTrace: [],
        });
      }
      this.emitHud();
      return;
    }

    this.respawnTimer = RESPAWN_DELAY;
    this.emitHud();
  }

  private respawnAtCheckpoint(): void {
    if (this.savedCheckpoint) {
      this.wave = { ...this.savedCheckpoint.wave };
      this.permissions = this.clonePermissions(this.savedCheckpoint.permissions);
      this.slowMoTimer = SLOW_MO_DURATION;
    } else {
      this.wave = this.makeInitialWave(this.level);
      this.permissions = this.clonePermissions(this.level.initialPermissions);
      this.slowMoTimer = SLOW_MO_DURATION * 0.65;
    }

    for (const act of this.level.activators) {
      if (act.x >= this.wave.offset - 0.01) {
        this.triggeredActivators.delete(act.id);
      }
    }

    for (const obs of this.obstacles) {
      obs.currentX = obs.x;
      obs.currentY = obs.y;
      obs.passedGate = false;
      if (obs.x >= this.wave.offset - 0.5) {
        obs.shattered = false;
      }
    }

    if (this.level.switches) {
      for (const sw of this.level.switches) {
        if (sw.x >= this.wave.offset - 0.5) {
          this.triggeredSwitchIds.delete(sw.id);
        }
      }
    }

    if (this.level.portals) {
      for (const portal of this.level.portals) {
        if (portal.x >= this.wave.offset - 0.5) {
          this.triggeredPortalIds.delete(portal.id);
        }
      }
    }

    for (const pu of this.powerups) {
      if (pu.x >= this.wave.offset - 0.5) {
        this.collectedPowerUpIds.delete(pu.id);
      }
    }

    this.grazedObstacleIds.clear();
    this.activePowerUps.ghostRemaining = 0;
    this.shieldIframes = 0;
    this.focusEnergy = Math.max(this.focusEnergy, 0.5);
    this.flatlineEnergy = 1.0;
    this.flatlineActive = false;
    this.flatlineOverheated = false;
    this.wave.flatlineBlend = 0;
    this.trailCount = 0;
    this.particleAlive = true;
    const py = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.zones,
      this.worldTime,
    );
    this.spawnBurst(this.wave.offset, py, 0x45f3ff, 14);
    this.emitHud();
  }

  private pushTrailPoint(x: number, y: number, broken: boolean): void {
    if (this.trailCount >= TRAIL_POOL_SIZE) {
      // Shift oldest out in-place (FIFO) to preserve polyline order with zero allocation
      for (let i = 1; i < TRAIL_POOL_SIZE; i++) {
        const dst = this.trailPool[i - 1];
        const src = this.trailPool[i];
        dst.x = src.x;
        dst.y = src.y;
        dst.age = src.age;
        dst.broken = src.broken;
      }
      this.trailCount = TRAIL_POOL_SIZE - 1;
    }
    const slot = this.trailPool[this.trailCount++];
    slot.x = x;
    slot.y = y;
    slot.age = 0;
    slot.broken = broken;
  }

  private pushTeleportFlash(
    x: number,
    yFrom: number,
    yTo: number,
    maxLife: number,
  ): void {
    const idx =
      this.flashCount < FLASH_POOL_SIZE ? this.flashCount++ : FLASH_POOL_SIZE - 1;
    const slot = this.flashPool[idx];
    slot.x = x;
    slot.yFrom = yFrom;
    slot.yTo = yTo;
    slot.life = maxLife;
    slot.maxLife = maxLife;
  }

  private spawnBurst(x: number, y: number, color: number, count: number): void {
    const n = this.settings.reducedMotion ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < n; i++) {
      if (this.burstCount >= BURST_POOL_SIZE) break;
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
      const spd = 1.6 + Math.random() * 5.2;
      const maxLife = 0.28 + Math.random() * 0.36;
      const b = this.burstPool[this.burstCount++];
      b.x = x;
      b.y = y;
      b.vx = Math.cos(angle) * spd + this.wave.speed * 0.35;
      b.vy = Math.sin(angle) * spd;
      b.life = maxLife;
      b.maxLife = maxLife;
      b.size = 0.07 + Math.random() * 0.12;
      b.color = color;
    }
  }

  private updateVisualEffects(dt: number): void {
    this.screenShake = Math.max(0, this.screenShake - dt * 1.8);

    // Compact trail pool while keeping chronological order
    let writeTrail = 0;
    for (let i = 0; i < this.trailCount; i++) {
      const p = this.trailPool[i];
      p.age += dt;
      if (p.age <= 0.52) {
        if (writeTrail !== i) {
          const dst = this.trailPool[writeTrail];
          dst.x = p.x;
          dst.y = p.y;
          dst.age = p.age;
          dst.broken = p.broken;
        }
        writeTrail++;
      }
    }
    this.trailCount = writeTrail;

    // Swap-remove expired burst particles (O(1), zero GC allocation)
    let i = 0;
    while (i < this.burstCount) {
      const b = this.burstPool[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 0.94;
      b.vy *= 0.94;
      b.life -= dt;
      if (b.life <= 0) {
        this.burstCount--;
        if (i < this.burstCount) {
          const last = this.burstPool[this.burstCount];
          b.x = last.x;
          b.y = last.y;
          b.vx = last.vx;
          b.vy = last.vy;
          b.life = last.life;
          b.maxLife = last.maxLife;
          b.size = last.size;
          b.color = last.color;
        }
      } else {
        i++;
      }
    }

    // Swap-remove expired teleport flashes
    let fIdx = 0;
    while (fIdx < this.flashCount) {
      const f = this.flashPool[fIdx];
      f.life -= dt;
      if (f.life <= 0) {
        this.flashCount--;
        if (fIdx < this.flashCount) {
          const last = this.flashPool[this.flashCount];
          f.x = last.x;
          f.yFrom = last.yFrom;
          f.yTo = last.yTo;
          f.life = last.life;
          f.maxLife = last.maxLife;
        }
      } else {
        fIdx++;
      }
    }
  }

  private renderFrame(): void {
    if (!this.onRender) return;
    const py = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.zones,
      this.worldTime,
    );
    const angle = evaluateWaveSlopeAngle(
      this.wave,
      this.zones,
      this.worldTime,
    );
    const ghostPose =
      this.settings.showGhost &&
      this.screen === 'playing' &&
      !this.level.isEndless
        ? sampleGhostAtX(this.playbackGhost, this.wave.offset)
        : null;

    this.onRender({
      level: this.level,
      screen: this.screen,
      wave: this.wave,
      particleX: this.wave.offset,
      particleY: py,
      particleAngle: angle,
      particleAlive: this.particleAlive,
      invulnerable: this.shieldIframes > 0,
      activePowerUps: { ...this.activePowerUps },
      focusActive: this.focusActive,
      flatlineActive: this.flatlineActive,
      overclockActive: this.overclockActive,
      launchCountdown: this.launchCountdown,
      respawnProgress: this.particleAlive
        ? 0
        : clamp(1 - this.respawnTimer / RESPAWN_DELAY, 0, 1),
      ghostPose,
      obstacles: this.obstacles,
      zones: this.zones,
      powerups: this.powerups,
      triggeredSwitchIds: this.triggeredSwitchIds,
      triggeredPortalIds: this.triggeredPortalIds,
      collectibles: this.collectibles,
      collectedPowerUpIds: this.collectedPowerUpIds,
      reachedCheckpoints: this.reachedCheckpoints,
      trail: this.trailPool,
      trailCount: this.trailCount,
      bursts: this.burstPool,
      burstCount: this.burstCount,
      teleportFlashes: this.flashPool,
      teleportFlashCount: this.flashCount,
      screenShake: this.screenShake,
      reducedMotion: this.settings.reducedMotion,
      slowMoFactor: this.getCurrentTimeScale(),
      time: this.worldTime,
      completeFade: this.completeFade,
    });
  }

  private emitHud(): void {
    if (!this.onHudUpdate) return;
    const collectedCount = this.collectibles.filter((c) => c.collected).length;
    const zoneLocks = this.getZoneLockState();
    this.onHudUpdate({
      screen: this.screen,
      levelId: this.level.id,
      levelIndex: this.level.index,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      isEndless: Boolean(this.level.isEndless),
      endlessScore: this.getEndlessScore(),
      endlessDistance: Math.floor(this.wave.offset),
      hasNextLevel: this.hasNextLevel,
      isCustomPlaytest: this.isCustomPlaytest,
      progress: this.level.isEndless
        ? 0
        : clamp(this.wave.offset / this.level.length, 0, 1),
      wave: { ...this.wave },
      limits: { ...this.level.limits },
      permissions: {
        amplitude: this.permissions.amplitude,
        frequency: this.permissions.frequency,
        shapes: [...this.permissions.shapes],
        phaseInvert: Boolean(this.permissions.phaseInvert),
        focus: Boolean(this.permissions.focus),
        baselineShift: Boolean(this.permissions.baselineShift),
        flatline: Boolean(this.permissions.flatline),
        overclock: Boolean(this.permissions.overclock),
        harmonicBlend: Boolean(this.permissions.harmonicBlend),
      },
      lockedByZone: {
        frequency: zoneLocks.frequency,
        amplitude: zoneLocks.amplitude,
      },
      collected: collectedCount,
      totalCollectibles: this.collectibles.length,
      deaths: this.deaths,
      elapsedSeconds: this.elapsedSeconds,
      slowMoActive: this.slowMoTimer > 0,
      focusEnergy: this.focusEnergy,
      focusActive: this.focusActive,
      flatlineEnergy: this.flatlineEnergy,
      flatlineActive: this.flatlineActive,
      flatlineOverheated: this.flatlineOverheated,
      overclockActive: this.overclockActive,
      launchCountdown: this.launchCountdown,
      fps: Math.round(this.smoothedFps),
      showPerfHud: this.settings.showPerfHud,
      keyBindings: { ...this.settings.keyBindings },
      phaseInvertCooldown: this.phaseInvertCooldown,
      activePowerUps: { ...this.activePowerUps },
      activeZoneLabel: zoneLocks.label,
      assistSpeed: this.settings.assistSpeed,
      muted: this.audio.isMuted(),
      activeInputDevice: this.activeInputDevice,
      activeTutorial: this.activeTutorial,
      checkpointBanner: this.checkpointBanner,
      lastPickupAt: this.lastPickupAt,
    });
  }
}
