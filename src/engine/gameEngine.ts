import type {
  ActivePowerUps,
  ControlPermissions,
  GameScreen,
  HudSnapshot,
  LevelDef,
  ObstacleDef,
  TutorialPromptDef,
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
  evaluateWaveSlopeAngle,
} from '../wave/waveMath.ts';
import { InputManager } from './input.ts';
import { ProceduralAudioEngine } from '../audio/proceduralAudio.ts';

export interface LiveObstacle extends ObstacleDef {
  currentX: number;
  currentY: number;
  passedGate?: boolean;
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
  obstacles: LiveObstacle[];
  collectibles: LiveCollectible[];
  collectedPowerUpIds: Set<string>;
  reachedCheckpoints: Set<string>;
  trail: TrailPoint[];
  bursts: BurstParticle[];
  teleportFlashes: TeleportFlash[];
  screenShake: number;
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
const PARTICLE_COLLISION_RADIUS = 0.21;
const COLLECTIBLE_RADIUS = 0.46;
const POWERUP_RADIUS = 0.52;
const GRAZE_MARGIN = 0.55;
const WORLD_HALF_HEIGHT = 5.0;
const RESPAWN_DELAY = 0.72;
const SLOW_MO_DURATION = 1.85;
const PHASE_INVERT_COOLDOWN = 0.45;
const SHIELD_IFRAME_DURATION = 1.1;
const MAGNET_DURATION = 8.5;
const GHOST_DURATION = 3.8;
const FIXED_DT = 1 / 120;

export class GameEngine {
  private level: LevelDef;
  private hasNextLevel = false;
  private screen: GameScreen = 'menu';
  private wave: WaveState;
  private permissions: ControlPermissions;
  private unlockAllControls = false;
  private assistSpeed = 1.0;

  private obstacles: LiveObstacle[] = [];
  private collectibles: LiveCollectible[] = [];
  private collectedPowerUpIds = new Set<string>();
  private reachedCheckpoints = new Set<string>();
  private triggeredActivators = new Set<string>();
  private dismissedTutorials = new Set<string>();
  private grazedObstacleIds = new Set<string>();
  private activeTutorial: TutorialPromptDef | null = null;
  private tutorialShownElapsed = 0;

  private savedCheckpoint: SavedCheckpoint | null = null;
  private checkpointBanner: string | null = null;
  private checkpointBannerTimer = 0;

  private particleAlive = true;
  private respawnTimer = 0;
  private slowMoTimer = 0;
  private shieldIframes = 0;
  private phaseInvertCooldown = 0;
  private focusEnergy = 1.0;
  private focusActive = false;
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
  private activeInputDevice: 'keyboard' | 'gamepad' | 'pointer' = 'keyboard';

  private trail: TrailPoint[] = [];
  private bursts: BurstParticle[] = [];
  private teleportFlashes: TeleportFlash[] = [];

  private accumulator = 0;
  private lastFrameMs = 0;
  private rafId: number | null = null;
  private hudEmitCounter = 0;

  readonly input = new InputManager();
  readonly audio = new ProceduralAudioEngine();

  private onHudUpdate?: (snapshot: HudSnapshot) => void;
  private onRender?: (state: RenderState) => void;
  private onLevelComplete?: (result: {
    levelId: string;
    elapsedSeconds: number;
    deaths: number;
    collected: number;
    totalCollectibles: number;
  }) => void;

  constructor(level: LevelDef, hasNextLevel = false) {
    this.level = level;
    this.hasNextLevel = hasNextLevel;
    this.wave = this.makeInitialWave(level);
    this.permissions = this.clonePermissions(level.initialPermissions);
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
      };
    }
    return {
      amplitude: p.amplitude,
      frequency: p.frequency,
      shapes: [...p.shapes],
      phaseInvert: Boolean(p.phaseInvert),
      focus: Boolean(p.focus),
    };
  }

  private resetLevelEntities(): void {
    this.obstacles = this.level.obstacles.map((o) => ({
      ...o,
      currentX: o.x,
      currentY: o.y,
      passedGate: false,
    }));
    this.collectibles = this.level.collectibles.map((c) => ({
      ...c,
      collected: false,
    }));
    this.collectedPowerUpIds.clear();
    this.reachedCheckpoints.clear();
    this.triggeredActivators.clear();
    this.dismissedTutorials.clear();
    this.grazedObstacleIds.clear();
    this.activeTutorial = null;
    this.savedCheckpoint = null;
    this.checkpointBanner = null;
    this.checkpointBannerTimer = 0;
    this.trail = [];
    this.bursts = [];
    this.teleportFlashes = [];
    this.particleAlive = true;
    this.respawnTimer = 0;
    this.slowMoTimer = 0;
    this.shieldIframes = 0;
    this.phaseInvertCooldown = 0;
    this.focusEnergy = 1.0;
    this.focusActive = false;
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
    onLevelComplete?: (result: {
      levelId: string;
      elapsedSeconds: number;
      deaths: number;
      collected: number;
      totalCollectibles: number;
    }) => void,
  ): void {
    this.onRender = onRender;
    this.onHudUpdate = onHudUpdate;
    this.onLevelComplete = onLevelComplete;
  }

  setLevelPreview(level: LevelDef, hasNextLevel: boolean): void {
    this.level = level;
    this.hasNextLevel = hasNextLevel;
    this.wave = this.makeInitialWave(level);
    this.permissions = this.clonePermissions(level.initialPermissions);
    this.resetLevelEntities();
    this.emitHud();
  }

  setAssistSpeed(speed: number): void {
    this.assistSpeed = clamp(speed, 0.75, 1.25);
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
    hasNextLevel = this.hasNextLevel,
    unlockAll = this.unlockAllControls,
    assistSpeed = this.assistSpeed,
  ): void {
    this.level = level;
    this.hasNextLevel = hasNextLevel;
    this.unlockAllControls = unlockAll;
    this.assistSpeed = clamp(assistSpeed, 0.75, 1.25);
    this.wave = this.makeInitialWave(this.level);
    this.permissions = this.clonePermissions(this.level.initialPermissions);
    this.resetLevelEntities();
    this.screen = 'playing';
    this.audio.unlock();
    this.audio.setPaused(false);
    this.audio.startMusic(this.level.bpm, this.level.musicTheme);
    this.emitHud();
  }

  restartFromStart(): void {
    this.startLevel(
      this.level,
      this.hasNextLevel,
      this.unlockAllControls,
      this.assistSpeed,
    );
  }

  returnToMenu(): void {
    this.screen = 'menu';
    this.wave = this.makeInitialWave(this.level);
    this.permissions = this.clonePermissions(this.level.initialPermissions);
    this.resetLevelEntities();
    this.audio.setPaused(true);
    this.emitHud();
  }

  setPaused(paused: boolean): void {
    if (this.screen !== 'playing' && this.screen !== 'paused') return;
    this.screen = paused ? 'paused' : 'playing';
    this.audio.setPaused(paused);
    this.emitHud();
  }

  toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  selectShapeFromUI(shape: WaveShape): void {
    if (this.screen !== 'playing') return;
    this.input.requestShapeFromUI(shape);
  }

  triggerPhaseInvertFromUI(): void {
    if (this.screen !== 'playing') return;
    this.input.requestPhaseInvertFromUI();
  }

  private update(realDt: number): void {
    this.worldTime += realDt;
    const frame = this.input.poll();
    this.activeInputDevice = frame.activeDevice;

    if (frame.pausePressed) {
      if (this.screen === 'playing') {
        this.setPaused(true);
      } else if (this.screen === 'paused') {
        this.setPaused(false);
      }
    }

    if (
      frame.restartPressed &&
      (this.screen === 'playing' ||
        this.screen === 'paused' ||
        this.screen === 'complete')
    ) {
      this.restartFromStart();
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

  private getCurrentTimeScale(): number {
    let scale = this.assistSpeed;
    if (this.slowMoTimer > 0) {
      const t = 1 - this.slowMoTimer / SLOW_MO_DURATION;
      scale *= 0.62 + 0.38 * (t * t);
    }
    if (this.focusActive) {
      scale *= 0.52;
    }
    return scale;
  }

  private getActiveZoneLabel(): string | null {
    const zones = this.level.zones;
    if (!zones) return null;
    for (const z of zones) {
      if (this.wave.offset >= z.xStart && this.wave.offset <= z.xEnd) {
        if (z.label) return z.label;
        if (z.kind === 'amplifier') return 'AMPLIFIER FIELD';
        if (z.kind === 'dampener') return 'DAMPENER FIELD';
        return 'INTERFERENCE ZONE';
      }
    }
    return null;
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

    // Focus / Time Dilation energy management
    if (this.permissions.focus && frame.focusHeld && this.focusEnergy > 0.04) {
      this.focusActive = true;
      this.focusEnergy = Math.max(0, this.focusEnergy - realDt * 0.32);
      if (this.focusEnergy <= 0.01) {
        this.focusActive = false;
      }
    } else {
      this.focusActive = false;
      this.focusEnergy = Math.min(1, this.focusEnergy + realDt * 0.14);
    }

    const timeScale = this.getCurrentTimeScale();
    const dt = realDt * timeScale;
    this.elapsedSeconds += realDt;

    // 1. Player wave controls
    const { limits } = this.level;
    if (this.permissions.amplitude && Math.abs(frame.amplitudeAxis) > 0.01) {
      this.wave.amplitude = clamp(
        this.wave.amplitude + frame.amplitudeAxis * AMP_CHANGE_SPEED * dt,
        limits.minAmplitude,
        limits.maxAmplitude,
      );
    }

    if (this.permissions.frequency && Math.abs(frame.frequencyAxis) > 0.01) {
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

    if (
      frame.requestedShape &&
      frame.requestedShape !== this.wave.shape &&
      this.permissions.shapes.includes(frame.requestedShape)
    ) {
      this.wave.shape = frame.requestedShape;
      this.audio.playShapeSwitch(frame.requestedShape);
      this.emitHud();
    }

    // 180° Phase Invert ability (flips wave vertically by π radians!)
    let didManualInvert = false;
    if (
      this.permissions.phaseInvert &&
      frame.phaseInvertPressed &&
      this.phaseInvertCooldown <= 0
    ) {
      const yBefore = evaluateEffectiveWaveAt(
        this.wave,
        0,
        this.level.zones,
        this.worldTime,
      );
      this.wave.phaseRad += Math.PI;
      const yAfter = evaluateEffectiveWaveAt(
        this.wave,
        0,
        this.level.zones,
        this.worldTime,
      );
      this.phaseInvertCooldown = PHASE_INVERT_COOLDOWN;
      didManualInvert = true;
      this.audio.playPhaseInvert();
      this.teleportFlashes.push({
        x: this.wave.offset,
        yFrom: yBefore,
        yTo: yAfter,
        life: 0.3,
        maxLife: 0.3,
      });
      this.trail.push({
        x: this.wave.offset,
        y: yAfter,
        age: 0,
        broken: true,
      });
      this.emitHud();
    }

    // Dismiss tutorial after player demonstrates the action (or after comfortable display window)
    if (this.activeTutorial) {
      this.tutorialShownElapsed += realDt;
      const done =
        (this.activeTutorial.action === 'frequency' &&
          Math.abs(frame.frequencyAxis) > 0.15) ||
        (this.activeTutorial.action === 'amplitude' &&
          Math.abs(frame.amplitudeAxis) > 0.15) ||
        (this.activeTutorial.action === 'shape-square' &&
          this.wave.shape === 'square') ||
        (this.activeTutorial.action === 'any-shape' &&
          this.wave.shape !== 'sine') ||
        (this.activeTutorial.action === 'phase-invert' && didManualInvert) ||
        (this.activeTutorial.action === 'focus' && this.focusActive) ||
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

    // 2. Advance moving & orbiting obstacles
    for (const obs of this.obstacles) {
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
    }

    // 3. Advance wave offset & phase while preserving world-space stability
    const prevOffset = this.wave.offset;
    const prevPhase = this.wave.phaseRad;
    const prevY = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.level.zones,
      this.worldTime,
    );

    const dOffset = this.wave.speed * dt;
    this.wave.offset += dOffset;
    this.wave.phaseRad += this.wave.frequency * dOffset;

    const nextY = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.level.zones,
      this.worldTime,
    );
    const didTeleport =
      didManualInvert ||
      crossedWaveDiscontinuity(this.wave.shape, prevPhase, this.wave.phaseRad);

    if (didTeleport && !didManualInvert && Math.abs(nextY - prevY) > 0.6) {
      this.teleportFlashes.push({
        x: this.wave.offset,
        yFrom: prevY,
        yTo: nextY,
        life: 0.28,
        maxLife: 0.28,
      });
      this.trail.push({
        x: this.wave.offset,
        y: nextY,
        age: 0,
        broken: true,
      });
      this.audio.playPhaseTeleport();
    } else if (!didManualInvert) {
      this.trail.push({ x: this.wave.offset, y: nextY, age: 0 });
    }

    // 4. Trigger Activators BEFORE Checkpoints so checkpoints capture newly unlocked permissions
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

    // 5. Power-Up pickups
    if (this.level.powerups) {
      for (const pu of this.level.powerups) {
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
    }

    // 6. Energy Node collectibles (with Magnet attraction!)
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
        this.audio.playPickup();
        this.spawnBurst(col.x, col.y, 0xffc857, 16);
        this.emitHud();
      }
    }

    // 7. Obstacle collision + Waveform Phase Gate pass-through + Graze check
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
          // Capacitor Shield absorbs the collision cleanly!
          this.activePowerUps.shield = false;
          this.shieldIframes = SHIELD_IFRAME_DURATION;
          this.screenShake = 0.25;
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

    // 8. End-of-level finish gate
    if (this.wave.offset >= this.level.length) {
      this.screen = 'complete';
      this.completeFade = 0;
      this.audio.playLevelComplete();
      this.spawnBurst(this.wave.offset, nextY, 0xffffff, 36);
      const collectedCount = this.collectibles.filter((c) => c.collected).length;
      if (this.onLevelComplete) {
        this.onLevelComplete({
          levelId: this.level.id,
          elapsedSeconds: this.elapsedSeconds,
          deaths: this.deaths,
          collected: collectedCount,
          totalCollectibles: this.collectibles.length,
        });
      }
      this.emitHud();
    }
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
      const boundR =
        obs.kind === 'rect'
          ? Math.hypot(obs.width ?? 1, obs.height ?? 1) * 0.5
          : (obs.radius ?? 0.5);
      if (Math.abs(obs.currentX - px) > boundR + PARTICLE_COLLISION_RADIUS + 0.15) {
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
              obs.radius ?? 0.5,
            );

      if (!intersects) continue;

      // Waveform Phase Gate: pass safely if riding the matching waveform!
      if (obs.requiredShape && obs.requiredShape === this.wave.shape) {
        if (!obs.passedGate) {
          obs.passedGate = true;
          this.focusEnergy = Math.min(1, this.focusEnergy + 0.18);
          this.audio.playPhaseGatePass();
          this.spawnBurst(px, py, obs.accentColor ?? 0x3bf5d0, 14);
        }
        continue;
      }

      return obs;
    }
    return null;
  }

  private checkNearMissGraze(px: number, py: number): void {
    for (const obs of this.obstacles) {
      if (this.grazedObstacleIds.has(obs.id) || obs.requiredShape) continue;
      if (Math.abs(obs.currentX - px) > 2.5) continue;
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
              Math.hypot(px - obs.currentX, py - obs.currentY) -
                (obs.radius ?? 0.5),
            );
      if (dist > PARTICLE_COLLISION_RADIUS && dist < PARTICLE_COLLISION_RADIUS + GRAZE_MARGIN) {
        this.grazedObstacleIds.add(obs.id);
        this.focusEnergy = Math.min(1, this.focusEnergy + 0.12);
        this.spawnBurst(px, py, 0x8df8ff, 6);
      }
    }
  }

  private triggerDeath(x: number, y: number): void {
    this.particleAlive = false;
    this.respawnTimer = RESPAWN_DELAY;
    this.screenShake = 0.42;
    this.deaths += 1;
    this.audio.playDeath();
    this.spawnBurst(x, y, 0xff5a5f, 28);
    this.spawnBurst(x, y, 0xffffff, 14);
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
    }

    // Re-enable powerups ahead of the checkpoint on respawn
    if (this.level.powerups) {
      for (const pu of this.level.powerups) {
        if (pu.x >= this.wave.offset - 0.5) {
          this.collectedPowerUpIds.delete(pu.id);
        }
      }
    }

    this.grazedObstacleIds.clear();
    this.activePowerUps.ghostRemaining = 0;
    this.shieldIframes = 0;
    this.focusEnergy = Math.max(this.focusEnergy, 0.5);
    this.trail = [];
    this.particleAlive = true;
    const py = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.level.zones,
      this.worldTime,
    );
    this.spawnBurst(this.wave.offset, py, 0x45f3ff, 14);
    this.emitHud();
  }

  private spawnBurst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 1.6 + Math.random() * 5.2;
      const maxLife = 0.28 + Math.random() * 0.36;
      this.bursts.push({
        x,
        y,
        vx: Math.cos(angle) * spd + this.wave.speed * 0.35,
        vy: Math.sin(angle) * spd,
        life: maxLife,
        maxLife,
        size: 0.07 + Math.random() * 0.12,
        color,
      });
    }
  }

  private updateVisualEffects(dt: number): void {
    this.screenShake = Math.max(0, this.screenShake - dt * 1.8);

    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].age += dt;
      if (this.trail[i].age > 0.52) {
        this.trail.splice(i, 1);
      }
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 0.94;
      b.vy *= 0.94;
      b.life -= dt;
      if (b.life <= 0) {
        this.bursts.splice(i, 1);
      }
    }

    for (let i = this.teleportFlashes.length - 1; i >= 0; i--) {
      this.teleportFlashes[i].life -= dt;
      if (this.teleportFlashes[i].life <= 0) {
        this.teleportFlashes.splice(i, 1);
      }
    }
  }

  private renderFrame(): void {
    if (!this.onRender) return;
    const py = evaluateEffectiveWaveAt(
      this.wave,
      0,
      this.level.zones,
      this.worldTime,
    );
    const angle = evaluateWaveSlopeAngle(
      this.wave,
      this.level.zones,
      this.worldTime,
    );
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
      obstacles: this.obstacles,
      collectibles: this.collectibles,
      collectedPowerUpIds: this.collectedPowerUpIds,
      reachedCheckpoints: this.reachedCheckpoints,
      trail: this.trail,
      bursts: this.bursts,
      teleportFlashes: this.teleportFlashes,
      screenShake: this.screenShake,
      slowMoFactor: this.getCurrentTimeScale(),
      time: this.worldTime,
      completeFade: this.completeFade,
    });
  }

  private emitHud(): void {
    if (!this.onHudUpdate) return;
    const collectedCount = this.collectibles.filter((c) => c.collected).length;
    this.onHudUpdate({
      screen: this.screen,
      levelId: this.level.id,
      levelIndex: this.level.index,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      hasNextLevel: this.hasNextLevel,
      progress: clamp(this.wave.offset / this.level.length, 0, 1),
      wave: { ...this.wave },
      limits: { ...this.level.limits },
      permissions: {
        amplitude: this.permissions.amplitude,
        frequency: this.permissions.frequency,
        shapes: [...this.permissions.shapes],
        phaseInvert: Boolean(this.permissions.phaseInvert),
        focus: Boolean(this.permissions.focus),
      },
      collected: collectedCount,
      totalCollectibles: this.collectibles.length,
      deaths: this.deaths,
      elapsedSeconds: this.elapsedSeconds,
      slowMoActive: this.slowMoTimer > 0,
      focusEnergy: this.focusEnergy,
      focusActive: this.focusActive,
      phaseInvertCooldown: this.phaseInvertCooldown,
      activePowerUps: { ...this.activePowerUps },
      activeZoneLabel: this.getActiveZoneLabel(),
      assistSpeed: this.assistSpeed,
      muted: this.audio.isMuted(),
      activeInputDevice: this.activeInputDevice,
      activeTutorial: this.activeTutorial,
      checkpointBanner: this.checkpointBanner,
      lastPickupAt: this.lastPickupAt,
    });
  }
}
