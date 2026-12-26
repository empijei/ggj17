import { Application, Graphics, Sprite, Texture } from 'pixi.js';
import type { GradientStop, WaveShape } from '../types.ts';
import type { LiveObstacle, RenderState } from '../engine/gameEngine.ts';
import { clamp, evaluateWaveAt } from '../wave/waveMath.ts';

const WORLD_HEIGHT = 10.0; // Y in [-5, +5]
const PARTICLE_SCREEN_X_RATIO = 0.22; // Particle rides 22% from left for generous look-ahead

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function lerpColor(c1: number, c2: number, t: number): number {
  const r1 = (c1 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff;
  const b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff;
  const g2 = (c2 >> 8) & 0xff;
  const b2 = c2 & 0xff;
  return (
    (lerpChannel(r1, r2, t) << 16) |
    (lerpChannel(g1, g2, t) << 8) |
    lerpChannel(b1, b2, t)
  );
}

function colorToCss(c: number): string {
  return `#${c.toString(16).padStart(6, '0')}`;
}

function sampleGradient(
  stops: GradientStop[],
  progress: number,
): { top: number; bottom: number } {
  const p = clamp(progress, 0, 1);
  if (stops.length === 0) return { top: 0x201b47, bottom: 0x246b73 };
  if (p <= stops[0].t) {
    return { top: stops[0].topColor, bottom: stops[0].bottomColor };
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (p <= b.t) {
      const localT = (p - a.t) / Math.max(0.0001, b.t - a.t);
      return {
        top: lerpColor(a.topColor, b.topColor, localT),
        bottom: lerpColor(a.bottomColor, b.bottomColor, localT),
      };
    }
  }
  const last = stops[stops.length - 1];
  return { top: last.topColor, bottom: last.bottomColor };
}

const SHAPE_TINT: Record<WaveShape, number> = {
  sine: 0xffffff,
  triangle: 0x8df8ff,
  saw: 0xffd166,
  square: 0x57f7ff,
};

export class PixiWaveRenderer {
  private app: Application | null = null;
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private bgTexture: Texture | null = null;
  private bgSprite: Sprite | null = null;
  private lastTopColor = -1;
  private lastBottomColor = -1;

  private decorGfx = new Graphics();
  private worldGfx = new Graphics();
  private waveGfx = new Graphics();
  private fxGfx = new Graphics();

  constructor() {
    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = 2;
    this.bgCanvas.height = 128;
    const ctx = this.bgCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D gradient canvas');
    }
    this.bgCtx = ctx;
  }

  async mount(container: HTMLElement): Promise<void> {
    const app = new Application();
    await app.init({
      resizeTo: container,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      backgroundColor: 0x0d0a1a,
    });
    container.innerHTML = '';
    container.appendChild(app.canvas);
    app.canvas.style.display = 'block';
    app.canvas.style.width = '100%';
    app.canvas.style.height = '100%';

    this.bgTexture = Texture.from(this.bgCanvas);
    this.bgSprite = new Sprite(this.bgTexture);

    app.stage.addChild(
      this.bgSprite,
      this.decorGfx,
      this.worldGfx,
      this.waveGfx,
      this.fxGfx,
    );
    this.app = app;
  }

  destroy(): void {
    if (this.app) {
      this.app.destroy(true, { children: true, texture: true });
      this.app = null;
    }
  }

  render(state: RenderState): void {
    if (!this.app || !this.bgSprite || !this.bgTexture) return;

    const w = this.app.screen.width;
    const h = this.app.screen.height;
    if (w <= 0 || h <= 0) return;

    const ppu = h / WORLD_HEIGHT; // pixels per world unit
    const progress = clamp(state.wave.offset / state.level.length, 0, 1);

    // 1. Dynamic vibrant gradient background (inspired by Frequency.png)
    const grad = sampleGradient(state.level.backgroundStops, progress);
    if (grad.top !== this.lastTopColor || grad.bottom !== this.lastBottomColor) {
      const g = this.bgCtx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, colorToCss(grad.top));
      g.addColorStop(1, colorToCss(grad.bottom));
      this.bgCtx.fillStyle = g;
      this.bgCtx.fillRect(0, 0, 2, 128);
      this.bgTexture.source.update();
      this.lastTopColor = grad.top;
      this.lastBottomColor = grad.bottom;
    }
    this.bgSprite.width = w;
    this.bgSprite.height = h;

    // Camera mapping with subtle hit shake
    const shakeX =
      state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 18 : 0;
    const shakeY =
      state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 18 : 0;
    const particleScreenX = w * PARTICLE_SCREEN_X_RATIO + shakeX;
    const centerY = h * 0.5 + shakeY;

    const toScreenX = (wx: number) =>
      particleScreenX + (wx - state.wave.offset) * ppu;
    const toScreenY = (wy: number) => centerY - wy * ppu;

    const visibleLeftX = state.wave.offset - (particleScreenX / ppu) - 3;
    const visibleRightX =
      state.wave.offset + ((w - particleScreenX) / ppu) + 3;

    // 2. Parallax PCB background traces & centerline guide
    this.drawParallaxCircuitBg(
      state.wave.offset,
      w,
      h,
      ppu,
      centerY,
      state.time,
    );

    // 3. World elements: checkpoints, finish portal, obstacles, collectibles
    this.worldGfx.clear();
    if (state.screen !== 'menu') {
      this.drawCheckpoints(state, toScreenX, h, visibleLeftX, visibleRightX);
      this.drawFinishPortal(state, toScreenX, centerY, h, ppu, visibleRightX);
      this.drawObstacles(
        state.obstacles,
        toScreenX,
        toScreenY,
        ppu,
        visibleLeftX,
        visibleRightX,
        state.time,
      );
      this.drawCollectibles(
        state,
        toScreenX,
        toScreenY,
        ppu,
        visibleLeftX,
        visibleRightX,
      );
    }

    // 4. The glowing Wave curve + vertical teleport guide markers
    this.drawWaveCurve(
      state,
      w,
      ppu,
      particleScreenX,
      toScreenY,
    );

    // 5. Particle, motion trail, phase-teleport flashes, explosion bursts
    this.drawForegroundEffects(state, toScreenX, toScreenY, ppu, w, h);
  }

  private drawParallaxCircuitBg(
    offset: number,
    w: number,
    h: number,
    ppu: number,
    centerY: number,
    time: number,
  ): void {
    const g = this.decorGfx;
    g.clear();

    // Subtle centerline reference axis
    g.moveTo(0, centerY)
      .lineTo(w, centerY)
      .stroke({ width: 1, color: 0xffffff, alpha: 0.08 });

    // Parallax PCB meander coils & vertical loop traces (inspired by sfondo schermata play & Frequency.png)
    const tileWorld = 16;
    const parallaxOffset = offset * 0.42;
    const firstTile = Math.floor(parallaxOffset / tileWorld) - 1;
    const tilesCount = Math.ceil(w / (tileWorld * ppu)) + 3;

    for (let i = 0; i < tilesCount; i++) {
      const idx = firstTile + i;
      const baseX = (idx * tileWorld - parallaxOffset) * ppu;
      const isAlt = ((idx % 2) + 2) % 2 === 0;

      // Subtle vertical circuit coil
      const coilX = baseX + tileWorld * ppu * 0.25;
      const coilTop = isAlt ? h * 0.06 : h * 0.62;
      const coilW = ppu * 0.95;
      const stepH = ppu * 0.34;

      g.moveTo(coilX, coilTop);
      for (let k = 0; k < 5; k++) {
        const yA = coilTop + k * stepH;
        const yB = yA + stepH * 0.5;
        g.lineTo(coilX + coilW, yA)
          .lineTo(coilX + coilW, yB)
          .lineTo(coilX, yB)
          .lineTo(coilX, yB + stepH * 0.5);
      }
      g.stroke({ width: 2.5, color: 0xffffff, alpha: 0.075, cap: 'round', join: 'round' });

      // Decorative vertical via dots
      const dotX = baseX + tileWorld * ppu * 0.68;
      const dotStartY = isAlt ? h * 0.18 : h * 0.52;
      for (let d = 0; d < 4; d++) {
        const pulse = 0.07 + 0.03 * Math.sin(time * 2 + idx + d);
        g.circle(dotX, dotStartY + d * ppu * 0.42, ppu * 0.1)
          .fill({ color: 0xffffff, alpha: pulse });
      }

      // Tall subtle hairpin trace
      const traceX = baseX + tileWorld * ppu * 0.86;
      const traceH = h * 0.34;
      const traceY = isAlt ? -10 : h - traceH + 10;
      g.roundRect(traceX, traceY, ppu * 0.45, traceH, ppu * 0.22)
        .stroke({ width: 2, color: 0xffffff, alpha: 0.065 });
    }
  }

  private drawCheckpoints(
    state: RenderState,
    toScreenX: (wx: number) => number,
    h: number,
    leftX: number,
    rightX: number,
  ): void {
    const g = this.worldGfx;
    for (const cp of state.level.checkpoints) {
      if (cp.x < leftX || cp.x > rightX) continue;
      const sx = toScreenX(cp.x);
      const reached = state.reachedCheckpoints.has(cp.id);
      const color = reached ? 0x3bf5d0 : 0xffffff;
      const alpha = reached ? 0.55 : 0.22;

      // Vertical dashed checkpoint beam
      const dash = 12;
      for (let y = 16; y < h - 16; y += dash * 2) {
        g.moveTo(sx, y)
          .lineTo(sx, Math.min(h - 16, y + dash))
          .stroke({ width: reached ? 2.5 : 1.5, color, alpha });
      }

      // Top & bottom diamond beacons
      g.circle(sx, 22, 5).fill({ color, alpha: alpha + 0.3 });
      g.circle(sx, h - 22, 5).fill({ color, alpha: alpha + 0.3 });
    }
  }

  private drawFinishPortal(
    state: RenderState,
    toScreenX: (wx: number) => number,
    centerY: number,
    h: number,
    ppu: number,
    rightX: number,
  ): void {
    const fx = state.level.length;
    if (fx > rightX + 2) return;
    const sx = toScreenX(fx);
    const g = this.worldGfx;
    const pulse = 0.85 + 0.15 * Math.sin(state.time * 4.5);

    // Radiant exit column
    g.rect(sx - ppu * 0.6, 0, ppu * 1.2, h).fill({
      color: 0xffffff,
      alpha: 0.14 * pulse,
    });
    g.rect(sx - ppu * 0.16, 0, ppu * 0.32, h).fill({
      color: 0x3bf5d0,
      alpha: 0.65 * pulse,
    });
    g.circle(sx, centerY, ppu * 1.15 * pulse).stroke({
      width: 3,
      color: 0xffffff,
      alpha: 0.8,
    });
  }

  private drawObstacles(
    obstacles: LiveObstacle[],
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    ppu: number,
    leftX: number,
    rightX: number,
    time: number,
  ): void {
    const g = this.worldGfx;

    for (const obs of obstacles) {
      const halfW = obs.kind === 'rect' ? (obs.width ?? 1) * 0.5 : (obs.radius ?? 0.5);
      if (obs.x + halfW < leftX || obs.x - halfW > rightX) continue;

      const accent = obs.accentColor ?? 0xff3b9a;

      if (obs.kind === 'rect') {
        const rw = (obs.width ?? 1) * ppu;
        const rh = (obs.height ?? 1) * ppu;
        const rx = toScreenX(obs.x) - rw * 0.5;
        const ry = toScreenY(obs.currentY) - rh * 0.5;
        const radius = Math.min(rw, rh) * 0.42;

        // Translucent circuit housing halo (signature look from Frequency.png)
        const pad = Math.min(8, ppu * 0.15);
        g.roundRect(rx - pad, ry - pad, rw + pad * 2, rh + pad * 2, radius + pad)
          .fill({
            color: obs.teleportHint ? accent : 0x05070d,
            alpha: obs.teleportHint ? 0.2 : 0.32,
          });

        // Solid obsidian core
        g.roundRect(rx, ry, rw, rh, radius).fill({ color: 0x0a0d14, alpha: 0.96 });

        if (obs.teleportHint) {
          // Cyan electric border & phase-chevron pattern signaling Square-wave teleportability
          const glowPulse = 0.65 + 0.35 * Math.sin(time * 5.2);
          g.roundRect(rx, ry, rw, rh, radius).stroke({
            width: 2.5,
            color: accent,
            alpha: 0.85 * glowPulse,
          });
          // Internal horizontal dashed energy trace
          const cy = ry + rh * 0.5;
          for (let px = rx + 18; px < rx + rw - 18; px += 22) {
            g.moveTo(px, cy)
              .lineTo(px + 10, cy)
              .stroke({ width: 2.5, color: accent, alpha: 0.8, cap: 'round' });
          }
        } else {
          // Subtle rim & PCB LED pin details
          g.roundRect(rx, ry, rw, rh, radius).stroke({
            width: 1.5,
            color: 0xffffff,
            alpha: 0.14,
          });

          if (rh > rw * 1.4) {
            // Vertical circuit pillar: LED dots along spine
            const cx = rx + rw * 0.5;
            const count = Math.max(3, Math.min(7, Math.floor(rh / (ppu * 0.72))));
            const span = rh * 0.65;
            const startY = ry + (rh - span) * 0.5;
            g.moveTo(cx, startY)
              .lineTo(cx, startY + span)
              .stroke({ width: 2, color: 0x2a3346, alpha: 0.9 });

            for (let i = 0; i < count; i++) {
              const py = startY + (span * i) / Math.max(1, count - 1);
              const isLit = i === Math.floor(count * 0.5);
              g.circle(cx, py, Math.min(rw * 0.22, ppu * 0.18)).fill({
                color: isLit ? accent : 0x1b2232,
              });
              g.circle(cx, py, Math.min(rw * 0.1, ppu * 0.08)).fill({
                color: isLit ? 0xffffff : 0x9aa9c4,
                alpha: isLit ? 0.95 : 0.65,
              });
            }
          } else {
            // Horizontal corridor rail: clean tech pin dots
            const cy = ry + rh * 0.5;
            const step = ppu * 1.4;
            for (let px = rx + ppu * 0.9; px < rx + rw - ppu * 0.8; px += step) {
              g.circle(px, cy, ppu * 0.11).fill({ color: accent, alpha: 0.7 });
              g.circle(px, cy, ppu * 0.05).fill({ color: 0xffffff, alpha: 0.85 });
            }
          }
        }
      } else {
        // Circular circuit node (homage to Elegance.png & FallingObstacle)
        const cx = toScreenX(obs.x);
        const cy = toScreenY(obs.currentY);
        const r = (obs.radius ?? 0.5) * ppu;

        g.circle(cx, cy, r + ppu * 0.18).fill({ color: 0x05070d, alpha: 0.3 });
        g.circle(cx, cy, r).fill({ color: 0x0a0d14, alpha: 0.96 });
        g.circle(cx, cy, r).stroke({ width: 2.2, color: accent, alpha: 0.85 });
        g.circle(cx, cy, r * 0.45).stroke({ width: 2, color: 0xffffff, alpha: 0.45 });
        g.circle(cx, cy, r * 0.16).fill({ color: accent, alpha: 0.95 });
      }
    }
  }

  private drawCollectibles(
    state: RenderState,
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    ppu: number,
    leftX: number,
    rightX: number,
  ): void {
    const g = this.worldGfx;

    for (const col of state.level.collectibles) {
      if (state.collectedIds.has(col.id)) continue;
      if (col.x < leftX || col.x > rightX) continue;

      const sx = toScreenX(col.x);
      const bob = Math.sin(state.time * 4.2 + col.x * 0.7) * 0.08;
      const sy = toScreenY(col.y + bob);
      const pulse = 1 + 0.14 * Math.sin(state.time * 5 + col.x);
      const r = ppu * 0.24 * pulse;

      // Soft warm amber halo (inspired by the glowing orange triangle collectibles in Frequency.png!)
      g.circle(sx, sy, r * 2.4).fill({ color: 0xffb84d, alpha: 0.15 });
      g.circle(sx, sy, r * 1.45).fill({ color: 0xffd166, alpha: 0.28 });

      // Glowing crisp triangle core
      const angle = state.time * 1.4 + col.x;
      const pts: number[] = [];
      for (let i = 0; i < 3; i++) {
        const a = angle + (i * Math.PI * 2) / 3;
        pts.push(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      }
      g.poly(pts).fill({ color: 0xff9f1c, alpha: 0.98 });
      g.circle(sx, sy, r * 0.35).fill({ color: 0xffffff, alpha: 0.95 });
    }
  }

  private drawWaveCurve(
    state: RenderState,
    w: number,
    ppu: number,
    particleScreenX: number,
    toScreenY: (wy: number) => number,
  ): void {
    const g = this.waveGfx;
    g.clear();

    const waveColor = SHAPE_TINT[state.wave.shape];
    const samples = Math.min(480, Math.max(220, Math.floor(w / 3)));
    const stepPx = w / (samples - 1);
    const jumpThresholdPx = Math.max(18, state.wave.amplitude * ppu * 0.85);

    const pts: Array<{ x: number; y: number; jumped: boolean }> = [];
    let prevY = 0;

    for (let i = 0; i < samples; i++) {
      const sx = i * stepPx;
      const dx = (sx - particleScreenX) / ppu;
      const wy = evaluateWaveAt(state.wave, dx);
      const sy = toScreenY(wy);
      const jumped =
        i > 0 &&
        (state.wave.shape === 'square' || state.wave.shape === 'saw') &&
        Math.abs(sy - prevY) > jumpThresholdPx;
      pts.push({ x: sx, y: sy, jumped });
      prevY = sy;
    }

    // Soft outer glow pass
    let drawing = false;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!drawing || p.jumped) {
        g.moveTo(p.x, p.y);
        drawing = true;
      } else {
        g.lineTo(p.x, p.y);
      }
    }
    g.stroke({
      width: 7,
      color: waveColor,
      alpha: 0.18,
      cap: 'round',
      join: 'round',
    });

    // Crisp main wave core pass
    drawing = false;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.jumped && i > 0) {
        // Draw dashed vertical phase-teleport indicator on square/saw jumps!
        const prev = pts[i - 1];
        const yMin = Math.min(prev.y, p.y);
        const yMax = Math.max(prev.y, p.y);
        for (let dy = yMin + 4; dy < yMax - 4; dy += 11) {
          g.moveTo(p.x, dy).lineTo(p.x, Math.min(yMax - 2, dy + 5));
        }
        g.stroke({ width: 1.5, color: 0x57f7ff, alpha: 0.42 });
        g.moveTo(p.x, p.y);
        drawing = true;
      } else if (!drawing) {
        g.moveTo(p.x, p.y);
        drawing = true;
      } else {
        g.lineTo(p.x, p.y);
      }
    }
    g.stroke({
      width: 2.6,
      color: 0xffffff,
      alpha: state.screen === 'menu' ? 0.55 : 0.9,
      cap: 'round',
      join: 'round',
    });
  }

  private drawForegroundEffects(
    state: RenderState,
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    ppu: number,
    w: number,
    h: number,
  ): void {
    const g = this.fxGfx;
    g.clear();

    // 1. Phase-teleport lightning flash
    for (const f of state.teleportFlashes) {
      const t = f.life / f.maxLife;
      const sx = toScreenX(f.x);
      const y1 = toScreenY(f.yFrom);
      const y2 = toScreenY(f.yTo);
      g.moveTo(sx, y1)
        .lineTo(sx, y2)
        .stroke({ width: 6 * t, color: 0x57f7ff, alpha: 0.45 * t });
      g.moveTo(sx, y1)
        .lineTo(sx, y2)
        .stroke({ width: 2 * t, color: 0xffffff, alpha: 0.9 * t });
      g.circle(sx, y1, ppu * 0.45 * (1 - t) + 4).stroke({
        width: 2,
        color: 0x57f7ff,
        alpha: 0.65 * t,
      });
      g.circle(sx, y2, ppu * 0.55 * (1 - t) + 4).stroke({
        width: 2,
        color: 0xffffff,
        alpha: 0.85 * t,
      });
    }

    // 2. Particle motion trail
    const trail = state.trail;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      if (b.broken) continue;
      const alpha = clamp(1 - b.age / 0.52, 0, 1);
      g.moveTo(toScreenX(a.x), toScreenY(a.y))
        .lineTo(toScreenX(b.x), toScreenY(b.y))
        .stroke({
          width: 4.5 * alpha,
          color: SHAPE_TINT[state.wave.shape],
          alpha: alpha * 0.55,
          cap: 'round',
        });
    }

    // 3. The Electron particle itself (morphs shape with active waveform!)
    if (state.screen !== 'menu' && state.particleAlive) {
      const px = toScreenX(state.particleX);
      const py = toScreenY(state.particleY);
      const r = ppu * 0.31;
      const tint = SHAPE_TINT[state.wave.shape];

      // Ambient glow rings
      g.circle(px, py, r * 2.5).fill({ color: tint, alpha: 0.14 });
      g.circle(px, py, r * 1.55).fill({ color: tint, alpha: 0.28 });

      // Slow-motion grace ring after checkpoint respawn
      if (state.slowMoFactor < 0.98) {
        g.circle(px, py, r * 2.1).stroke({
          width: 2,
          color: 0x3bf5d0,
          alpha: 0.75,
        });
      }

      // Morphing electron geometry:
      // sine -> circle, triangle/saw -> directional triangle, square -> crisp square
      if (state.wave.shape === 'sine') {
        g.circle(px, py, r).fill({ color: 0xffffff });
        g.circle(px, py, r * 0.45).fill({ color: 0x3bf5d0 });
      } else if (state.wave.shape === 'square') {
        const s = r * 1.75;
        g.roundRect(px - s * 0.5, py - s * 0.5, s, s, 4).fill({
          color: 0xffffff,
        });
        g.roundRect(px - s * 0.28, py - s * 0.28, s * 0.56, s * 0.56, 2).fill({
          color: 0x45f3ff,
        });
      } else {
        // Triangle / Sawtooth pointed along tangent (-angle because screen Y is flipped)
        const ang = -state.particleAngle;
        const tipR = r * 1.32;
        const backR = r * 1.05;
        const pts = [
          px + Math.cos(ang) * tipR,
          py + Math.sin(ang) * tipR,
          px + Math.cos(ang + 2.35) * backR,
          py + Math.sin(ang + 2.35) * backR,
          px + Math.cos(ang - 2.35) * backR,
          py + Math.sin(ang - 2.35) * backR,
        ];
        g.poly(pts).fill({ color: 0xffffff });
        g.circle(px, py, r * 0.34).fill({
          color: state.wave.shape === 'saw' ? 0xffb020 : 0x57f7ff,
        });
      }
    }

    // 4. Explosion / pickup burst particles
    for (const b of state.bursts) {
      const alpha = clamp(b.life / b.maxLife, 0, 1);
      g.circle(toScreenX(b.x), toScreenY(b.y), b.size * ppu * (0.4 + 0.6 * alpha))
        .fill({ color: b.color, alpha });
    }

    // 5. Smooth bright flash fade on level complete (homage to EndLevel.cs)
    if (state.completeFade > 0) {
      g.rect(0, 0, w, h).fill({
        color: 0xffffff,
        alpha: state.completeFade * 0.22,
      });
    }
  }
}
