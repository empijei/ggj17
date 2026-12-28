import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { LevelDef, LevelRecord } from '../types.ts';

const TITLE_LETTERS = 'WAVESCAPE'.split('');

function hexColor(c: number): string {
  return `#${c.toString(16).padStart(6, '0')}`;
}

@customElement('wavescape-menu')
export class WavescapeMenu extends LitElement {
  @property({ attribute: false })
  levels: readonly LevelDef[] = [];

  @property({ type: Number })
  selectedIndex = 0;

  @property({ attribute: false })
  records: Record<string, LevelRecord> = {};

  @property({ type: Number })
  assistSpeed = 1.0;

  @state()
  private unlockAll = false;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowRight') {
      e.preventDefault();
      this.selectRelative(1);
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      this.selectRelative(-1);
    } else if (e.code === 'Enter') {
      e.preventDefault();
      this.onStart();
    }
  };

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('keydown', this.onKeyDown);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this.onKeyDown);
  }

  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: radial-gradient(
        circle at 50% 45%,
        rgba(14, 18, 38, 0.3),
        rgba(8, 10, 22, 0.8)
      );
    }

    .card {
      width: min(620px, 100%);
      padding: 30px 30px 26px;
      border-radius: 22px;
      background: rgba(10, 13, 24, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.48);
      backdrop-filter: blur(16px);
      text-align: center;
    }

    .eyebrow {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.24em;
      color: #3bf5d0;
      margin-bottom: 10px;
      text-transform: uppercase;
    }

    .wave-title {
      display: inline-flex;
      align-items: baseline;
      justify-content: center;
      gap: 4px;
      font-size: clamp(34px, 6.5vw, 52px);
      font-weight: 800;
      letter-spacing: 0.14em;
      margin-bottom: 8px;
      color: #ffffff;
      text-shadow: 0 0 26px rgba(87, 247, 255, 0.35);
    }

    .wave-letter {
      display: inline-block;
      animation: bob 2.2s ease-in-out infinite;
    }

    @keyframes bob {
      0%,
      100% {
        transform: translateY(-5px);
      }
      50% {
        transform: translateY(5px);
      }
    }

    .tagline {
      font-size: 13px;
      line-height: 1.5;
      color: rgba(242, 246, 255, 0.74);
      margin-bottom: 18px;
    }

    .carousel-row {
      display: flex;
      align-items: stretch;
      gap: 10px;
      margin-bottom: 12px;
    }

    .nav-btn {
      cursor: pointer;
      width: 38px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.06);
      color: #ffffff;
      font-size: 18px;
      font-weight: 700;
      transition:
        background 120ms ease,
        border-color 120ms ease;
    }

    .nav-btn:hover:not(:disabled) {
      background: rgba(87, 247, 255, 0.18);
      border-color: rgba(87, 247, 255, 0.55);
    }

    .nav-btn:disabled {
      opacity: 0.25;
      cursor: not-allowed;
    }

    .level-box {
      flex: 1;
      text-align: left;
      padding: 16px 18px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(87, 247, 255, 0.3);
      position: relative;
      overflow: hidden;
    }

    .swatch-bar {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 4px;
    }

    .level-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
    }

    .level-name {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #ffffff;
    }

    .badges {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .level-badge {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.12em;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(59, 245, 208, 0.16);
      color: #57f7ff;
    }

    .rank-badge {
      font-size: 11px;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 999px;
      background: linear-gradient(135deg, #3bf5d0, #57f7ff);
      color: #08101c;
    }

    .level-desc {
      font-size: 12.5px;
      color: rgba(242, 246, 255, 0.76);
      line-height: 1.45;
      margin-bottom: 10px;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .tag {
      font-size: 10px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.08);
      color: rgba(242, 246, 255, 0.85);
    }

    .record-line {
      margin-top: 9px;
      font-size: 11px;
      color: #9bfce7;
      letter-spacing: 0.06em;
    }

    .dots {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin-bottom: 16px;
    }

    .dot {
      cursor: pointer;
      width: 28px;
      height: 6px;
      border-radius: 999px;
      border: none;
      background: rgba(255, 255, 255, 0.18);
      transition:
        background 150ms ease,
        width 150ms ease;
    }

    .dot.active {
      width: 44px;
      background: linear-gradient(90deg, #3bf5d0, #57f7ff);
    }

    .controls-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 7px 14px;
      text-align: left;
      margin-bottom: 16px;
      font-size: 11.5px;
      color: rgba(242, 246, 255, 0.8);
    }

    .ctrl-item {
      display: flex;
      align-items: center;
      gap: 7px;
    }

    .kbd {
      padding: 2px 6px;
      border-radius: 5px;
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.16);
      font-weight: 700;
      font-size: 10.5px;
      color: #ffffff;
      white-space: nowrap;
    }

    .options-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.09);
    }

    .toggle-row {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 11.5px;
      color: rgba(242, 246, 255, 0.78);
      cursor: pointer;
    }

    .toggle-row input {
      accent-color: #3bf5d0;
      width: 14px;
      height: 14px;
      cursor: pointer;
    }

    .speed-group {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      color: rgba(242, 246, 255, 0.7);
    }

    .speed-pill {
      cursor: pointer;
      padding: 3px 8px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.05);
      color: rgba(242, 246, 255, 0.85);
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
    }

    .speed-pill.active {
      background: rgba(87, 247, 255, 0.22);
      border-color: #57f7ff;
      color: #ffffff;
    }

    .play-btn {
      cursor: pointer;
      width: 100%;
      padding: 13px 24px;
      border: none;
      border-radius: 12px;
      background: linear-gradient(135deg, #3bf5d0, #45b8ff);
      color: #08101c;
      font-family: inherit;
      font-size: 14.5px;
      font-weight: 800;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      box-shadow: 0 10px 28px rgba(59, 245, 208, 0.3);
      transition:
        transform 140ms ease,
        box-shadow 140ms ease,
        filter 140ms ease;
    }

    .play-btn:hover {
      transform: translateY(-2px);
      filter: brightness(1.06);
      box-shadow: 0 14px 34px rgba(59, 245, 208, 0.42);
    }

    .audio-note {
      margin-top: 10px;
      font-size: 11px;
      color: rgba(242, 246, 255, 0.52);
      letter-spacing: 0.05em;
    }
  `;

  private selectIndex(idx: number): void {
    const clamped = Math.max(0, Math.min(this.levels.length - 1, idx));
    this.dispatchEvent(
      new CustomEvent<number>('select-level', {
        detail: clamped,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private selectRelative(delta: number): void {
    this.selectIndex(this.selectedIndex + delta);
  }

  private setSpeed(speed: number): void {
    this.dispatchEvent(
      new CustomEvent<number>('change-speed', {
        detail: speed,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onStart(): void {
    this.dispatchEvent(
      new CustomEvent<{ unlockAll: boolean }>('start-level', {
        detail: { unlockAll: this.unlockAll },
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const level = this.levels[this.selectedIndex];
    if (!level) return html``;

    const record = this.records[level.id];
    const stop0 = level.backgroundStops[0];
    const stopLast = level.backgroundStops[level.backgroundStops.length - 1];
    const swatchCss = `linear-gradient(90deg, ${hexColor(stop0.topColor)}, ${hexColor(stop0.bottomColor)}, ${hexColor(stopLast.bottomColor)})`;
    const numStr = String(level.index).padStart(2, '0');

    return html`
      <div class="card">
        <div class="eyebrow">GGJ '17 // Web Rebuild</div>

        <h1 class="wave-title" aria-label="WAVESCAPE">
          ${TITLE_LETTERS.map(
            (ch, idx) => html`
              <span
                class="wave-letter"
                style="animation-delay: ${idx * 0.14}s"
                >${ch}</span
              >
            `,
          )}
        </h1>

        <p class="tagline">
          Sculpt the wave—modulate frequency, amplitude, and waveform shape to
          pilot the electron through geometric circuits.
        </p>

        <div class="carousel-row">
          <button
            class="nav-btn"
            aria-label="Previous level"
            ?disabled=${this.selectedIndex === 0}
            @click=${() => this.selectRelative(-1)}
          >
            ‹
          </button>

          <div class="level-box">
            <div class="swatch-bar" style="background: ${swatchCss}"></div>
            <div class="level-header">
              <span class="level-name">${numStr} // ${level.name}</span>
              <div class="badges">
                <span class="level-badge">${level.badge}</span>
                ${record?.completed
                  ? html`<span class="rank-badge">${record.bestRank}</span>`
                  : null}
              </div>
            </div>
            <div class="level-desc">${level.description}</div>
            <div class="tags">
              ${level.mechanicsTags.map(
                (t) => html`<span class="tag">${t}</span>`,
              )}
            </div>
            ${record?.completed
              ? html`
                  <div class="record-line">
                    BEST: ${record.bestCollected}/${record.totalCollectibles} NODES
                    • ${record.bestTime.toFixed(1)}s • ${record.fewestDeaths} HITS
                  </div>
                `
              : null}
          </div>

          <button
            class="nav-btn"
            aria-label="Next level"
            ?disabled=${this.selectedIndex >= this.levels.length - 1}
            @click=${() => this.selectRelative(1)}
          >
            ›
          </button>
        </div>

        <div class="dots">
          ${this.levels.map(
            (lvl, idx) => html`
              <button
                class="dot ${idx === this.selectedIndex ? 'active' : ''}"
                title="${String(lvl.index).padStart(2, '0')} ${lvl.name}"
                @click=${() => this.selectIndex(idx)}
              ></button>
            `,
          )}
        </div>

        <div class="controls-grid">
          <div class="ctrl-item">
            <span class="kbd">A / D</span><span>Frequency (← / →)</span>
          </div>
          <div class="ctrl-item">
            <span class="kbd">W / S</span><span>Amplitude (↑ / ↓)</span>
          </div>
          <div class="ctrl-item">
            <span class="kbd">H J K L</span><span>Sine / Tri / Saw / Square</span>
          </div>
          <div class="ctrl-item">
            <span class="kbd">F / SHIFT</span><span>Phase Invert / Focus</span>
          </div>
        </div>

        <div class="options-row">
          <label class="toggle-row">
            <input
              type="checkbox"
              .checked=${this.unlockAll}
              @change=${(e: Event) => {
                this.unlockAll = (e.target as HTMLInputElement).checked;
              }}
            />
            <span>Sandbox (Unlock all controls)</span>
          </label>

          <div class="speed-group">
            <span>SPEED:</span>
            ${[0.75, 1.0, 1.25].map(
              (spd) => html`
                <button
                  class="speed-pill ${Math.abs(this.assistSpeed - spd) < 0.01 ? 'active' : ''}"
                  @click=${() => this.setSpeed(spd)}
                >
                  ${spd}×
                </button>
              `,
            )}
          </div>
        </div>

        <button class="play-btn" @click=${this.onStart}>
          Launch Level ${numStr} — ${level.name}
        </button>

        <div class="audio-note">
          Procedural wave-reactive Web Audio synth • Keyboard &amp; Gamepad supported
        </div>
      </div>
    `;
  }
}
