import { LitElement, css, html, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { HudSnapshot, KeyBindings, WaveShape } from '../types.ts';
import { ALL_WAVE_SHAPES } from '../types.ts';
import { formatKeyCode } from '../engine/storage.ts';
import type { TouchPoint } from '../engine/touchGestures.ts';

const SHAPE_NAMES: Record<WaveShape, string> = {
  sine: 'SINE',
  triangle: 'TRI',
  saw: 'SAW',
  square: 'SQR',
  pulse: 'PWM',
};

const BASELINE_LIMIT = 2.6;

function shapeKeyLabel(shape: WaveShape, kb: KeyBindings): string {
  switch (shape) {
    case 'sine':
      return formatKeyCode(kb.shapeSine);
    case 'triangle':
      return formatKeyCode(kb.shapeTriangle);
    case 'saw':
      return formatKeyCode(kb.shapeSaw);
    case 'square':
      return formatKeyCode(kb.shapeSquare);
    case 'pulse':
      return formatKeyCode(kb.shapePulse);
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

@customElement('wavescape-hud')
export class WavescapeHud extends LitElement {
  @property({ attribute: false })
  snapshot: HudSnapshot | null = null;

  @property({ attribute: false })
  pinchVisual: readonly [TouchPoint, TouchPoint] | null = null;

  private focusPointers = new Set<number>();
  private flatlinePointers = new Set<number>();
  private overclockPointers = new Set<number>();
  private axisPointerId: number | null = null;
  private modPointerId: number | null = null;

  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      pointer-events: none;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: max(12px, env(safe-area-inset-top))
        max(14px, env(safe-area-inset-right))
        max(12px, env(safe-area-inset-bottom))
        max(14px, env(safe-area-inset-left));
      z-index: 10;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }

    .pinch-overlay {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      pointer-events: none;
      z-index: 8;
    }

    .top-bar {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      position: relative;
      z-index: 12;
    }

    .left-stack {
      display: flex;
      flex-direction: column;
      gap: 7px;
      align-items: flex-start;
    }

    .pill {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 7px 13px;
      border-radius: 999px;
      background: rgba(10, 13, 24, 0.66);
      border: 1px solid rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(10px);
      font-size: 12px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #f2f6ff;
      white-space: nowrap;
    }

    .level-tag {
      font-weight: 700;
      color: #57f7ff;
    }

    .compact-meters {
      display: none;
      gap: 6px;
      flex-wrap: wrap;
    }

    .micro-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(10, 13, 24, 0.64);
      border: 1px solid rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(8px);
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.1em;
      font-variant-numeric: tabular-nums;
      color: rgba(242, 246, 255, 0.9);
      transition: border-color 120ms ease, box-shadow 120ms ease;
    }

    .micro-pill.locked {
      opacity: 0.4;
    }

    .micro-pill.jammed {
      border-color: rgba(255, 209, 102, 0.85);
      color: #ffe7a8;
    }

    .micro-pill.pinch-freq {
      border-color: #57f7ff;
      box-shadow: 0 0 12px rgba(87, 247, 255, 0.35);
      color: #c7fbff;
    }

    .micro-pill.pinch-amp {
      border-color: #ff4fa3;
      box-shadow: 0 0 12px rgba(255, 79, 163, 0.35);
      color: #ffd0e8;
    }

    .micro-label {
      opacity: 0.72;
    }

    .powerup-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .pu-chip {
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.1em;
      backdrop-filter: blur(8px);
    }

    .pu-shield {
      background: rgba(87, 247, 255, 0.22);
      border: 1px solid rgba(87, 247, 255, 0.7);
      color: #b8fbff;
    }

    .pu-magnet {
      background: rgba(255, 209, 102, 0.22);
      border: 1px solid rgba(255, 209, 102, 0.7);
      color: #ffe7a8;
    }

    .pu-ghost {
      background: rgba(217, 128, 255, 0.24);
      border: 1px solid rgba(217, 128, 255, 0.75);
      color: #f0ccff;
    }

    .pu-overclock {
      background: rgba(255, 159, 28, 0.25);
      border: 1px solid rgba(255, 159, 28, 0.8);
      color: #ffe2a8;
    }

    .progress-wrap {
      flex: 1;
      max-width: 360px;
      min-width: 110px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding-top: 6px;
    }

    .progress-track {
      height: 5px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.18);
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #57f7ff, #3bf5d0);
      transition: width 80ms linear;
    }

    .progress-meta {
      display: flex;
      justify-content: space-between;
      font-size: 10.5px;
      letter-spacing: 0.1em;
      color: rgba(242, 246, 255, 0.82);
    }

    .zone-chip {
      align-self: center;
      margin-top: 2px;
      padding: 3px 11px;
      border-radius: 999px;
      background: rgba(217, 128, 255, 0.2);
      border: 1px solid rgba(217, 128, 255, 0.65);
      color: #f2d4ff;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.14em;
      white-space: nowrap;
    }

    .right-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .pickup-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .pickup-badge.pop {
      transform: scale(1.2);
    }

    .amber-dot {
      width: 10px;
      height: 10px;
      background: #ff9f1c;
      clip-path: polygon(50% 0%, 100% 100%, 0% 100%);
      box-shadow: 0 0 10px #ffb84d;
    }

    .icon-btn {
      pointer-events: auto;
      touch-action: none;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(10, 13, 24, 0.64);
      backdrop-filter: blur(10px);
      color: #f2f6ff;
      font-size: 14px;
      transition:
        background 140ms ease,
        border-color 140ms ease,
        transform 120ms ease;
    }

    .icon-btn:hover {
      background: rgba(255, 255, 255, 0.16);
      border-color: rgba(87, 247, 255, 0.6);
      transform: translateY(-1px);
    }

    /* Left-edge interactive vertical AXIS (baseline shift) rail */
    .axis-rail-wrap {
      pointer-events: none;
      position: fixed;
      left: max(12px, env(safe-area-inset-left));
      top: 50%;
      transform: translateY(-50%);
      z-index: 12;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }

    .axis-rail-label {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: rgba(242, 246, 255, 0.72);
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
    }

    .axis-rail {
      pointer-events: auto;
      touch-action: none;
      position: relative;
      width: 30px;
      height: clamp(120px, 34vh, 210px);
      border-radius: 999px;
      background: rgba(10, 13, 24, 0.56);
      border: 1px solid rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(8px);
      cursor: ns-resize;
    }

    .axis-rail-track {
      position: absolute;
      left: 50%;
      top: 14px;
      bottom: 14px;
      width: 3px;
      transform: translateX(-50%);
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.18);
    }

    .axis-rail-center {
      position: absolute;
      left: 6px;
      right: 6px;
      top: 50%;
      height: 1px;
      background: rgba(87, 247, 255, 0.5);
    }

    .axis-rail-thumb {
      position: absolute;
      left: 50%;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      background: linear-gradient(135deg, #57f7ff, #ff4fa3);
      border: 2px solid #ffffff;
      box-shadow: 0 0 12px rgba(87, 247, 255, 0.55);
      pointer-events: none;
    }

    .axis-reset-btn {
      pointer-events: auto;
      touch-action: none;
      cursor: pointer;
      width: 26px;
      height: 22px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(10, 13, 24, 0.65);
      color: #f2f6ff;
      font-family: inherit;
      font-size: 10px;
      font-weight: 700;
    }

    .center-banners {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      margin-top: auto;
      margin-bottom: 10px;
      position: relative;
      z-index: 11;
    }

    .checkpoint-banner {
      padding: 6px 16px;
      border-radius: 999px;
      background: rgba(16, 48, 52, 0.8);
      border: 1px solid rgba(59, 245, 208, 0.65);
      color: #9bfce7;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      backdrop-filter: blur(8px);
      animation: fadeSlide 260ms ease-out;
    }

    .tutorial-toast {
      max-width: min(560px, 88vw);
      padding: 10px 16px;
      border-radius: 14px;
      background: rgba(9, 12, 22, 0.82);
      border: 1px solid rgba(87, 247, 255, 0.45);
      box-shadow: 0 12px 34px rgba(0, 0, 0, 0.35);
      backdrop-filter: blur(12px);
      text-align: center;
      animation: fadeSlide 260ms ease-out;
    }

    .tutorial-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: #57f7ff;
      margin-bottom: 3px;
    }

    .tutorial-hint {
      font-size: 12.5px;
      color: #f4f7fb;
      line-height: 1.38;
    }

    .bottom-bar {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      position: relative;
      z-index: 12;
    }

    .meters {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      flex-wrap: wrap;
    }

    .meter-card {
      padding: 7px 11px;
      border-radius: 12px;
      background: rgba(10, 13, 24, 0.64);
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(10px);
      min-width: 108px;
      transition: opacity 200ms ease, border-color 140ms ease;
    }

    .meter-card.locked {
      opacity: 0.42;
    }

    .meter-card.jammed {
      border-color: rgba(255, 209, 102, 0.85);
      box-shadow: 0 0 12px rgba(255, 209, 102, 0.28);
    }

    .meter-head {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 9.5px;
      letter-spacing: 0.11em;
      color: rgba(242, 246, 255, 0.78);
      margin-bottom: 5px;
    }

    .meter-bar {
      height: 5px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      overflow: hidden;
    }

    .meter-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #ff3b9a, #57f7ff);
    }

    /* Interactive ability hold buttons (Focus / Flatline / Overclock) */
    .abilities-row {
      pointer-events: auto;
      display: flex;
      align-items: flex-end;
      gap: 7px;
      flex-wrap: wrap;
    }

    .ability-btn {
      pointer-events: auto;
      touch-action: none;
      cursor: pointer;
      position: relative;
      overflow: hidden;
      min-width: 82px;
      min-height: 40px;
      padding: 7px 11px 9px;
      border-radius: 12px;
      background: rgba(10, 13, 24, 0.68);
      border: 1px solid rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(10px);
      color: #f4f7fb;
      font-family: inherit;
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 4px;
      transition: transform 90ms ease, border-color 120ms ease, box-shadow 120ms ease;
    }

    .ability-btn:active,
    .ability-btn.active {
      transform: scale(0.96);
    }

    .ability-btn.focus.active {
      border-color: #57f7ff;
      box-shadow: 0 0 16px rgba(87, 247, 255, 0.42);
      background: rgba(20, 62, 76, 0.8);
    }

    .ability-btn.flatline.active {
      border-color: #9bfce7;
      box-shadow: 0 0 16px rgba(59, 245, 208, 0.42);
      background: rgba(18, 62, 58, 0.8);
    }

    .ability-btn.overheat {
      border-color: rgba(255, 140, 66, 0.9);
      box-shadow: 0 0 12px rgba(255, 90, 95, 0.35);
    }

    .ability-btn.overclock {
      border-color: rgba(255, 184, 77, 0.45);
    }

    .ability-btn.overclock.active {
      border-color: #ffb84d;
      box-shadow: 0 0 16px rgba(255, 159, 28, 0.45);
      background: rgba(74, 46, 12, 0.82);
    }

    .ability-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      width: 100%;
    }

    .ability-val {
      font-size: 9.5px;
      font-variant-numeric: tabular-nums;
      opacity: 0.8;
    }

    .ability-track {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.16);
      overflow: hidden;
    }

    .ability-fill {
      height: 100%;
      border-radius: 999px;
    }

    .ability-fill.focus {
      background: linear-gradient(90deg, #3bf5d0, #57f7ff);
    }

    .ability-fill.flatline {
      background: linear-gradient(90deg, #3bf5d0, #ffffff);
    }

    .ability-fill.overheat {
      background: linear-gradient(90deg, #ff5a5f, #ff9f1c);
    }

    .ability-fill.overclock {
      background: linear-gradient(90deg, #ff9f1c, #ffe066);
    }

    /* Interactive DUTY / HARM horizontal slider */
    .mod-slider-card {
      pointer-events: auto;
      touch-action: none;
      min-width: 122px;
      padding: 6px 11px 8px;
      border-radius: 12px;
      background: rgba(10, 13, 24, 0.68);
      border: 1px solid rgba(217, 128, 255, 0.35);
      backdrop-filter: blur(10px);
      display: flex;
      flex-direction: column;
      gap: 6px;
      cursor: ew-resize;
    }

    .mod-slider-track {
      position: relative;
      height: 14px;
      display: flex;
      align-items: center;
    }

    .mod-slider-rail {
      width: 100%;
      height: 5px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.18);
      overflow: hidden;
    }

    .mod-slider-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #d980ff, #ff6bd6);
    }

    .mod-slider-thumb {
      position: absolute;
      top: 50%;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      background: #ffffff;
      border: 2px solid #d980ff;
      box-shadow: 0 0 10px rgba(217, 128, 255, 0.65);
      pointer-events: none;
    }

    .perf-pill {
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(10, 13, 24, 0.72);
      border: 1px solid rgba(59, 245, 208, 0.45);
      color: #9bfce7;
      font-size: 10.5px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.08em;
    }

    .right-controls {
      display: flex;
      align-items: flex-end;
      gap: 7px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .shapes-bar {
      pointer-events: auto;
      display: flex;
      gap: 6px;
      padding: 5px;
      border-radius: 14px;
      background: rgba(10, 13, 24, 0.66);
      border: 1px solid rgba(255, 255, 255, 0.15);
      backdrop-filter: blur(10px);
    }

    .shape-btn {
      pointer-events: auto;
      touch-action: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-height: 36px;
      padding: 6px 10px;
      border-radius: 9px;
      border: 1px solid transparent;
      background: rgba(255, 255, 255, 0.05);
      color: rgba(242, 246, 255, 0.88);
      font-family: inherit;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      transition:
        background 120ms ease,
        border-color 120ms ease,
        transform 100ms ease;
    }

    .shape-btn svg {
      width: 20px;
      height: 13px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .shape-btn.active {
      background: rgba(87, 247, 255, 0.24);
      border-color: #57f7ff;
      color: #ffffff;
      box-shadow: 0 0 14px rgba(87, 247, 255, 0.3);
    }

    .shape-btn.invert-btn {
      min-height: 40px;
      padding: 7px 12px;
      border-radius: 12px;
      background: rgba(10, 13, 24, 0.68);
      backdrop-filter: blur(10px);
    }

    .shape-btn.invert-ready {
      background: rgba(217, 128, 255, 0.22);
      border-color: rgba(217, 128, 255, 0.78);
      color: #f3d4ff;
    }

    .shape-btn.locked {
      opacity: 0.28;
      cursor: not-allowed;
    }

    .shape-btn:not(.locked):active {
      transform: scale(0.95);
    }

    .shape-btn:not(.locked):hover {
      background: rgba(255, 255, 255, 0.14);
    }

    .kbd {
      display: inline-block;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.12);
      font-size: 9.5px;
      color: rgba(255, 255, 255, 0.82);
    }

    .touch-mode .kbd {
      display: none;
    }

    @keyframes fadeSlide {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    /* Mobile / coarse pointer / compact layout */
    @media (pointer: coarse), (max-width: 820px), (max-height: 520px) {
      .kbd {
        display: none;
      }

      .desktop-wave-meters {
        display: none;
      }

      .compact-meters {
        display: flex;
      }

      .pill {
        padding: 5px 10px;
        font-size: 11px;
        gap: 6px;
      }

      .icon-btn {
        width: 34px;
        height: 34px;
      }

      .progress-wrap {
        padding-top: 4px;
      }

      .ability-btn {
        min-width: 68px;
        min-height: 42px;
        padding: 6px 9px 7px;
        font-size: 10px;
      }

      .mod-slider-card {
        min-width: 106px;
        min-height: 42px;
        padding: 5px 9px 6px;
        justify-content: space-between;
      }

      .shape-btn {
        min-height: 42px;
        padding: 6px 9px;
        flex-direction: column;
        gap: 2px;
        font-size: 9.5px;
      }

      .shape-btn.invert-btn {
        min-height: 42px;
        flex-direction: row;
        padding: 6px 11px;
        font-size: 11px;
      }

      .shape-btn.hide-when-single-mobile {
        display: none;
      }

      .axis-rail {
        width: 34px;
        height: clamp(110px, 32vh, 180px);
      }

      .axis-reset-btn {
        width: 28px;
        height: 24px;
      }

      .bottom-bar {
        align-items: flex-end;
        flex-wrap: nowrap;
        gap: 8px;
      }

      .tutorial-toast {
        padding: 8px 13px;
      }

      .tutorial-hint {
        font-size: 11.5px;
      }
    }

    @media (max-width: 560px) {
      .bottom-bar {
        flex-direction: column;
        align-items: stretch;
        gap: 7px;
      }

      .meters {
        justify-content: flex-start;
      }

      .right-controls {
        justify-content: flex-end;
      }

      .shapes-bar {
        width: 100%;
        justify-content: space-between;
      }

      .shape-btn {
        flex: 1;
        min-width: 0;
        padding: 6px 4px;
      }

      .progress-wrap {
        max-width: 150px;
      }
    }
  `;

  override updated(): void {
    if (this.snapshot?.screen !== 'playing') {
      this.releaseAllHeldControls();
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.releaseAllHeldControls();
  }

  private isTouchEvent(e: Event): boolean {
    if (typeof PointerEvent !== 'undefined' && e instanceof PointerEvent) {
      return e.pointerType === 'touch';
    }
    return this.snapshot?.activeInputDevice === 'touch';
  }

  private releaseAllHeldControls(): void {
    if (this.focusPointers.size > 0) {
      this.focusPointers.clear();
      this.emitHold('focus-hold', false, false);
    }
    if (this.flatlinePointers.size > 0) {
      this.flatlinePointers.clear();
      this.emitHold('flatline-hold', false, false);
    }
    if (this.overclockPointers.size > 0) {
      this.overclockPointers.clear();
      this.emitHold('overclock-hold', false, false);
    }
    this.axisPointerId = null;
    this.modPointerId = null;
  }

  private emitHold(name: string, held: boolean, isTouch: boolean): void {
    this.dispatchEvent(
      new CustomEvent<{ held: boolean; isTouch: boolean }>(name, {
        detail: { held, isTouch },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitShape(shape: WaveShape, unlocked: boolean, isTouch: boolean): void {
    if (!unlocked) return;
    this.dispatchEvent(
      new CustomEvent<{ shape: WaveShape; isTouch: boolean }>('select-shape', {
        detail: { shape, isTouch },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitPhaseInvert(isTouch: boolean): void {
    this.dispatchEvent(
      new CustomEvent<{ isTouch: boolean }>('phase-invert', {
        detail: { isTouch },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitAction(name: string): void {
    this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));
  }

  private onHoldPointerDown(
    e: PointerEvent,
    set: Set<number>,
    eventName: string,
  ): void {
    e.stopPropagation();
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failures
    }
    const wasEmpty = set.size === 0;
    set.add(e.pointerId);
    if (wasEmpty) {
      this.emitHold(eventName, true, e.pointerType === 'touch');
    }
  }

  private onHoldPointerUp(
    e: PointerEvent,
    set: Set<number>,
    eventName: string,
  ): void {
    e.stopPropagation();
    set.delete(e.pointerId);
    if (set.size === 0) {
      this.emitHold(eventName, false, e.pointerType === 'touch');
    }
  }

  private onHoldKeyDown(
    e: KeyboardEvent,
    eventName: string,
  ): void {
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      this.emitHold(eventName, true, false);
    }
  }

  private onHoldKeyUp(e: KeyboardEvent, eventName: string): void {
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      this.emitHold(eventName, false, false);
    }
  }

  private updateAxisFromEvent(e: PointerEvent, el: HTMLElement): void {
    const rect = el.getBoundingClientRect();
    const pad = 12;
    const usableH = Math.max(1, rect.height - pad * 2);
    const normTop = clamp01((e.clientY - (rect.top + pad)) / usableH);
    const baselineY = (1 - normTop * 2) * BASELINE_LIMIT;
    this.dispatchEvent(
      new CustomEvent<{ value: number; isTouch: boolean }>('baseline-change', {
        detail: { value: baselineY, isTouch: e.pointerType === 'touch' },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onAxisDown(e: PointerEvent): void {
    e.stopPropagation();
    e.preventDefault();
    this.axisPointerId = e.pointerId;
    const el = e.currentTarget as HTMLElement;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failures
    }
    this.updateAxisFromEvent(e, el);
  }

  private onAxisMove(e: PointerEvent): void {
    if (this.axisPointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    this.updateAxisFromEvent(e, e.currentTarget as HTMLElement);
  }

  private onAxisUp(e: PointerEvent): void {
    if (this.axisPointerId === e.pointerId) {
      e.stopPropagation();
      this.axisPointerId = null;
    }
  }

  private resetAxis(e: Event): void {
    e.stopPropagation();
    e.preventDefault();
    this.dispatchEvent(
      new CustomEvent<{ value: number; isTouch: boolean }>('baseline-change', {
        detail: { value: 0, isTouch: this.isTouchEvent(e) },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private updateModFromEvent(e: PointerEvent, el: HTMLElement): void {
    const rect = el.getBoundingClientRect();
    const pad = 8;
    const usableW = Math.max(1, rect.width - pad * 2);
    const norm = clamp01((e.clientX - (rect.left + pad)) / usableW);
    this.dispatchEvent(
      new CustomEvent<{ value: number; isTouch: boolean }>('mod-change', {
        detail: { value: norm, isTouch: e.pointerType === 'touch' },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onModDown(e: PointerEvent): void {
    e.stopPropagation();
    e.preventDefault();
    this.modPointerId = e.pointerId;
    const el = e.currentTarget as HTMLElement;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failures
    }
    this.updateModFromEvent(e, el);
  }

  private onModMove(e: PointerEvent): void {
    if (this.modPointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    this.updateModFromEvent(e, e.currentTarget as HTMLElement);
  }

  private onModUp(e: PointerEvent): void {
    if (this.modPointerId === e.pointerId) {
      e.stopPropagation();
      this.modPointerId = null;
    }
  }

  private renderShapeIcon(shape: WaveShape) {
    switch (shape) {
      case 'sine':
        return svg`<svg viewBox="0 0 24 14"><path d="M1 7 C 5 0, 9 0, 12 7 C 15 14, 19 14, 23 7"/></svg>`;
      case 'triangle':
        return svg`<svg viewBox="0 0 24 14"><path d="M1 7 L 7 2 L 17 12 L 23 7"/></svg>`;
      case 'saw':
        return svg`<svg viewBox="0 0 24 14"><path d="M1 12 L 12 2 L 12 12 L 23 2"/></svg>`;
      case 'square':
        return svg`<svg viewBox="0 0 24 14"><path d="M1 12 L 1 2 L 12 2 L 12 12 L 23 12 L 23 2"/></svg>`;
      case 'pulse':
        return svg`<svg viewBox="0 0 24 14"><path d="M1 12 L 1 2 L 6 2 L 6 12 L 14 12 L 14 2 L 19 2 L 19 12 L 23 12"/></svg>`;
    }
  }

  private renderPinchCaliper(s: HudSnapshot) {
    if (s.screen !== 'playing' || !this.pinchVisual) return null;
    const [p1, p2] = this.pinchVisual;
    const showFreq = s.permissions.frequency && !s.lockedByZone.frequency;
    const showAmp = s.permissions.amplitude && !s.lockedByZone.amplitude;
    const minX = Math.min(p1.x, p2.x);
    const maxX = Math.max(p1.x, p2.x);
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    const midX = (p1.x + p2.x) * 0.5;
    const midY = (p1.y + p2.y) * 0.5;

    return html`
      <svg class="pinch-overlay" aria-hidden="true">
        ${showFreq && maxX - minX > 16
          ? svg`
              <line
                x1=${minX}
                y1=${midY}
                x2=${maxX}
                y2=${midY}
                stroke="#57f7ff"
                stroke-opacity="0.72"
                stroke-width="2"
                stroke-dasharray="5 5"
              />
              <line
                x1=${minX}
                y1=${midY - 8}
                x2=${minX}
                y2=${midY + 8}
                stroke="#57f7ff"
                stroke-opacity="0.85"
                stroke-width="2"
              />
              <line
                x1=${maxX}
                y1=${midY - 8}
                x2=${maxX}
                y2=${midY + 8}
                stroke="#57f7ff"
                stroke-opacity="0.85"
                stroke-width="2"
              />
              <text
                x=${midX}
                y=${midY - 12}
                text-anchor="middle"
                fill="#57f7ff"
                fill-opacity="0.9"
                font-size="10"
                font-weight="700"
                letter-spacing="1.4"
              >
                FREQ
              </text>
            `
          : null}
        ${showAmp && maxY - minY > 16
          ? svg`
              <line
                x1=${midX}
                y1=${minY}
                x2=${midX}
                y2=${maxY}
                stroke="#ff4fa3"
                stroke-opacity="0.72"
                stroke-width="2"
                stroke-dasharray="5 5"
              />
              <line
                x1=${midX - 8}
                y1=${minY}
                x2=${midX + 8}
                y2=${minY}
                stroke="#ff4fa3"
                stroke-opacity="0.85"
                stroke-width="2"
              />
              <line
                x1=${midX - 8}
                y1=${maxY}
                x2=${midX + 8}
                y2=${maxY}
                stroke="#ff4fa3"
                stroke-opacity="0.85"
                stroke-width="2"
              />
              <text
                x=${midX + 12}
                y=${midY + 3}
                text-anchor="start"
                fill="#ff87c3"
                fill-opacity="0.92"
                font-size="10"
                font-weight="700"
                letter-spacing="1.4"
              >
                AMP
              </text>
            `
          : null}
        <circle
          cx=${p1.x}
          cy=${p1.y}
          r="22"
          fill="rgba(87, 247, 255, 0.08)"
          stroke="rgba(255, 255, 255, 0.55)"
          stroke-width="1.5"
        />
        <circle
          cx=${p2.x}
          cy=${p2.y}
          r="22"
          fill="rgba(255, 79, 163, 0.08)"
          stroke="rgba(255, 255, 255, 0.55)"
          stroke-width="1.5"
        />
      </svg>
    `;
  }

  override render() {
    const s = this.snapshot;
    if (!s || s.screen === 'menu') return html``;

    const isTouch = s.activeInputDevice === 'touch';
    const isPinching = Boolean(s.screen === 'playing' && this.pinchVisual);
    const freqPct = Math.round(
      ((s.wave.frequency - s.limits.minFrequency) /
        Math.max(0.001, s.limits.maxFrequency - s.limits.minFrequency)) *
        100,
    );
    const ampPct = Math.round(
      ((s.wave.amplitude - s.limits.minAmplitude) /
        Math.max(0.001, s.limits.maxAmplitude - s.limits.minAmplitude)) *
        100,
    );
    const focusPct = Math.round(s.focusEnergy * 100);
    const flatlinePct = Math.round(s.flatlineEnergy * 100);
    const dutyNorm = clamp01(((s.wave.dutyCycle ?? 0.28) - 0.18) / (0.82 - 0.18));
    const dutyPct = Math.round((s.wave.dutyCycle ?? 0.28) * 100);
    const harmNorm = clamp01((s.wave.harmonicMix ?? 0) / 0.62);
    const harmPct = Math.round(harmNorm * 100);
    const axisTopPct = Math.round(
      ((BASELINE_LIMIT - s.wave.baselineY) / (BASELINE_LIMIT * 2)) * 100,
    );
    const recentlyPickedUp = performance.now() - s.lastPickupAt < 260;
    const numStr = String(s.levelIndex).padStart(2, '0');
    const kb = s.keyBindings;
    const freqKeys = `${formatKeyCode(kb.freqLeft)}/${formatKeyCode(kb.freqRight)}`;
    const ampKeys = `${formatKeyCode(kb.ampUp)}/${formatKeyCode(kb.ampDown)}`;
    const axisKeys = `${formatKeyCode(kb.baselineDown)}/${formatKeyCode(kb.baselineUp)}`;
    const modKeys = `${formatKeyCode(kb.modDown)}/${formatKeyCode(kb.modUp)}`;

    const visibleShapes = s.permissions.shapes.includes('pulse')
      ? ALL_WAVE_SHAPES
      : ALL_WAVE_SHAPES.filter((sh) => sh !== 'pulse');

    const singleShapeOnly = s.permissions.shapes.length <= 1;

    const tutorialHint = s.activeTutorial
      ? s.activeInputDevice === 'touch'
        ? (s.activeTutorial.hintTouch ?? s.activeTutorial.hintKeyboard)
        : s.activeInputDevice === 'gamepad'
          ? s.activeTutorial.hintGamepad
          : s.activeTutorial.hintKeyboard
      : '';

    return html`
      ${this.renderPinchCaliper(s)}

      <div class="top-bar ${isTouch ? 'touch-mode' : ''}">
        <div class="left-stack">
          <div class="pill">
            <span class="level-tag">${numStr}</span>
            <span>${s.levelName}</span>
          </div>

          <div class="compact-meters">
            <span
              class="micro-pill ${s.permissions.frequency ? '' : 'locked'} ${s.lockedByZone.frequency ? 'jammed' : ''} ${isPinching && s.permissions.frequency && !s.lockedByZone.frequency ? 'pinch-freq' : ''}"
            >
              <span class="micro-label">↔ FREQ</span>
              <span>
                ${s.lockedByZone.frequency
                  ? 'JAM'
                  : s.wave.frequency.toFixed(2)}
              </span>
            </span>
            <span
              class="micro-pill ${s.permissions.amplitude ? '' : 'locked'} ${s.lockedByZone.amplitude ? 'jammed' : ''} ${isPinching && s.permissions.amplitude && !s.lockedByZone.amplitude ? 'pinch-amp' : ''}"
            >
              <span class="micro-label">↕ AMP</span>
              <span>
                ${s.lockedByZone.amplitude
                  ? 'JAM'
                  : s.permissions.amplitude
                    ? s.wave.amplitude.toFixed(2)
                    : 'LOCK'}
              </span>
            </span>
          </div>

          <div class="powerup-row">
            ${s.overclockActive
              ? html`<span class="pu-chip pu-overclock">⚡ OVERCLOCK 2×</span>`
              : null}
            ${s.activePowerUps.shield
              ? html`<span class="pu-chip pu-shield">SHIELD READY</span>`
              : null}
            ${s.activePowerUps.magnetRemaining > 0
              ? html`<span class="pu-chip pu-magnet"
                  >MAGNET ${s.activePowerUps.magnetRemaining.toFixed(1)}s</span
                >`
              : null}
            ${s.activePowerUps.ghostRemaining > 0
              ? html`<span class="pu-chip pu-ghost"
                  >GHOST ${s.activePowerUps.ghostRemaining.toFixed(1)}s</span
                >`
              : null}
          </div>
        </div>

        <div class="progress-wrap">
          ${s.isEndless
            ? html`
                <div
                  class="progress-meta"
                  style="justify-content:center;gap:14px;font-size:12px;font-weight:700;"
                >
                  <span style="color:#57f7ff;">SCORE ${s.endlessScore}</span>
                  <span>${s.endlessDistance}m</span>
                  <span>${s.wave.speed.toFixed(1)}×</span>
                </div>
              `
            : html`
                <div class="progress-track">
                  <div
                    class="progress-fill"
                    style="width: ${Math.round(s.progress * 100)}%"
                  ></div>
                </div>
                <div class="progress-meta">
                  <span>${Math.round(s.progress * 100)}%</span>
                  <span>
                    ${s.focusActive
                      ? 'FOCUS'
                      : s.slowMoActive
                        ? 'SYNC'
                        : `${s.elapsedSeconds.toFixed(1)}s`}
                  </span>
                </div>
              `}
          ${s.activeZoneLabel
            ? html`<div class="zone-chip">${s.activeZoneLabel}</div>`
            : null}
        </div>

        <div class="right-group">
          ${s.showPerfHud
            ? html`<span class="perf-pill">${s.fps} FPS</span>`
            : null}
          <div class="pill pickup-badge ${recentlyPickedUp ? 'pop' : ''}">
            <span class="amber-dot"></span>
            <span>${s.collected}/${s.totalCollectibles}</span>
          </div>

          <button
            class="icon-btn"
            title="${s.muted ? 'Unmute audio' : 'Mute audio'}"
            @click=${(e: Event) => {
              e.stopPropagation();
              this.emitAction('toggle-mute');
            }}
          >
            ${s.muted ? '🔇' : '🔊'}
          </button>

          <button
            class="icon-btn"
            title="Pause (Space / Esc)"
            @click=${(e: Event) => {
              e.stopPropagation();
              this.emitAction('toggle-pause');
            }}
          >
            ❚❚
          </button>
        </div>
      </div>

      ${s.permissions.baselineShift && s.screen === 'playing'
        ? html`
            <div class="axis-rail-wrap ${isTouch ? 'touch-mode' : ''}">
              <span class="axis-rail-label">AXIS</span>
              <div
                class="axis-rail"
                role="slider"
                aria-label="Wave Baseline Axis"
                aria-valuemin=${String(-BASELINE_LIMIT)}
                aria-valuemax=${String(BASELINE_LIMIT)}
                aria-valuenow=${s.wave.baselineY.toFixed(2)}
                title="Drag to shift wave baseline (${axisKeys})"
                @pointerdown=${this.onAxisDown}
                @pointermove=${this.onAxisMove}
                @pointerup=${this.onAxisUp}
                @pointercancel=${this.onAxisUp}
                @lostpointercapture=${this.onAxisUp}
              >
                <div class="axis-rail-track"></div>
                <div class="axis-rail-center"></div>
                <div
                  class="axis-rail-thumb"
                  style="top: calc(14px + ${axisTopPct / 100} * (100% - 28px));"
                ></div>
              </div>
              <button
                class="axis-reset-btn"
                title="Recenter axis to 0"
                @pointerdown=${this.resetAxis}
              >
                0
              </button>
            </div>
          `
        : null}

      <div class="center-banners">
        ${s.launchCountdown > 0.05
          ? html`<div class="checkpoint-banner">SYNCING WAVE // ENGAGE</div>`
          : null}
        ${s.checkpointBanner
          ? html`<div class="checkpoint-banner">${s.checkpointBanner}</div>`
          : null}
        ${s.activeTutorial
          ? html`
              <div class="tutorial-toast">
                <div class="tutorial-title">${s.activeTutorial.title}</div>
                <div class="tutorial-hint">${tutorialHint}</div>
              </div>
            `
          : null}
      </div>

      <div class="bottom-bar ${isTouch ? 'touch-mode' : ''}">
        <div class="meters">
          <div class="desktop-wave-meters" style="display:flex;gap:8px;flex-wrap:wrap;">
            <div
              class="meter-card ${s.permissions.frequency ? '' : 'locked'} ${s.lockedByZone.frequency ? 'jammed' : ''}"
            >
              <div class="meter-head">
                <span>FREQ (${freqKeys})</span>
                <span>
                  ${s.lockedByZone.frequency
                    ? 'JAMMED'
                    : s.wave.frequency.toFixed(2)}
                </span>
              </div>
              <div class="meter-bar">
                <div class="meter-fill" style="width: ${freqPct}%"></div>
              </div>
            </div>

            <div
              class="meter-card ${s.permissions.amplitude ? '' : 'locked'} ${s.lockedByZone.amplitude ? 'jammed' : ''}"
            >
              <div class="meter-head">
                <span>AMP (${ampKeys})</span>
                <span>
                  ${s.lockedByZone.amplitude
                    ? 'JAMMED'
                    : s.permissions.amplitude
                      ? s.wave.amplitude.toFixed(2)
                      : 'LOCKED'}
                </span>
              </div>
              <div class="meter-bar">
                <div class="meter-fill" style="width: ${ampPct}%"></div>
              </div>
            </div>
          </div>

          <div class="abilities-row">
            ${s.permissions.phaseInvert
              ? html`
                  <button
                    class="shape-btn invert-btn ${s.phaseInvertCooldown <= 0 ? 'invert-ready' : 'locked'}"
                    ?disabled=${s.phaseInvertCooldown > 0}
                    @pointerdown=${(e: PointerEvent) => {
                      e.stopPropagation();
                      e.preventDefault();
                      if (s.phaseInvertCooldown <= 0) {
                        this.emitPhaseInvert(e.pointerType === 'touch');
                      }
                    }}
                    @keydown=${(e: KeyboardEvent) => {
                      if (
                        (e.code === 'Space' || e.code === 'Enter') &&
                        s.phaseInvertCooldown <= 0
                      ) {
                        e.preventDefault();
                        this.emitPhaseInvert(false);
                      }
                    }}
                  >
                    <span class="kbd">${formatKeyCode(kb.phaseInvert)}</span>
                    <span>180°</span>
                  </button>
                `
              : null}

            ${s.permissions.focus
              ? html`
                  <button
                    class="ability-btn focus ${s.focusActive ? 'active' : ''}"
                    @pointerdown=${(e: PointerEvent) =>
                      this.onHoldPointerDown(e, this.focusPointers, 'focus-hold')}
                    @pointerup=${(e: PointerEvent) =>
                      this.onHoldPointerUp(e, this.focusPointers, 'focus-hold')}
                    @pointercancel=${(e: PointerEvent) =>
                      this.onHoldPointerUp(e, this.focusPointers, 'focus-hold')}
                    @lostpointercapture=${(e: PointerEvent) =>
                      this.onHoldPointerUp(e, this.focusPointers, 'focus-hold')}
                    @keydown=${(e: KeyboardEvent) =>
                      this.onHoldKeyDown(e, 'focus-hold')}
                    @keyup=${(e: KeyboardEvent) =>
                      this.onHoldKeyUp(e, 'focus-hold')}
                  >
                    <div class="ability-head">
                      <span>FOCUS <span class="kbd">${formatKeyCode(kb.focus)}</span></span>
                      <span class="ability-val">${focusPct}%</span>
                    </div>
                    <div class="ability-track">
                      <div
                        class="ability-fill focus"
                        style="width: ${focusPct}%"
                      ></div>
                    </div>
                  </button>
                `
              : null}

            ${s.permissions.flatline
              ? html`
                  <button
                    class="ability-btn flatline ${s.flatlineActive ? 'active' : ''} ${s.flatlineOverheated ? 'overheat' : ''}"
                    @pointerdown=${(e: PointerEvent) =>
                      this.onHoldPointerDown(
                        e,
                        this.flatlinePointers,
                        'flatline-hold',
                      )}
                    @pointerup=${(e: PointerEvent) =>
                      this.onHoldPointerUp(
                        e,
                        this.flatlinePointers,
                        'flatline-hold',
                      )}
                    @pointercancel=${(e: PointerEvent) =>
                      this.onHoldPointerUp(
                        e,
                        this.flatlinePointers,
                        'flatline-hold',
                      )}
                    @lostpointercapture=${(e: PointerEvent) =>
                      this.onHoldPointerUp(
                        e,
                        this.flatlinePointers,
                        'flatline-hold',
                      )}
                    @keydown=${(e: KeyboardEvent) =>
                      this.onHoldKeyDown(e, 'flatline-hold')}
                    @keyup=${(e: KeyboardEvent) =>
                      this.onHoldKeyUp(e, 'flatline-hold')}
                  >
                    <div class="ability-head">
                      <span>FLAT <span class="kbd">${formatKeyCode(kb.flatline)}</span></span>
                      <span class="ability-val"
                        >${s.flatlineOverheated ? 'HEAT' : `${flatlinePct}%`}</span
                      >
                    </div>
                    <div class="ability-track">
                      <div
                        class="ability-fill ${s.flatlineOverheated ? 'overheat' : 'flatline'}"
                        style="width: ${flatlinePct}%"
                      ></div>
                    </div>
                  </button>
                `
              : null}

            ${s.permissions.overclock
              ? html`
                  <button
                    class="ability-btn overclock ${s.overclockActive ? 'active' : ''}"
                    @pointerdown=${(e: PointerEvent) =>
                      this.onHoldPointerDown(
                        e,
                        this.overclockPointers,
                        'overclock-hold',
                      )}
                    @pointerup=${(e: PointerEvent) =>
                      this.onHoldPointerUp(
                        e,
                        this.overclockPointers,
                        'overclock-hold',
                      )}
                    @pointercancel=${(e: PointerEvent) =>
                      this.onHoldPointerUp(
                        e,
                        this.overclockPointers,
                        'overclock-hold',
                      )}
                    @lostpointercapture=${(e: PointerEvent) =>
                      this.onHoldPointerUp(
                        e,
                        this.overclockPointers,
                        'overclock-hold',
                      )}
                    @keydown=${(e: KeyboardEvent) =>
                      this.onHoldKeyDown(e, 'overclock-hold')}
                    @keyup=${(e: KeyboardEvent) =>
                      this.onHoldKeyUp(e, 'overclock-hold')}
                  >
                    <div class="ability-head">
                      <span>⚡ BOOST <span class="kbd">${formatKeyCode(kb.overclock)}</span></span>
                      <span class="ability-val">2×</span>
                    </div>
                    <div class="ability-track">
                      <div
                        class="ability-fill overclock"
                        style="width: ${s.overclockActive ? 100 : 35}%"
                      ></div>
                    </div>
                  </button>
                `
              : null}

            ${s.wave.shape === 'pulse' || s.permissions.harmonicBlend
              ? html`
                  <div
                    class="mod-slider-card"
                    role="slider"
                    aria-label="${s.wave.shape === 'pulse' ? 'PWM Duty Cycle' : 'Harmonic Blend'}"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow="${s.wave.shape === 'pulse' ? dutyPct : harmPct}"
                    @pointerdown=${this.onModDown}
                    @pointermove=${this.onModMove}
                    @pointerup=${this.onModUp}
                    @pointercancel=${this.onModUp}
                    @lostpointercapture=${this.onModUp}
                  >
                    <div class="meter-head" style="margin-bottom:0;">
                      <span>
                        ${s.wave.shape === 'pulse' ? 'DUTY' : 'HARM'}
                        <span class="kbd">${modKeys}</span>
                      </span>
                      <span>
                        ${s.wave.shape === 'pulse' ? `${dutyPct}%` : `${harmPct}%`}
                      </span>
                    </div>
                    <div class="mod-slider-track">
                      <div class="mod-slider-rail">
                        <div
                          class="mod-slider-fill"
                          style="width: ${(s.wave.shape === 'pulse' ? dutyNorm : harmNorm) * 100}%"
                        ></div>
                      </div>
                      <div
                        class="mod-slider-thumb"
                        style="left: calc(7px + ${s.wave.shape === 'pulse' ? dutyNorm : harmNorm} * (100% - 14px))"
                      ></div>
                    </div>
                  </div>
                `
              : null}
          </div>
        </div>

        <div class="right-controls">
          <div class="shapes-bar">
            ${visibleShapes.map((shape) => {
              const unlocked = s.permissions.shapes.includes(shape);
              const active = s.wave.shape === shape;
              const hideMobile = singleShapeOnly && !unlocked;
              return html`
                <button
                  class="shape-btn ${active ? 'active' : ''} ${unlocked ? '' : 'locked'} ${hideMobile ? 'hide-when-single-mobile' : ''}"
                  ?disabled=${!unlocked}
                  @pointerdown=${(e: PointerEvent) => {
                    e.stopPropagation();
                    e.preventDefault();
                    this.emitShape(shape, unlocked, e.pointerType === 'touch');
                  }}
                  @keydown=${(e: KeyboardEvent) => {
                    if (e.code === 'Space' || e.code === 'Enter') {
                      e.preventDefault();
                      this.emitShape(shape, unlocked, false);
                    }
                  }}
                >
                  <span class="kbd">${shapeKeyLabel(shape, kb)}</span>
                  ${this.renderShapeIcon(shape)}
                  <span>${SHAPE_NAMES[shape]}</span>
                </button>
              `;
            })}
          </div>
        </div>
      </div>
    `;
  }
}
