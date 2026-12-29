import { LitElement, css, html, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { HudSnapshot, KeyBindings, WaveShape } from '../types.ts';
import { ALL_WAVE_SHAPES } from '../types.ts';
import { formatKeyCode } from '../engine/storage.ts';

const SHAPE_NAMES: Record<WaveShape, string> = {
  sine: 'SINE',
  triangle: 'TRI',
  saw: 'SAW',
  square: 'SQR',
  pulse: 'PWM',
};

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

@customElement('wavescape-hud')
export class WavescapeHud extends LitElement {
  @property({ attribute: false })
  snapshot: HudSnapshot | null = null;

  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      pointer-events: none;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 16px 20px;
      z-index: 10;
    }

    .top-bar {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 14px;
    }

    .left-stack {
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: flex-start;
    }

    .pill {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 8px 14px;
      border-radius: 999px;
      background: rgba(10, 13, 24, 0.66);
      border: 1px solid rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(10px);
      font-size: 12.5px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #f2f6ff;
    }

    .level-tag {
      font-weight: 700;
      color: #57f7ff;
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

    .progress-wrap {
      flex: 1;
      max-width: 360px;
      display: flex;
      flex-direction: column;
      gap: 6px;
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
      font-size: 11px;
      letter-spacing: 0.1em;
      color: rgba(242, 246, 255, 0.8);
    }

    .zone-chip {
      align-self: center;
      margin-top: 2px;
      padding: 3px 12px;
      border-radius: 999px;
      background: rgba(217, 128, 255, 0.2);
      border: 1px solid rgba(217, 128, 255, 0.65);
      color: #f2d4ff;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.14em;
    }

    .right-group {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .pickup-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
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

    .center-banners {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      margin-top: auto;
      margin-bottom: 14px;
    }

    .checkpoint-banner {
      padding: 7px 18px;
      border-radius: 999px;
      background: rgba(16, 48, 52, 0.8);
      border: 1px solid rgba(59, 245, 208, 0.65);
      color: #9bfce7;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      backdrop-filter: blur(8px);
      animation: fadeSlide 260ms ease-out;
    }

    .tutorial-toast {
      max-width: 580px;
      padding: 12px 20px;
      border-radius: 14px;
      background: rgba(9, 12, 22, 0.82);
      border: 1px solid rgba(87, 247, 255, 0.45);
      box-shadow: 0 12px 34px rgba(0, 0, 0, 0.35);
      backdrop-filter: blur(12px);
      text-align: center;
      animation: fadeSlide 260ms ease-out;
    }

    .tutorial-title {
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: #57f7ff;
      margin-bottom: 4px;
    }

    .tutorial-hint {
      font-size: 13.5px;
      color: #f4f7fb;
      line-height: 1.4;
    }

    .bottom-bar {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .meters {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .meter-card {
      padding: 8px 12px;
      border-radius: 12px;
      background: rgba(10, 13, 24, 0.64);
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(10px);
      min-width: 112px;
      transition: opacity 200ms ease, border-color 140ms ease;
    }

    .meter-card.locked {
      opacity: 0.42;
    }

    .meter-card.jammed {
      border-color: rgba(255, 209, 102, 0.85);
      box-shadow: 0 0 12px rgba(255, 209, 102, 0.28);
    }

    .meter-card.focus-on {
      border-color: #57f7ff;
      box-shadow: 0 0 14px rgba(87, 247, 255, 0.3);
    }

    .meter-head {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      letter-spacing: 0.12em;
      color: rgba(242, 246, 255, 0.74);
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

    .meter-fill.focus {
      background: linear-gradient(90deg, #3bf5d0, #57f7ff);
    }

    .meter-fill.flatline {
      background: linear-gradient(90deg, #3bf5d0, #ffffff);
    }

    .meter-fill.overheat {
      background: linear-gradient(90deg, #ff5a5f, #ff9f1c);
    }

    .meter-fill.harmonic {
      background: linear-gradient(90deg, #d980ff, #ff6bd6);
    }

    .pu-overclock {
      background: rgba(255, 159, 28, 0.25);
      border: 1px solid rgba(255, 159, 28, 0.8);
      color: #ffe2a8;
    }

    .perf-pill {
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(10, 13, 24, 0.72);
      border: 1px solid rgba(59, 245, 208, 0.45);
      color: #9bfce7;
      font-size: 11px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.08em;
    }

    .right-controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .shapes-bar {
      pointer-events: auto;
      display: flex;
      gap: 7px;
      padding: 6px;
      border-radius: 14px;
      background: rgba(10, 13, 24, 0.64);
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(10px);
    }

    .shape-btn {
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 7px 10px;
      border-radius: 9px;
      border: 1px solid transparent;
      background: rgba(255, 255, 255, 0.05);
      color: rgba(242, 246, 255, 0.85);
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      transition:
        background 130ms ease,
        border-color 130ms ease,
        transform 120ms ease;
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
      background: rgba(87, 247, 255, 0.22);
      border-color: #57f7ff;
      color: #ffffff;
      box-shadow: 0 0 14px rgba(87, 247, 255, 0.28);
    }

    .shape-btn.invert-ready {
      background: rgba(217, 128, 255, 0.2);
      border-color: rgba(217, 128, 255, 0.7);
      color: #f3d4ff;
    }

    .shape-btn.locked {
      opacity: 0.28;
      cursor: not-allowed;
    }

    .shape-btn:not(.locked):hover {
      background: rgba(255, 255, 255, 0.14);
      transform: translateY(-1px);
    }

    .kbd {
      display: inline-block;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.12);
      font-size: 10px;
      color: rgba(255, 255, 255, 0.82);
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
  `;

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

  private onSelectShape(shape: WaveShape, unlocked: boolean): void {
    if (!unlocked) return;
    this.dispatchEvent(
      new CustomEvent<WaveShape>('select-shape', {
        detail: shape,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitAction(name: string): void {
    this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));
  }

  override render() {
    const s = this.snapshot;
    if (!s || s.screen === 'menu') return html``;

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
    const dutyPct = Math.round((s.wave.dutyCycle ?? 0.28) * 100);
    const harmPct = Math.round(((s.wave.harmonicMix ?? 0) / 0.62) * 100);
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

    return html`
      <div class="top-bar">
        <div class="left-stack">
          <div class="pill">
            <span class="level-tag">${numStr}</span>
            <span>${s.levelName}</span>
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
                <div class="progress-meta" style="justify-content:center;gap:18px;font-size:13px;font-weight:700;">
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
                      ? 'FOCUS SLOW-MO'
                      : s.slowMoActive
                        ? 'RESPAWN SYNC'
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
            <span>${s.collected} / ${s.totalCollectibles}</span>
          </div>

          <button
            class="icon-btn"
            title="${s.muted ? 'Unmute audio' : 'Mute audio'}"
            @click=${() => this.emitAction('toggle-mute')}
          >
            ${s.muted ? '🔇' : '🔊'}
          </button>

          <button
            class="icon-btn"
            title="Pause (Space / Esc)"
            @click=${() => this.emitAction('toggle-pause')}
          >
            ❚❚
          </button>
        </div>
      </div>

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
                <div class="tutorial-hint">
                  ${s.activeInputDevice === 'gamepad'
                    ? s.activeTutorial.hintGamepad
                    : s.activeTutorial.hintKeyboard}
                </div>
              </div>
            `
          : null}
      </div>

      <div class="bottom-bar">
        <div class="meters">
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

          ${s.permissions.baselineShift
            ? html`
                <div class="meter-card">
                  <div class="meter-head">
                    <span>AXIS (${axisKeys})</span>
                    <span>${s.wave.baselineY >= 0 ? '+' : ''}${s.wave.baselineY.toFixed(1)}</span>
                  </div>
                  <div class="meter-bar">
                    <div
                      class="meter-fill"
                      style="width: ${Math.round(((s.wave.baselineY + 2.6) / 5.2) * 100)}%"
                    ></div>
                  </div>
                </div>
              `
            : null}

          ${s.wave.shape === 'pulse'
            ? html`
                <div class="meter-card">
                  <div class="meter-head">
                    <span>DUTY (${modKeys})</span>
                    <span>${dutyPct}%</span>
                  </div>
                  <div class="meter-bar">
                    <div
                      class="meter-fill harmonic"
                      style="width: ${dutyPct}%"
                    ></div>
                  </div>
                </div>
              `
            : s.permissions.harmonicBlend
              ? html`
                  <div class="meter-card">
                    <div class="meter-head">
                      <span>HARM (${modKeys})</span>
                      <span>${harmPct}%</span>
                    </div>
                    <div class="meter-bar">
                      <div
                        class="meter-fill harmonic"
                        style="width: ${harmPct}%"
                      ></div>
                    </div>
                  </div>
                `
              : null}

          ${s.permissions.flatline
            ? html`
                <div
                  class="meter-card ${s.flatlineActive ? 'focus-on' : ''} ${s.flatlineOverheated ? 'jammed' : ''}"
                >
                  <div class="meter-head">
                    <span>FLAT (${formatKeyCode(kb.flatline)})</span>
                    <span>${s.flatlineOverheated ? 'HEAT' : `${flatlinePct}%`}</span>
                  </div>
                  <div class="meter-bar">
                    <div
                      class="meter-fill ${s.flatlineOverheated ? 'overheat' : 'flatline'}"
                      style="width: ${flatlinePct}%"
                    ></div>
                  </div>
                </div>
              `
            : null}

          ${s.permissions.focus
            ? html`
                <div class="meter-card ${s.focusActive ? 'focus-on' : ''}">
                  <div class="meter-head">
                    <span>FOCUS (${formatKeyCode(kb.focus)})</span>
                    <span>${focusPct}%</span>
                  </div>
                  <div class="meter-bar">
                    <div
                      class="meter-fill focus"
                      style="width: ${focusPct}%"
                    ></div>
                  </div>
                </div>
              `
            : null}
        </div>

        <div class="right-controls">
          ${s.permissions.phaseInvert
            ? html`
                <div class="shapes-bar">
                  <button
                    class="shape-btn ${s.phaseInvertCooldown <= 0 ? 'invert-ready' : 'locked'}"
                    ?disabled=${s.phaseInvertCooldown > 0}
                    @click=${() => this.emitAction('phase-invert')}
                  >
                    <span class="kbd">${formatKeyCode(kb.phaseInvert)}</span>
                    <span>180°</span>
                  </button>
                </div>
              `
            : null}

          <div class="shapes-bar">
            ${visibleShapes.map((shape) => {
              const unlocked = s.permissions.shapes.includes(shape);
              const active = s.wave.shape === shape;
              return html`
                <button
                  class="shape-btn ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}"
                  ?disabled=${!unlocked}
                  @click=${() => this.onSelectShape(shape, unlocked)}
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
