import { LitElement, css, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { HudSnapshot } from '../types.ts';
import { computeLevelRank } from '../engine/storage.ts';

@customElement('wavescape-overlay')
export class WavescapeOverlay extends LitElement {
  @property({ attribute: false })
  snapshot: HudSnapshot | null = null;

  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: 25;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: rgba(8, 10, 22, 0.62);
      backdrop-filter: blur(8px);
      overflow-y: auto;
      touch-action: pan-y;
      -webkit-overflow-scrolling: touch;
    }

    .panel {
      width: min(440px, 100%);
      padding: 32px 28px;
      border-radius: 20px;
      background: rgba(10, 14, 26, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
      text-align: center;
      animation: panelPop 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    @keyframes panelPop {
      from {
        opacity: 0;
        transform: translateY(8px) scale(0.97);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .kicker {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.22em;
      color: #57f7ff;
      text-transform: uppercase;
      margin-bottom: 8px;
    }

    h2 {
      font-size: 28px;
      letter-spacing: 0.14em;
      margin-bottom: 18px;
      color: #ffffff;
    }

    .rank {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 68px;
      height: 68px;
      border-radius: 50%;
      margin-bottom: 18px;
      font-size: 32px;
      font-weight: 800;
      color: #08101c;
      background: linear-gradient(135deg, #3bf5d0, #57f7ff);
      box-shadow: 0 0 28px rgba(59, 245, 208, 0.45);
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 22px;
    }

    .stat {
      padding: 12px 8px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .stat-label {
      font-size: 10px;
      letter-spacing: 0.12em;
      color: rgba(242, 246, 255, 0.6);
      text-transform: uppercase;
      margin-bottom: 4px;
    }

    .stat-val {
      font-size: 18px;
      font-weight: 700;
      color: #ffffff;
      font-variant-numeric: tabular-nums;
    }

    .speed-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-bottom: 18px;
      font-size: 11px;
      letter-spacing: 0.1em;
      color: rgba(242, 246, 255, 0.72);
    }

    .speed-pill {
      cursor: pointer;
      width: auto;
      padding: 5px 11px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.06);
      color: #f2f6ff;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }

    .speed-pill.active {
      background: rgba(87, 247, 255, 0.24);
      border-color: #57f7ff;
    }

    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    button {
      cursor: pointer;
      width: 100%;
      padding: 12px 18px;
      border-radius: 11px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      transition:
        transform 120ms ease,
        background 120ms ease,
        filter 120ms ease;
    }

    .primary {
      border: none;
      background: linear-gradient(135deg, #3bf5d0, #45b8ff);
      color: #08101c;
    }

    .primary:hover {
      transform: translateY(-1px);
      filter: brightness(1.06);
    }

    .secondary {
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.06);
      color: #f2f6ff;
    }

    .secondary:hover {
      background: rgba(255, 255, 255, 0.14);
    }
  `;

  private emit(name: string): void {
    this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));
  }

  private setSpeed(spd: number): void {
    this.dispatchEvent(
      new CustomEvent<number>('change-speed', {
        detail: spd,
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const s = this.snapshot;
    if (!s || (s.screen !== 'paused' && s.screen !== 'complete')) {
      return html``;
    }

    const numStr = String(s.levelIndex).padStart(2, '0');

    if (s.screen === 'paused') {
      return html`
        <div class="panel">
          <div class="kicker">${numStr} // ${s.levelName}</div>
          <h2>PAUSED</h2>
          <div class="speed-row">
            <span>SPEED:</span>
            ${[0.75, 1.0, 1.25].map(
              (spd) => html`
                <button
                  class="speed-pill ${Math.abs(s.assistSpeed - spd) < 0.01 ? 'active' : ''}"
                  @click=${() => this.setSpeed(spd)}
                >
                  ${spd}×
                </button>
              `,
            )}
          </div>
          <div class="actions">
            <button class="primary" @click=${() => this.emit('resume')}>
              Resume
            </button>
            <button class="secondary" @click=${() => this.emit('restart')}>
              Restart Level
            </button>
            <button class="secondary" @click=${() => this.emit('open-settings')}>
              Settings &amp; Audio
            </button>
            ${s.isCustomPlaytest
              ? html`
                  <button class="secondary" @click=${() => this.emit('back-to-editor')}>
                    Back to Level Editor
                  </button>
                `
              : null}
            <button class="secondary" @click=${() => this.emit('menu')}>
              Main Menu
            </button>
          </div>
        </div>
      `;
    }

    if (s.isEndless) {
      return html`
        <div class="panel">
          <div class="kicker">${s.levelName}</div>
          <h2>RUN ENDED</h2>
          <div class="stats">
            <div class="stat">
              <div class="stat-label">Score</div>
              <div class="stat-val">${s.endlessScore}</div>
            </div>
            <div class="stat">
              <div class="stat-label">Distance</div>
              <div class="stat-val">${s.endlessDistance}m</div>
            </div>
            <div class="stat">
              <div class="stat-label">Nodes</div>
              <div class="stat-val">${s.collected}</div>
            </div>
          </div>
          <div class="actions">
            <button class="primary" @click=${() => this.emit('restart')}>
              Run Again
            </button>
            <button class="secondary" @click=${() => this.emit('menu')}>
              Main Menu
            </button>
          </div>
        </div>
      `;
    }

    const rank = computeLevelRank(s.deaths, s.collected, s.totalCollectibles);
    return html`
      <div class="panel">
        <div class="kicker">${numStr} // ${s.levelName}</div>
        <h2>PHASE COMPLETE</h2>
        <div class="rank">${rank}</div>
        <div class="stats">
          <div class="stat">
            <div class="stat-label">Nodes</div>
            <div class="stat-val">${s.collected}/${s.totalCollectibles}</div>
          </div>
          <div class="stat">
            <div class="stat-label">Time</div>
            <div class="stat-val">${s.elapsedSeconds.toFixed(1)}s</div>
          </div>
          <div class="stat">
            <div class="stat-label">Hits</div>
            <div class="stat-val">${s.deaths}</div>
          </div>
        </div>
        <div class="actions">
          ${s.isCustomPlaytest
            ? html`
                <button class="primary" @click=${() => this.emit('back-to-editor')}>
                  Back to Level Editor
                </button>
              `
            : s.hasNextLevel
              ? html`
                  <button class="primary" @click=${() => this.emit('next-level')}>
                    Next Level →
                  </button>
                `
              : null}
          <button
            class="${s.hasNextLevel || s.isCustomPlaytest ? 'secondary' : 'primary'}"
            @click=${() => this.emit('restart')}
          >
            Play Again
          </button>
          <button class="secondary" @click=${() => this.emit('menu')}>
            Level Select
          </button>
        </div>
      </div>
    `;
  }
}
