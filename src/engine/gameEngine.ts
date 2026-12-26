import type {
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
  circleIntersectsRect,
  clamp,
  crossedWaveDiscontinuity,
  evaluateWaveAt,
  evaluateWaveSlopeAngle,
} from '../wave/waveMath.ts';
import { InputManager } from './input.ts';
import { ProceduralAudioEngine } from '../audio/proceduralAudio.ts';

export interface LiveObstacle extends ObstacleDef {
  currentY: number;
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
  obstacles: LiveObstacle[];
  collectedIds: Set<string>;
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

const AMP_CHANGE_SPEED = 3.2;
const FREQ_CHANGE_BASE = 0.55;
const FREQ_CHANGE_SCALE = 1.25;
const PARTICLE_COLLISION_RADIUS = 0.25;
const COLLECTIBLE_RADIUS = 0.42;
const WORLD_HALF_HEIGHT = 5.0;
const RESPAWN_DELAY = 0.72;
const SLOW_MO_DURATION = 1.85;
const FIXED_DT = 1 / 120;

export class GameEngine {
  private level: LevelDef;
  private screen: GameScreen = 'menu';
  private wave: WaveState;
  private permissions: ControlPermissions;
  private unlockAllControls = false;

  private obstacles: LiveObstacle[] = [];
  private collectedIds = new Set<string>();
  private reachedCheckpoints = new Set<string>();
  private triggeredActivators = new Set<string>();
  private dismissedTutorials = new Set<string>();
  private activeTutorial: TutorialPromptDef | null = null;
  private tutorialShownElapsed = 0;

  private savedCheckpoint: SavedCheckpoint | null = null;
  private checkpointBanner: string | null = null;
  private checkpointBannerTimer = 0;

  private particleAlive = true;
  private respawnTimer = 0;
  private slowMoTimer = 0;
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

  constructor(level: LevelDef) {
    this.level = level;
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
      };
    }
    return {
      amplitude: p.amplitude,
      frequency: p.frequency,
      shapes: [...p.shapes],
    };
  }

  private resetLevelEntities(): void {
    this.obstacles = this.level.obstacles.map((o) => ({
      ...o,
      currentY: o.y,
    }));
    this.collectedIds.clear();
    this.reachedCheckpoints.clear();
    this.triggeredActivators.clear();
    this.dismissedTutorials.clear();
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
    this.screenShake = 0;
    this.completeFade = 0;
    this.deaths = 0;
    this.elapsedSeconds = 0;
  }

  setCallbacks(
    onRender: (state: RenderState) => void,
    onHudUpdate: (snapshot: HudSnapshot) => void,
  ): void {
    this.onRender = onRender;
    this.onHudUpdate = onHudUpdate;
  }

  setUnlockAllControls(enabled: boolean): void {
    this.unlockAllControls = enabled;
    if (enabled) {
      this.permissions = {
        amplitude: true,
        frequency: true,
        shapes: [...ALL_WAVE_SHAPES],
      };
    }
    this.emitHud();
  }

  startLoop(): void {
    if (this.rafId !== null) return;
    this.input.attach();
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.lastFrameMs = performance.now();
    this.emitHud();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastFrameMs) / 1000));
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

  startLevel(unlockAll = this.unlockAllControls): void {
    this.unlockAllControls = unlockAll;
    this.wave = this.makeInitialWave(this.level);
    this.permissions = this.clonePermissions(this.level.initialPermissions);
    this.resetLevelEntities();
    this.screen = 'playing';
    this.audio.unlock();
    this.audio.setPaused(false);
    this.audio.startMusic(this.level.bpm);
    this.emitHud();
  }

  restartFromStart(): void {
    this.startLevel(this.unlockAllControls);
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
      // Gentle ambient scrolling wave behind the title menu
      this.wave.phaseRad += this.wave.frequency * this.wave.speed * realDt * 0.45;
      this.wave.amplitude = 2.1 + Math.sin(this.worldTime * 0.6) * 0.55;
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

    // Active playing state — fixed-timestep simulation
    this.accumulator += realDt;
    while (this.accumulator >= FIXED_DT) {
      this.stepSimulation(FIXED_DT, frame);
      // Consume one-shot shape request on first fixed substep
      frame.requestedShape = null;
      this.accumulator -= FIXED_DT;
    }

    // Update procedural audio parameters continuously from wave state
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
    if (this.slowMoTimer <= 0) return 1.0;
    const t = 1 - this.slowMoTimer / SLOW_MO_DURATION;
    // Smoothly ramp from 0.62 back to 1.0 over the grace period (homage to CheckpointSystem.cs)
    return 0.62 + 0.38 * (t * t);
  }

  private stepSimulation(
    realDt: number,
    frame: ReturnType<InputManager['poll']>,
  ): void {
    this.updateVisualEffects(realDt);

    if (this.checkpointBannerTimer > 0) {
      this.checkpointBannerTimer = Math.max(0, this.checkpointBannerTimer - realDt);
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

    const timeScale = this.getCurrentTimeScale();
    const dt = realDt * timeScale;
    this.elapsedSeconds += realDt;

    // 1. Apply player wave controls (frame-rate independent!)
    const { limits } = this.level;
    if (this.permissions.amplitude && Math.abs(frame.amplitudeAxis) > 0.01) {
      this.wave.amplitude = clamp(
        this.wave.amplitude + frame.amplitudeAxis * AMP_CHANGE_SPEED * dt,
        limits.minAmplitude,
        limits.maxAmplitude,
      );
    }

    if (this.permissions.frequency && Math.abs(frame.frequencyAxis) > 0.01) {
      // Smooth exponential-feel sensitivity: pressing Right stretches wave (lowers freq),
      // pressing Left compresses wave (raises freq), matching original Controls.cs.
      const normFreq =
        (this.wave.frequency - limits.minFrequency) /
        Math.max(0.001, limits.maxFrequency - limits.minFrequency);
      const speedFactor = FREQ_CHANGE_BASE + Math.pow(normFreq, 1.15) * FREQ_CHANGE_SCALE;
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

    // Dismiss active tutorial once player demonstrates the action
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
          this.wave.shape !== 'sine');
      if (done && this.tutorialShownElapsed > 0.55) {
        this.dismissedTutorials.add(this.activeTutorial.id);
        this.activeTutorial = null;
        this.emitHud();
      } else if (this.wave.offset > this.activeTutorial.x + 28) {
        this.dismissedTutorials.add(this.activeTutorial.id);
        this.activeTutorial = null;
        this.emitHud();
      }
    }

    // 2. Advance moving obstacles
    for (const obs of this.obstacles) {
      if (obs.velocityY) {
        obs.currentY += obs.velocityY * dt;
        const limit = WORLD_HALF_HEIGHT + (obs.radius ?? (obs.height ?? 1) * 0.5) + 0.5;
        if (obs.currentY < -limit) obs.currentY += limit * 2;
        if (obs.currentY > limit) obs.currentY -= limit * 2;
      }
    }

    // 3. Advance wave offset & phase while preserving world-space stability!
    const prevOffset = this.wave.offset;
    const prevPhase = this.wave.phaseRad;
    const prevY = evaluateWaveAt(this.wave, 0);

    const dOffset = this.wave.speed * dt;
    this.wave.offset += dOffset;
    this.wave.phaseRad += this.wave.frequency * dOffset;

    const nextY = evaluateWaveAt(this.wave, 0);
    const didTeleport = crossedWaveDiscontinuity(
      this.wave.shape,
      prevPhase,
      this.wave.phaseRad,
    );

    // Trail & phase-teleport VFX
    if (didTeleport && Math.abs(nextY - prevY) > 0.6) {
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
    } else {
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

    // 5. Collectibles check
    for (const col of this.level.collectibles) {
      if (this.collectedIds.has(col.id)) continue;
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
        this.collectedIds.add(col.id);
        this.lastPickupAt = performance.now();
        this.audio.playPickup();
        this.spawnBurst(col.x, col.y, 0xffc857, 16);
        this.emitHud();
      }
    }

    // 6. Obstacle collision check
    // - On a Square/Saw phase-teleport: ONLY test the landing position (x, nextY),
    //   allowing the particle to teleport cleanly across central barriers!
    // - On continuous movement: sub-step along the segment to prevent tunneling.
    const hit = didTeleport
      ? this.checkPointCollision(this.wave.offset, nextY)
      : this.checkSweptCollision(prevOffset, prevY, this.wave.offset, nextY);

    if (hit) {
      this.triggerDeath(this.wave.offset, nextY);
      return;
    }

    // 7. End-of-level finish gate
    if (this.wave.offset >= this.level.length) {
      this.screen = 'complete';
      this.completeFade = 0;
      this.audio.playLevelComplete();
      this.spawnBurst(this.wave.offset, nextY, 0xffffff, 36);
      this.emitHud();
    }
  }

  private checkSweptCollision(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): boolean {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / 0.12));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      if (this.checkPointCollision(sx, sy)) {
        return true;
      }
    }
    return false;
  }

  private checkPointCollision(px: number, py: number): boolean {
    for (const obs of this.obstacles) {
      const halfW = obs.kind === 'rect' ? (obs.width ?? 1) * 0.5 : (obs.radius ?? 0.5);
      if (Math.abs(obs.x - px) > halfW + PARTICLE_COLLISION_RADIUS + 0.1) {
        continue;
      }
      if (obs.kind === 'rect') {
        if (
          circleIntersectsRect(
            px,
            py,
            PARTICLE_COLLISION_RADIUS,
            obs.x,
            obs.currentY,
            obs.width ?? 1,
            obs.height ?? 1,
          )
        ) {
          return true;
        }
      } else {
        if (
          circleIntersectsCircle(
            px,
            py,
            PARTICLE_COLLISION_RADIUS,
            obs.x,
            obs.currentY,
            obs.radius ?? 0.5,
          )
        ) {
          return true;
        }
      }
    }
    return false;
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

    // Reset any activators at or ahead of the respawn position so they re-trigger reliably
    for (const act of this.level.activators) {
      if (act.x >= this.wave.offset - 0.01) {
        this.triggeredActivators.delete(act.id);
      }
    }

    // Reset moving obstacles to their initial Y for consistent retry timing
    for (const obs of this.obstacles) {
      obs.currentY = obs.y;
    }

    this.trail = [];
    this.particleAlive = true;
    const py = evaluateWaveAt(this.wave, 0);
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
    const py = evaluateWaveAt(this.wave, 0);
    const angle = evaluateWaveSlopeAngle(this.wave);
    this.onRender({
      level: this.level,
      screen: this.screen,
      wave: this.wave,
      particleX: this.wave.offset,
      particleY: py,
      particleAngle: angle,
      particleAlive: this.particleAlive,
      obstacles: this.obstacles,
      collectedIds: this.collectedIds,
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
    this.onHudUpdate({
      screen: this.screen,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      progress: clamp(this.wave.offset / this.level.length, 0, 1),
      wave: { ...this.wave },
      limits: { ...this.level.limits },
      permissions: {
        amplitude: this.permissions.amplitude,
        frequency: this.permissions.frequency,
        shapes: [...this.permissions.shapes],
      },
      collected: this.collectedIds.size,
      totalCollectibles: this.level.collectibles.length,
      deaths: this.deaths,
      elapsedSeconds: this.elapsedSeconds,
      slowMoActive: this.slowMoTimer > 0,
      muted: this.audio.isMuted(),
      activeInputDevice: this.activeInputDevice,
      activeTutorial: this.activeTutorial,
      checkpointBanner: this.checkpointBanner,
      lastPickupAt: this.lastPickupAt,
    });
  }
}
