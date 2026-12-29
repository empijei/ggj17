import { Application, Graphics, Sprite, Texture } from 'pixi.js';
import type {
  GradientStop,
  ModulatorZoneDef,
  PhasePortalDef,
  PowerUpDef,
  ResonanceSwitchDef,
  WaveShape,
} from '../types.ts';
import type { LiveObstacle, RenderState } from '../engine/gameEngine.ts';
import {
  clamp,
  evaluateCarrierWaveAt,
  evaluateEffectiveWaveAt,
} from '../wave/waveMath.ts';

const WORLD_HEIGHT = 10.0;
const PARTICLE_SCREEN_X_RATIO = 0.22;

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
  pulse: 0xff6bd6,
};

const GATE_COLOR: Record<WaveShape, number> = {
  sine: 0x58a6ff,
  triangle: 0x3bf5d0,
  saw: 0xffb020,
  square: 0xd980ff,
  pulse: 0xff5ec4,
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

    const ppu = h / WORLD_HEIGHT;
    const progress = state.level.isEndless
      ? (state.wave.offset % 240) / 240
      : clamp(state.wave.offset / state.level.length, 0, 1);

    // 1. Dynamic vibrant gradient background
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

    const shakeMag = state.reducedMotion ? 0 : state.screenShake * 18;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag : 0;
    const particleScreenX = w * PARTICLE_SCREEN_X_RATIO + shakeX;
    const centerY = h * 0.5 + shakeY;

    const toScreenX = (wx: number) =>
      particleScreenX + (wx - state.wave.offset) * ppu;
    const toScreenY = (wy: number) => centerY - wy * ppu;

    const visibleLeftX = state.wave.offset - particleScreenX / ppu - 4;
    const visibleRightX =
      state.wave.offset + (w - particleScreenX) / ppu + 4;

    // 2. Parallax PCB traces + shifted baseline guide
    this.drawParallaxCircuitBg(
      state.wave.offset,
      w,
      h,
      ppu,
      centerY,
      toScreenY(state.wave.baselineY),
      Math.abs(state.wave.baselineY) > 0.05,
      state.time,
    );

    // 3. World elements
    this.worldGfx.clear();
    if (state.screen !== 'menu' && state.screen !== 'editor') {
      if (state.zones.length > 0) {
        this.drawModulatorZones(
          state.zones,
          toScreenX,
          toScreenY,
          h,
          visibleLeftX,
          visibleRightX,
          state.time,
        );
      }
      this.drawCheckpoints(state, toScreenX, h, visibleLeftX, visibleRightX);
      if (state.level.portals && state.level.portals.length > 0) {
        this.drawPortals(
          state.level.portals,
          state.triggeredPortalIds,
          toScreenX,
          toScreenY,
          centerY,
          h,
          ppu,
          visibleLeftX,
          visibleRightX,
          state.time,
        );
      }
      if (!state.level.isEndless) {
        this.drawFinishPortal(state, toScreenX, centerY, h, ppu, visibleRightX);
      }
      this.drawObstacles(
        state.obstacles,
        state.wave.shape,
        state.triggeredSwitchIds,
        toScreenX,
        toScreenY,
        ppu,
        visibleLeftX,
        visibleRightX,
        state.time,
      );
      if (state.level.switches) {
        this.drawSwitches(
          state.level.switches,
          state.obstacles,
          state.triggeredSwitchIds,
          toScreenX,
          toScreenY,
          ppu,
          visibleLeftX,
          visibleRightX,
          state.time,
        );
      }
      if (state.powerups.length > 0) {
        this.drawPowerUps(
          state.powerups,
          state.collectedPowerUpIds,
          toScreenX,
          toScreenY,
          ppu,
          visibleLeftX,
          visibleRightX,
          state.time,
        );
      }
      this.drawCollectibles(
        state,
        toScreenX,
        toScreenY,
        ppu,
        visibleLeftX,
        visibleRightX,
      );
    }

    // 4. Wave curve
    this.drawWaveCurve(state, w, ppu, particleScreenX, toScreenY);

    // 5. Particle, Ghost, trail, teleports, bursts
    this.drawForegroundEffects(state, toScreenX, toScreenY, ppu, w, h);
  }

  private drawParallaxCircuitBg(
    offset: number,
    w: number,
    h: number,
    ppu: number,
    centerY: number,
    baselineScreenY: number,
    baselineShifted: boolean,
    time: number,
  ): void {
    const g = this.decorGfx;
    g.clear();

    g.moveTo(0, centerY)
      .lineTo(w, centerY)
      .stroke({ width: 1, color: 0xffffff, alpha: 0.08 });

    if (baselineShifted) {
      for (let x = 0; x < w; x += 22) {
        g.moveTo(x, baselineScreenY)
          .lineTo(x + 10, baselineScreenY)
          .stroke({ width: 1.4, color: 0x3bf5d0, alpha: 0.32 });
      }
    }

    // Deep far-parallax circuit grid (0.18x speed)
    const farTile = 22;
    const farOffset = offset * 0.18;
    const farFirst = Math.floor(farOffset / farTile) - 1;
    const farCount = Math.ceil(w / (farTile * ppu)) + 3;
    for (let i = 0; i < farCount; i++) {
      const idx = farFirst + i;
      const fx = (idx * farTile - farOffset) * ppu;
      g.moveTo(fx, 0)
        .lineTo(fx, h)
        .stroke({ width: 1, color: 0xffffff, alpha: 0.035 });
      const busY = (((idx * 37) % 5) + 1) * (h / 6);
      const busW = farTile * ppu * 0.65;
      g.moveTo(fx, busY)
        .lineTo(fx + busW, busY)
        .lineTo(fx + busW + ppu * 0.6, busY + (idx % 2 === 0 ? ppu * 0.6 : -ppu * 0.6))
        .stroke({ width: 1.5, color: 0x57f7ff, alpha: 0.055 });
      // Traveling signal pulse gliding along the deep PCB bus!
      const pulseT = (time * 0.35 + ((idx * 0.29) % 1) + 1) % 1;
      const pulseX = fx + busW * pulseT;
      g.circle(pulseX, busY, 3.2).fill({ color: 0x57f7ff, alpha: 0.18 });
      g.circle(pulseX, busY, 7.5).fill({ color: 0x57f7ff, alpha: 0.06 });
    }

    const tileWorld = 16;
    const parallaxOffset = offset * 0.42;
    const firstTile = Math.floor(parallaxOffset / tileWorld) - 1;
    const tilesCount = Math.ceil(w / (tileWorld * ppu)) + 3;

    for (let i = 0; i < tilesCount; i++) {
      const idx = firstTile + i;
      const baseX = (idx * tileWorld - parallaxOffset) * ppu;
      const isAlt = ((idx % 2) + 2) % 2 === 0;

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
      g.stroke({
        width: 2.5,
        color: 0xffffff,
        alpha: 0.075,
        cap: 'round',
        join: 'round',
      });

      // Animated current spark riding vertically down the mid-layer PCB coil
      const sparkPhase = (time * 0.7 + idx * 0.37) % 1;
      const sparkY = coilTop + sparkPhase * stepH * 5;
      g.circle(coilX + coilW * 0.5, sparkY, 3.5).fill({
        color: 0x3bf5d0,
        alpha: 0.16,
      });

      const dotX = baseX + tileWorld * ppu * 0.68;
      const dotStartY = isAlt ? h * 0.18 : h * 0.52;
      for (let d = 0; d < 4; d++) {
        const pulse = 0.07 + 0.03 * Math.sin(time * 2 + idx + d);
        g.circle(dotX, dotStartY + d * ppu * 0.42, ppu * 0.1).fill({
          color: 0xffffff,
          alpha: pulse,
        });
      }

      const traceX = baseX + tileWorld * ppu * 0.86;
      const traceH = h * 0.34;
      const traceY = isAlt ? -10 : h - traceH + 10;
      g.roundRect(traceX, traceY, ppu * 0.45, traceH, ppu * 0.22).stroke({
        width: 2,
        color: 0xffffff,
        alpha: 0.065,
      });
    }
  }

  private drawModulatorZones(
    zones: readonly ModulatorZoneDef[],
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    h: number,
    leftX: number,
    rightX: number,
    time: number,
  ): void {
    const g = this.worldGfx;
    for (const z of zones) {
      if (z.xEnd < leftX || z.xStart > rightX) continue;
      const sx0 = toScreenX(z.xStart);
      const sx1 = toScreenX(z.xEnd);
      const zw = sx1 - sx0;

      const color =
        z.kind === 'amplifier'
          ? 0xff5a5f
          : z.kind === 'dampener'
            ? 0x58a6ff
            : z.kind === 'lock-freq' || z.kind === 'lock-amp'
              ? 0xffd166
              : z.kind === 'boost'
                ? 0x3bf5d0
                : z.kind === 'brake'
                  ? 0x6ba8ff
                  : 0xd980ff;

      g.rect(sx0, 0, zw, h).fill({ color, alpha: 0.11 });
      g.moveTo(sx0, 0)
        .lineTo(sx0, h)
        .stroke({ width: 2, color, alpha: 0.44 });
      g.moveTo(sx1, 0)
        .lineTo(sx1, h)
        .stroke({ width: 2, color, alpha: 0.44 });

      // Animated directional speed chevrons inside Boost / Brake zones
      if (z.kind === 'boost' || z.kind === 'brake') {
        const dir = z.kind === 'boost' ? 1 : -1;
        const stepPx = 56;
        const shift = ((time * (dir > 0 ? 75 : -35)) % stepPx + stepPx) % stepPx;
        for (let cx = sx0 + shift; cx < sx1 - 14; cx += stepPx) {
          for (const rowY of [h * 0.22, h * 0.78]) {
            g.moveTo(cx - 8 * dir, rowY - 11)
              .lineTo(cx + 6 * dir, rowY)
              .lineTo(cx - 8 * dir, rowY + 11)
              .stroke({ width: 2.2, color, alpha: 0.34, cap: 'round', join: 'round' });
          }
        }
      }

      if (z.kind === 'interference') {
        const startX = Math.max(z.xStart, leftX);
        const endX = Math.min(z.xEnd, rightX);
        const steps = 60;
        for (let i = 0; i <= steps; i++) {
          const wx = startX + ((endX - startX) * i) / steps;
          const cy = evaluateCarrierWaveAt(z, wx, time);
          const px = toScreenX(wx);
          const py = toScreenY(cy);
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.stroke({ width: 2.2, color: 0xe6a8ff, alpha: 0.48 });
      }
    }
  }

  private drawSwitches(
    switches: readonly ResonanceSwitchDef[],
    obstacles: readonly LiveObstacle[],
    triggeredIds: Set<string>,
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    ppu: number,
    leftX: number,
    rightX: number,
    time: number,
  ): void {
    const g = this.worldGfx;
    for (const sw of switches) {
      if (sw.x < leftX - 18 || sw.x > rightX + 6) continue;
      const sx = toScreenX(sw.x);
      const sy = toScreenY(sw.y);
      const active = triggeredIds.has(sw.id);
      const color = sw.accentColor ?? 0x3bf5d0;

      // Energy tether connecting switch to its linked locked door!
      const door = obstacles.find((o) => o.linkedSwitchId === sw.id);
      if (door) {
        const dx = toScreenX(door.currentX);
        const dy = toScreenY(door.currentY);
        g.moveTo(sx, sy)
          .lineTo(dx, dy)
          .stroke({
            width: active ? 1.5 : 2.2,
            color,
            alpha: active ? 0.16 : 0.45 + 0.2 * Math.sin(time * 6),
          });
      }

      const r = ppu * 0.44;
      const pulse = active ? 0.7 : 1 + 0.12 * Math.sin(time * 5.5);
      // Crisp bloom halo on active resonance switches
      if (!active) {
        g.circle(sx, sy, r * 1.9 * pulse).fill({ color, alpha: 0.14 });
        g.circle(sx, sy, r * 1.3 * pulse).fill({ color, alpha: 0.22 });
      }
      const pts = [
        sx,
        sy - r * pulse,
        sx + r * pulse,
        sy,
        sx,
        sy + r * pulse,
        sx - r * pulse,
        sy,
      ];
      g.poly(pts).fill({ color, alpha: active ? 0.25 : 0.85 });
      g.poly(pts).stroke({ width: 2.2, color: 0xffffff, alpha: active ? 0.35 : 0.95 });
    }
  }

  private drawPortals(
    portals: readonly PhasePortalDef[],
    triggeredIds: Set<string>,
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    centerY: number,
    h: number,
    ppu: number,
    leftX: number,
    rightX: number,
    time: number,
  ): void {
    const g = this.worldGfx;
    for (const p of portals) {
      if (p.x < leftX - 2 || p.x > rightX + 2) continue;
      const sx = toScreenX(p.x);
      const passed = triggeredIds.has(p.id);
      const color =
        p.accentColor ??
        (p.kind === 'mirror'
          ? 0xd980ff
          : p.kind === 'shift-baseline'
            ? 0x3bf5d0
            : 0xff6bd6);
      const pulse = 0.85 + 0.15 * Math.sin(time * 6 + p.x);
      const alphaScale = passed ? 0.35 : 1;

      // Glowing vertical warp ribbon
      g.rect(sx - ppu * 0.32, 0, ppu * 0.64, h).fill({
        color,
        alpha: 0.11 * pulse * alphaScale,
      });
      g.moveTo(sx, 0)
        .lineTo(sx, h)
        .stroke({ width: 3, color, alpha: 0.72 * alphaScale });
      g.moveTo(sx, 0)
        .lineTo(sx, h)
        .stroke({ width: 1.2, color: 0xffffff, alpha: 0.85 * alphaScale });

      const cy =
        p.kind === 'shift-baseline' && p.targetBaselineY !== undefined
          ? toScreenY(p.targetBaselineY)
          : centerY;
      const ringR = ppu * 0.62 * pulse;
      g.circle(sx, cy, ringR * 1.45).fill({ color, alpha: 0.14 * alphaScale });
      g.circle(sx, cy, ringR).stroke({
        width: 2.5,
        color,
        alpha: 0.92 * alphaScale,
      });

      if (p.kind === 'mirror') {
        // Vertical flip arrows
        g.moveTo(sx, cy - ringR * 0.5)
          .lineTo(sx, cy + ringR * 0.5)
          .moveTo(sx - 6, cy - ringR * 0.25)
          .lineTo(sx, cy - ringR * 0.5)
          .lineTo(sx + 6, cy - ringR * 0.25)
          .moveTo(sx - 6, cy + ringR * 0.25)
          .lineTo(sx, cy + ringR * 0.5)
          .lineTo(sx + 6, cy + ringR * 0.25)
          .stroke({ width: 2.2, color: 0xffffff, alpha: 0.95 * alphaScale });
      } else if (p.kind === 'shift-baseline') {
        g.circle(sx, cy, ringR * 0.35).fill({
          color: 0xffffff,
          alpha: 0.9 * alphaScale,
        });
      } else if (p.targetShape) {
        this.drawWaveformGlyph(
          g,
          p.targetShape,
          sx,
          cy,
          ringR * 1.2,
          0xffffff,
          0.95 * alphaScale,
        );
      }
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

      const dash = 12;
      for (let y = 16; y < h - 16; y += dash * 2) {
        g.moveTo(sx, y)
          .lineTo(sx, Math.min(h - 16, y + dash))
          .stroke({ width: reached ? 2.5 : 1.5, color, alpha });
      }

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

  private drawWaveformGlyph(
    g: Graphics,
    shape: WaveShape,
    cx: number,
    cy: number,
    size: number,
    color: number,
    alpha: number,
  ): void {
    const hw = size * 0.55;
    const hh = size * 0.36;
    if (shape === 'sine') {
      const segs = 12;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = cx - hw + t * hw * 2;
        const y = cy - Math.sin(t * Math.PI * 2) * hh;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    } else if (shape === 'triangle') {
      g.moveTo(cx - hw, cy)
        .lineTo(cx - hw * 0.45, cy - hh)
        .lineTo(cx + hw * 0.45, cy + hh)
        .lineTo(cx + hw, cy);
    } else if (shape === 'saw') {
      g.moveTo(cx - hw, cy + hh)
        .lineTo(cx, cy - hh)
        .lineTo(cx, cy + hh)
        .lineTo(cx + hw, cy - hh);
    } else if (shape === 'pulse') {
      g.moveTo(cx - hw, cy + hh)
        .lineTo(cx - hw, cy - hh)
        .lineTo(cx - hw * 0.35, cy - hh)
        .lineTo(cx - hw * 0.35, cy + hh)
        .lineTo(cx + hw * 0.45, cy + hh)
        .lineTo(cx + hw * 0.45, cy - hh)
        .lineTo(cx + hw, cy - hh);
    } else {
      g.moveTo(cx - hw, cy + hh)
        .lineTo(cx - hw, cy - hh)
        .lineTo(cx, cy - hh)
        .lineTo(cx, cy + hh)
        .lineTo(cx + hw, cy + hh)
        .lineTo(cx + hw, cy - hh);
    }
    g.stroke({ width: 2.2, color, alpha, cap: 'round', join: 'round' });
  }

  private computeOrientedBoxPoints(
    cx: number,
    cy: number,
    rw: number,
    rh: number,
    angleDeg: number,
  ): number[] {
    const rad = (-angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hw = rw * 0.5;
    const hh = rh * 0.5;
    const corners: [number, number][] = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ];
    const pts: number[] = [];
    for (const [lx, ly] of corners) {
      pts.push(cx + lx * cos - ly * sin, cy + lx * sin + ly * cos);
    }
    return pts;
  }

  private drawObstacles(
    obstacles: LiveObstacle[],
    playerShape: WaveShape,
    triggeredSwitchIds: Set<string>,
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    ppu: number,
    leftX: number,
    rightX: number,
    time: number,
  ): void {
    const g = this.worldGfx;

    for (const obs of obstacles) {
      if (obs.shattered) continue;

      const activeRadius = obs.currentRadius ?? obs.radius ?? 0.5;
      const boundR =
        obs.kind === 'rect'
          ? Math.hypot(obs.width ?? 1, obs.height ?? 1) * 0.5
          : Math.max(activeRadius, obs.expandMaxRadius ?? activeRadius);
      if (obs.currentX + boundR < leftX || obs.currentX - boundR > rightX) {
        continue;
      }

      const accent = obs.requiredShape
        ? GATE_COLOR[obs.requiredShape]
        : (obs.accentColor ?? 0xff3b9a);

      // Beat-synced Pulsing Laser Emitter (off / telegraph / active!)
      if (obs.pulseBeats && obs.kind === 'rect') {
        const rw = (obs.width ?? 0.75) * ppu;
        const rh = (obs.height ?? 8.0) * ppu;
        const cx = toScreenX(obs.currentX);
        const cy = toScreenY(obs.currentY);
        const rx = cx - rw * 0.5;
        const ry = cy - rh * 0.5;
        const pState = obs.pulseState ?? 'active';
        const pInt = obs.pulseIntensity ?? 1;

        // Emitter caps at both ends
        const capR = Math.max(8, Math.min(rw, rh) * 0.55);
        const isVert = rh >= rw;
        if (isVert) {
          g.circle(cx, ry, capR).fill({ color: 0x0b0f1c });
          g.circle(cx, ry, capR).stroke({ width: 2.2, color: accent, alpha: 0.9 });
          g.circle(cx, ry + rh, capR).fill({ color: 0x0b0f1c });
          g.circle(cx, ry + rh, capR).stroke({ width: 2.2, color: accent, alpha: 0.9 });
        } else {
          g.circle(rx, cy, capR).fill({ color: 0x0b0f1c });
          g.circle(rx, cy, capR).stroke({ width: 2.2, color: accent, alpha: 0.9 });
          g.circle(rx + rw, cy, capR).fill({ color: 0x0b0f1c });
          g.circle(rx + rw, cy, capR).stroke({ width: 2.2, color: accent, alpha: 0.9 });
        }

        if (pState === 'active') {
          g.roundRect(rx - 8, ry - 8, rw + 16, rh + 16, 12).fill({
            color: accent,
            alpha: 0.24,
          });
          g.roundRect(rx, ry, rw, rh, 6).fill({ color: accent, alpha: 0.92 });
          g.roundRect(
            rx + rw * 0.24,
            ry + rh * 0.04,
            rw * 0.52,
            rh * 0.92,
            4,
          ).fill({ color: 0xffffff, alpha: 0.9 });
        } else if (pState === 'telegraph') {
          g.roundRect(rx, ry, rw, rh, 6).fill({
            color: accent,
            alpha: 0.08 + pInt * 0.22,
          });
          g.roundRect(rx, ry, rw, rh, 6).stroke({
            width: 1.5 + pInt * 2,
            color: accent,
            alpha: 0.4 + pInt * 0.55,
          });
        } else {
          // Safe off-beat guide line
          g.roundRect(rx, ry, rw, rh, 6).stroke({
            width: 1.2,
            color: accent,
            alpha: 0.22,
          });
        }
        continue;
      }

      // Linked Resonance Door (dissolves to faint frame when unlocked!)
      if (obs.linkedSwitchId && obs.kind === 'rect') {
        const unlocked = triggeredSwitchIds.has(obs.linkedSwitchId);
        const rw = (obs.width ?? 1.1) * ppu;
        const rh = (obs.height ?? 9.4) * ppu;
        const cx = toScreenX(obs.currentX);
        const cy = toScreenY(obs.currentY);
        const rx = cx - rw * 0.5;
        const ry = cy - rh * 0.5;
        g.roundRect(rx, ry, rw, rh, 10).fill({
          color: unlocked ? accent : 0x0a1419,
          alpha: unlocked ? 0.1 : 0.88,
        });
        g.roundRect(rx, ry, rw, rh, 10).stroke({
          width: unlocked ? 1.5 : 3,
          color: accent,
          alpha: unlocked ? 0.3 : 0.95,
        });
        if (!unlocked) {
          g.circle(cx, cy, Math.min(rw * 0.34, 14)).stroke({
            width: 2.2,
            color: accent,
            alpha: 0.95,
          });
        }
        continue;
      }

      // Shatterable Amber Barrier (cracked geometric wall — breaks on Saw / Square!)
      if (obs.shatterable && obs.kind === 'rect') {
        const rw = (obs.width ?? 1.15) * ppu;
        const rh = (obs.height ?? 9.2) * ppu;
        const cx = toScreenX(obs.currentX);
        const cy = toScreenY(obs.currentY);
        const rx = cx - rw * 0.5;
        const ry = cy - rh * 0.5;
        const sharpReady =
          playerShape === 'saw' ||
          playerShape === 'square' ||
          playerShape === 'pulse';

        g.roundRect(rx, ry, rw, rh, 8).fill({
          color: sharpReady ? 0x3b2208 : 0x1a120a,
          alpha: 0.82,
        });
        g.roundRect(rx, ry, rw, rh, 8).stroke({
          width: sharpReady ? 3 : 2.2,
          color: 0xff9f1c,
          alpha: sharpReady ? 1 : 0.85,
        });

        // Zigzag fracture lines down the barrier
        const step = Math.max(36, ppu * 0.85);
        g.moveTo(cx, ry + 12);
        let dir = 1;
        for (let y = ry + 12 + step; y < ry + rh - 12; y += step) {
          g.lineTo(cx + dir * rw * 0.28, y - step * 0.45).lineTo(cx, y);
          dir *= -1;
        }
        g.stroke({ width: 2, color: 0xffd166, alpha: sharpReady ? 0.95 : 0.65 });
        continue;
      }

      // Waveform Phase Gate
      if (obs.requiredShape && obs.kind === 'rect') {
        const rw = (obs.width ?? 0.9) * ppu;
        const rh = (obs.height ?? 8) * ppu;
        const cx = toScreenX(obs.currentX);
        const cy = toScreenY(obs.currentY);
        const rx = cx - rw * 0.5;
        const ry = cy - rh * 0.5;
        const matched = playerShape === obs.requiredShape;
        const passed = Boolean(obs.passedGate);
        const alphaBase = passed ? 0.15 : matched ? 0.24 : 0.72;

        g.roundRect(rx, ry, rw, rh, Math.min(rw * 0.4, 14)).fill({
          color: matched ? accent : 0x0b0e18,
          alpha: alphaBase,
        });
        g.roundRect(rx, ry, rw, rh, Math.min(rw * 0.4, 14)).stroke({
          width: matched ? 2.5 : 3,
          color: accent,
          alpha: passed ? 0.35 : matched ? 0.9 : 0.95,
        });

        const glyphStep = Math.max(46, ppu * 1.15);
        const glyphCount = Math.max(1, Math.floor((rh - 24) / glyphStep));
        const startY = cy - ((glyphCount - 1) * glyphStep) * 0.5;
        for (let i = 0; i < glyphCount; i++) {
          this.drawWaveformGlyph(
            g,
            obs.requiredShape,
            cx,
            startY + i * glyphStep,
            Math.min(rw * 0.72, 26),
            matched ? 0xffffff : accent,
            passed ? 0.35 : 0.95,
          );
        }
        continue;
      }

      if (obs.kind === 'rect') {
        const rw = (obs.width ?? 1) * ppu;
        const rh = (obs.height ?? 1) * ppu;
        const cx = toScreenX(obs.currentX);
        const cy = toScreenY(obs.currentY);

        if (obs.angleDeg) {
          const haloPts = this.computeOrientedBoxPoints(
            cx,
            cy,
            rw + 10,
            rh + 10,
            obs.angleDeg,
          );
          const corePts = this.computeOrientedBoxPoints(
            cx,
            cy,
            rw,
            rh,
            obs.angleDeg,
          );
          g.poly(haloPts).fill({ color: 0x05070d, alpha: 0.28 });
          g.poly(corePts).fill({ color: 0x0a0d14, alpha: 0.96 });
          g.poly(corePts).stroke({ width: 2, color: accent, alpha: 0.8 });
          g.circle(cx, cy, Math.min(rw, rh) * 0.22).fill({ color: accent });
          g.circle(cx, cy, Math.min(rw, rh) * 0.1).fill({ color: 0xffffff });
          continue;
        }

        const rx = cx - rw * 0.5;
        const ry = cy - rh * 0.5;
        const radius = Math.min(rw, rh) * 0.42;

        const pad = Math.min(8, ppu * 0.15);
        g.roundRect(rx - pad, ry - pad, rw + pad * 2, rh + pad * 2, radius + pad)
          .fill({
            color: obs.teleportHint ? accent : 0x05070d,
            alpha: obs.teleportHint ? 0.2 : 0.32,
          });

        g.roundRect(rx, ry, rw, rh, radius).fill({ color: 0x0a0d14, alpha: 0.96 });

        if (obs.teleportHint) {
          const glowPulse = 0.65 + 0.35 * Math.sin(time * 5.2);
          g.roundRect(rx, ry, rw, rh, radius).stroke({
            width: 2.5,
            color: accent,
            alpha: 0.85 * glowPulse,
          });
          const midY = ry + rh * 0.5;
          for (let px = rx + 18; px < rx + rw - 18; px += 22) {
            g.moveTo(px, midY)
              .lineTo(px + 10, midY)
              .stroke({ width: 2.5, color: accent, alpha: 0.8, cap: 'round' });
          }
        } else {
          g.roundRect(rx, ry, rw, rh, radius).stroke({
            width: 1.5,
            color: 0xffffff,
            alpha: 0.14,
          });

          if (rh > rw * 1.4) {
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
            const midY = ry + rh * 0.5;
            const step = ppu * 1.4;
            for (let px = rx + ppu * 0.9; px < rx + rw - ppu * 0.8; px += step) {
              g.circle(px, midY, ppu * 0.11).fill({ color: accent, alpha: 0.7 });
              g.circle(px, midY, ppu * 0.05).fill({
                color: 0xffffff,
                alpha: 0.85,
              });
            }
          }
        }
      } else {
        const cx = toScreenX(obs.currentX);
        const cy = toScreenY(obs.currentY);
        const r = activeRadius * ppu;

        if (obs.orbitRadius) {
          const ox = toScreenX(obs.x);
          const oy = toScreenY(obs.y);
          g.circle(ox, oy, obs.orbitRadius * ppu).stroke({
            width: 1.2,
            color: 0xffffff,
            alpha: 0.14,
          });
        }

        // Expanding Harmonic Ring: show outer max-radius telegraph ring + glowing pulse wave
        if (obs.expandMaxRadius !== undefined) {
          const maxR = obs.expandMaxRadius * ppu;
          g.circle(cx, cy, maxR).stroke({
            width: 1.4,
            color: accent,
            alpha: 0.24,
          });
          g.circle(cx, cy, r + ppu * 0.3).fill({ color: accent, alpha: 0.14 });
        }

        g.circle(cx, cy, r + ppu * 0.18).fill({ color: 0x05070d, alpha: 0.3 });
        g.circle(cx, cy, r).fill({ color: 0x0a0d14, alpha: 0.96 });
        g.circle(cx, cy, r).stroke({ width: 2.4, color: accent, alpha: 0.88 });
        g.circle(cx, cy, r * 0.45).stroke({
          width: 2,
          color: 0xffffff,
          alpha: 0.45,
        });
        g.circle(cx, cy, r * 0.16).fill({ color: accent, alpha: 0.95 });
      }
    }
  }

  private drawPowerUps(
    powerups: readonly PowerUpDef[],
    collectedIds: Set<string>,
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    ppu: number,
    leftX: number,
    rightX: number,
    time: number,
  ): void {
    const g = this.worldGfx;
    for (const pu of powerups) {
      if (collectedIds.has(pu.id)) continue;
      if (pu.x < leftX || pu.x > rightX) continue;
      const sx = toScreenX(pu.x);
      const bob = Math.sin(time * 3.8 + pu.x) * 0.1;
      const sy = toScreenY(pu.y + bob);
      const r = ppu * 0.38;

      const color =
        pu.kind === 'shield'
          ? 0x57f7ff
          : pu.kind === 'magnet'
            ? 0xffd166
            : 0xd980ff;

      g.circle(sx, sy, r * 1.9).fill({ color, alpha: 0.16 });
      g.circle(sx, sy, r * 1.15).stroke({ width: 2.2, color, alpha: 0.92 });

      if (pu.kind === 'shield') {
        const pts: number[] = [];
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + time * 0.6;
          pts.push(sx + Math.cos(a) * r * 0.65, sy + Math.sin(a) * r * 0.65);
        }
        g.poly(pts).fill({ color, alpha: 0.85 });
      } else if (pu.kind === 'magnet') {
        const pts = [
          sx,
          sy - r * 0.72,
          sx + r * 0.62,
          sy,
          sx,
          sy + r * 0.72,
          sx - r * 0.62,
          sy,
        ];
        g.poly(pts).fill({ color, alpha: 0.9 });
      } else {
        g.circle(sx, sy, r * 0.65).stroke({
          width: 2,
          color: 0xffffff,
          alpha: 0.9,
        });
        g.circle(sx, sy, r * 0.3).fill({ color, alpha: 0.9 });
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

    for (const col of state.collectibles) {
      if (col.collected) continue;
      if (col.x < leftX || col.x > rightX) continue;

      const sx = toScreenX(col.x);
      const bob = Math.sin(state.time * 4.2 + col.x * 0.7) * 0.08;
      const sy = toScreenY(col.y + bob);
      const pulse = 1 + 0.14 * Math.sin(state.time * 5 + col.x);
      const r = ppu * 0.24 * pulse;

      g.circle(sx, sy, r * 2.4).fill({ color: 0xffb84d, alpha: 0.15 });
      g.circle(sx, sy, r * 1.45).fill({ color: 0xffd166, alpha: 0.28 });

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

    const waveColor = state.flatlineActive
      ? 0x3bf5d0
      : SHAPE_TINT[state.wave.shape];
    const samples = Math.min(480, Math.max(220, Math.floor(w / 3)));
    const stepPx = w / (samples - 1);
    const jumpThresholdPx = Math.max(18, state.wave.amplitude * ppu * 0.85);

    const pts: Array<{ x: number; y: number; jumped: boolean }> = [];
    let prevY = 0;

    for (let i = 0; i < samples; i++) {
      const sx = i * stepPx;
      const dx = (sx - particleScreenX) / ppu;
      const wy = evaluateEffectiveWaveAt(
        state.wave,
        dx,
        state.zones,
        state.time,
      );
      const sy = toScreenY(wy);
      const jumped =
        i > 0 &&
        (state.wave.flatlineBlend ?? 0) < 0.85 &&
        (state.wave.shape === 'square' ||
          state.wave.shape === 'pulse' ||
          state.wave.shape === 'saw') &&
        Math.abs(sy - prevY) > jumpThresholdPx;
      pts.push({ x: sx, y: sy, jumped });
      prevY = sy;
    }

    // Pass 1: Wide soft bloom halo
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
      width: state.flatlineActive ? 16 : 13,
      color: waveColor,
      alpha: state.flatlineActive ? 0.14 : 0.08,
      cap: 'round',
      join: 'round',
    });

    // Pass 2: Crisp inner glow
    drawing = false;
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
      width: 6.5,
      color: waveColor,
      alpha: 0.22,
      cap: 'round',
      join: 'round',
    });

    drawing = false;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.jumped && i > 0) {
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

    if (state.focusActive && !state.reducedMotion) {
      g.rect(0, 0, w, h).stroke({
        width: 10,
        color: 0x57f7ff,
        alpha: 0.26,
      });
    } else if (state.overclockActive && !state.reducedMotion) {
      g.rect(0, 0, w, h).stroke({
        width: 10,
        color: 0xff9f1c,
        alpha: 0.24,
      });
    }

    // Personal-Best Ghost Electron racing alongside you!
    if (state.ghostPose) {
      const gx = toScreenX(state.ghostPose.x);
      const gy = toScreenY(state.ghostPose.y);
      const gr = ppu * 0.26;
      g.circle(gx, gy, gr * 1.5).stroke({
        width: 1.6,
        color: 0x8df8ff,
        alpha: 0.42,
      });
      g.circle(gx, gy, gr).fill({ color: 0x8df8ff, alpha: 0.28 });
    }

    for (let fi = 0; fi < state.teleportFlashCount; fi++) {
      const f = state.teleportFlashes[fi];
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

    const trail = state.trail;
    for (let i = 1; i < state.trailCount; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      if (b.broken) continue;
      const alpha = clamp(1 - b.age / 0.52, 0, 1);
      g.moveTo(toScreenX(a.x), toScreenY(a.y))
        .lineTo(toScreenX(b.x), toScreenY(b.y))
        .stroke({
          width: 4.5 * alpha,
          color: state.flatlineActive ? 0x3bf5d0 : SHAPE_TINT[state.wave.shape],
          alpha: alpha * 0.55,
          cap: 'round',
        });
    }

    // Smooth contracting respawn ring while regenerating
    if (
      state.screen !== 'menu' &&
      state.screen !== 'editor' &&
      !state.particleAlive &&
      state.respawnProgress > 0 &&
      !state.reducedMotion
    ) {
      const rx = toScreenX(state.particleX);
      const ry = toScreenY(state.particleY);
      const ringR = ppu * (2.2 * (1 - state.respawnProgress) + 0.3);
      g.circle(rx, ry, ringR).stroke({
        width: 2.5,
        color: 0x57f7ff,
        alpha: 0.25 + 0.55 * state.respawnProgress,
      });
    }

    if (state.screen !== 'menu' && state.screen !== 'editor' && state.particleAlive) {
      const px = toScreenX(state.particleX);
      const py = toScreenY(state.particleY);
      const r = ppu * 0.31;
      const tint = state.flatlineActive
        ? 0x3bf5d0
        : SHAPE_TINT[state.wave.shape];
      const isGhost = state.activePowerUps.ghostRemaining > 0;
      const bodyAlpha = isGhost
        ? 0.45 + 0.2 * Math.sin(state.time * 14)
        : state.invulnerable
          ? 0.5 + 0.4 * Math.sin(state.time * 24)
          : 1;

      // Launch sync converging ring during start countdown
      if (state.launchCountdown > 0 && !state.reducedMotion) {
        const lt = clamp(state.launchCountdown / 0.65, 0, 1);
        g.circle(px, py, r * (1.5 + lt * 4.5)).stroke({
          width: 2.5,
          color: 0x3bf5d0,
          alpha: 0.75 * lt,
        });
      }

      // Multi-layer bloom halo around electron
      g.circle(px, py, r * 3.2).fill({
        color: isGhost ? 0xd980ff : tint,
        alpha: 0.08,
      });
      g.circle(px, py, r * 2.2).fill({
        color: isGhost ? 0xd980ff : tint,
        alpha: 0.16,
      });
      g.circle(px, py, r * 1.45).fill({
        color: isGhost ? 0xd980ff : tint,
        alpha: 0.3,
      });

      if (state.activePowerUps.shield) {
        g.circle(px, py, r * 1.95).stroke({
          width: 2.6,
          color: 0x57f7ff,
          alpha: 0.85 + 0.15 * Math.sin(state.time * 8),
        });
      }

      if (state.activePowerUps.magnetRemaining > 0) {
        g.circle(px, py, r * (2.3 + 0.35 * Math.sin(state.time * 6))).stroke({
          width: 1.5,
          color: 0xffd166,
          alpha: 0.55,
        });
      }

      if (state.slowMoFactor < 0.95 && !state.focusActive && state.launchCountdown <= 0) {
        g.circle(px, py, r * 2.1).stroke({
          width: 2,
          color: 0x3bf5d0,
          alpha: 0.75,
        });
      }

      if (state.flatlineActive) {
        // Horizontal compressed laser needle
        g.roundRect(px - r * 1.5, py - r * 0.42, r * 3.0, r * 0.84, r * 0.42).fill({
          color: 0xffffff,
          alpha: bodyAlpha,
        });
        g.roundRect(px - r * 1.0, py - r * 0.2, r * 2.0, r * 0.4, r * 0.2).fill({
          color: 0x3bf5d0,
          alpha: bodyAlpha,
        });
      } else if (state.wave.shape === 'sine') {
        g.circle(px, py, r).fill({ color: 0xffffff, alpha: bodyAlpha });
        g.circle(px, py, r * 0.45).fill({ color: 0x3bf5d0, alpha: bodyAlpha });
      } else if (state.wave.shape === 'square') {
        const s = r * 1.75;
        g.roundRect(px - s * 0.5, py - s * 0.5, s, s, 4).fill({
          color: 0xffffff,
          alpha: bodyAlpha,
        });
        g.roundRect(px - s * 0.28, py - s * 0.28, s * 0.56, s * 0.56, 2).fill({
          color: 0x45f3ff,
          alpha: bodyAlpha,
        });
      } else if (state.wave.shape === 'pulse') {
        // Crisp tall PWM diamond-pill core
        const pts = [
          px,
          py - r * 1.25,
          px + r * 0.95,
          py,
          px,
          py + r * 1.25,
          px - r * 0.95,
          py,
        ];
        g.poly(pts).fill({ color: 0xffffff, alpha: bodyAlpha });
        g.circle(px, py, r * 0.42).fill({ color: 0xff5ec4, alpha: bodyAlpha });
      } else {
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
        g.poly(pts).fill({ color: 0xffffff, alpha: bodyAlpha });
        g.circle(px, py, r * 0.34).fill({
          color: state.wave.shape === 'saw' ? 0xffb020 : 0x57f7ff,
          alpha: bodyAlpha,
        });
      }
    }

    for (let bi = 0; bi < state.burstCount; bi++) {
      const b = state.bursts[bi];
      const alpha = clamp(b.life / b.maxLife, 0, 1);
      g.circle(
        toScreenX(b.x),
        toScreenY(b.y),
        b.size * ppu * (0.4 + 0.6 * alpha),
      ).fill({ color: b.color, alpha });
    }

    if (state.completeFade > 0 && !state.reducedMotion) {
      g.rect(0, 0, w, h).fill({
        color: 0xffffff,
        alpha: state.completeFade * 0.22,
      });
    }
  }
}
