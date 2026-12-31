import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { EndlessRecord, LevelDef, LevelRecord } from '../types.ts';
import { getTodayDateKey } from '../levels/endlessGenerator.ts';

const TITLE_LETTERS = 'WAVESCAPE'.split('');

const ORIGINAL_TEAM = [
  'Ilaria Cislaghi',
  'Francesco Komauli',
  'Giacomo Parolini',
  'Elisa Ragazzini',
  'Alberto Vismara',
  'Roberto Clapis',
] as const;

const GGJ17_URL = 'https://globalgamejam.org/2017/games/wavescape-0';
const ORIGINAL_REPO_URL = 'https://codeberg.org/silverweed/ggj17';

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

  @property({ attribute: false })
  endlessRecord: EndlessRecord = { bestDistance: 0, bestScore: 0 };

  @property({ type: Number })
  assistSpeed = 1.0;

  @state()
  private unlockAll = false;

  @state()
  private showCredits = false;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (this.showCredits) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.showCredits = false;
      }
      return;
    }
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
      padding: 16px;
      background: radial-gradient(
        circle at 50% 45%,
        rgba(14, 18, 38, 0.3),
        rgba(8, 10, 22, 0.82)
      );
      overflow-y: auto;
      touch-action: pan-y;
      -webkit-overflow-scrolling: touch;
    }

    .card {
      width: min(660px, 100%);
      padding: 24px 26px 20px;
      border-radius: 22px;
      background: rgba(10, 13, 24, 0.86);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.48);
      backdrop-filter: blur(16px);
      text-align: center;
      position: relative;
      animation: cardIn 260ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    @keyframes cardIn {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.985);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .chapters-bar {
      display: flex;
      justify-content: center;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }

    .chap-pill {
      cursor: pointer;
      padding: 4px 11px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(242, 246, 255, 0.72);
      font-family: inherit;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      transition: background 130ms ease, border-color 130ms ease, color 130ms ease;
    }

    .chap-pill:hover {
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
    }

    .chap-pill.active {
      background: rgba(59, 245, 208, 0.2);
      border-color: rgba(59, 245, 208, 0.75);
      color: #9bfce7;
    }

    .settings-btn,
    .credits-btn {
      position: absolute;
      top: 18px;
      cursor: pointer;
      padding: 6px 11px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.06);
      color: #f4f7fb;
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }

    .settings-btn {
      right: 18px;
    }

    .credits-btn {
      left: 18px;
    }

    .settings-btn:hover,
    .credits-btn:hover {
      background: rgba(87, 247, 255, 0.18);
      border-color: rgba(87, 247, 255, 0.55);
    }

    .eyebrow {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.24em;
      color: #3bf5d0;
      margin-bottom: 8px;
      text-transform: uppercase;
    }

    .wave-title {
      display: inline-flex;
      align-items: baseline;
      justify-content: center;
      gap: 4px;
      font-size: clamp(32px, 6vw, 48px);
      font-weight: 800;
      letter-spacing: 0.14em;
      margin-bottom: 6px;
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
      font-size: 12.5px;
      line-height: 1.45;
      color: rgba(242, 246, 255, 0.74);
      margin-bottom: 14px;
    }

    .carousel-row {
      display: flex;
      align-items: stretch;
      gap: 10px;
      margin-bottom: 10px;
    }

    .nav-btn {
      cursor: pointer;
      width: 36px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.06);
      color: #ffffff;
      font-size: 18px;
      font-weight: 700;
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
      padding: 14px 16px;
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
      margin-bottom: 5px;
    }

    .level-name {
      font-size: 15.5px;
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
      font-size: 12px;
      color: rgba(242, 246, 255, 0.76);
      line-height: 1.42;
      margin-bottom: 8px;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }

    .tag {
      font-size: 10px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 2px 7px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.08);
      color: rgba(242, 246, 255, 0.85);
    }

    .record-line {
      margin-top: 8px;
      font-size: 11px;
      color: #9bfce7;
      letter-spacing: 0.06em;
    }

    .dots {
      display: flex;
      justify-content: center;
      gap: 7px;
      margin-bottom: 14px;
    }

    .dot {
      cursor: pointer;
      width: 24px;
      height: 6px;
      border-radius: 999px;
      border: none;
      background: rgba(255, 255, 255, 0.18);
      transition: background 150ms ease, width 150ms ease;
    }

    .dot.active {
      width: 40px;
      background: linear-gradient(90deg, #3bf5d0, #57f7ff);
    }

    .controls-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px 12px;
      text-align: left;
      margin-bottom: 14px;
      font-size: 11px;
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
      font-size: 10px;
      color: #ffffff;
      white-space: nowrap;
    }

    .options-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 14px;
      padding: 8px 12px;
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
      padding: 12px 24px;
      border: none;
      border-radius: 12px;
      background: linear-gradient(135deg, #3bf5d0, #45b8ff);
      color: #08101c;
      font-family: inherit;
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      box-shadow: 0 10px 28px rgba(59, 245, 208, 0.3);
      margin-bottom: 10px;
    }

    .play-btn:hover {
      filter: brightness(1.06);
      transform: translateY(-1px);
    }

    .modes-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }

    .mode-btn {
      cursor: pointer;
      padding: 9px 10px;
      border-radius: 11px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.05);
      color: #f4f7fb;
      font-family: inherit;
      text-align: center;
      transition: background 120ms ease, border-color 120ms ease;
    }

    .mode-btn:hover {
      background: rgba(255, 255, 255, 0.13);
      border-color: rgba(87, 247, 255, 0.55);
    }

    .mode-title {
      display: block;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #ffffff;
    }

    .mode-sub {
      display: block;
      margin-top: 2px;
      font-size: 10px;
      color: rgba(242, 246, 255, 0.62);
    }

    .audio-note {
      margin-top: 10px;
      font-size: 10.5px;
      color: rgba(242, 246, 255, 0.52);
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 6px;
    }

    .footer-link {
      color: #6ff7e4;
      text-decoration: none;
      font-weight: 600;
      background: none;
      border: none;
      padding: 0;
      font-family: inherit;
      font-size: inherit;
      cursor: pointer;
    }

    .footer-link:hover {
      color: #ffffff;
      text-decoration: underline;
    }

    .credits-backdrop {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(6, 8, 18, 0.72);
      backdrop-filter: blur(8px);
    }

    .credits-modal {
      width: min(460px, 100%);
      padding: 24px 26px 22px;
      border-radius: 20px;
      background: rgba(12, 16, 30, 0.96);
      border: 1px solid rgba(87, 247, 255, 0.28);
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.62);
      text-align: center;
      animation: cardIn 200ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .credits-eyebrow {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #3bf5d0;
      margin-bottom: 6px;
    }

    .credits-title {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #ffffff;
      margin-bottom: 6px;
    }

    .credits-sub {
      font-size: 12px;
      line-height: 1.5;
      color: rgba(242, 246, 255, 0.72);
      margin-bottom: 16px;
    }

    .team-list {
      list-style: none;
      margin: 0 0 18px;
      padding: 12px 0;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .team-member {
      font-size: 13.5px;
      font-weight: 500;
      letter-spacing: 0.04em;
      color: rgba(244, 247, 251, 0.92);
    }

    .credits-links {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      margin-bottom: 16px;
    }

    .ext-link {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 8px 13px;
      border-radius: 10px;
      border: 1px solid rgba(59, 245, 208, 0.45);
      background: rgba(59, 245, 208, 0.12);
      color: #9bfce7;
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-decoration: none;
      transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
    }

    .ext-link:hover {
      background: rgba(59, 245, 208, 0.24);
      border-color: rgba(87, 247, 255, 0.8);
      color: #ffffff;
    }

    .ext-link.secondary {
      border-color: rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.05);
      color: rgba(242, 246, 255, 0.85);
    }

    .ext-link.secondary:hover {
      background: rgba(255, 255, 255, 0.14);
      border-color: rgba(255, 255, 255, 0.4);
      color: #ffffff;
    }

    .close-credits-btn {
      cursor: pointer;
      padding: 8px 20px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.07);
      color: #ffffff;
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .close-credits-btn:hover {
      background: rgba(255, 255, 255, 0.16);
    }

    @media (max-width: 600px), (max-height: 620px) {
      :host {
        align-items: flex-start;
        padding: max(12px, env(safe-area-inset-top))
          max(12px, env(safe-area-inset-right))
          max(16px, env(safe-area-inset-bottom))
          max(12px, env(safe-area-inset-left));
      }

      .card {
        padding: 46px 16px 16px;
        margin: auto 0;
      }

      .settings-btn,
      .credits-btn {
        top: 12px;
        padding: 5px 10px;
        font-size: 10px;
      }

      .settings-btn {
        right: 12px;
      }

      .credits-btn {
        left: 12px;
      }

      .controls-grid {
        grid-template-columns: 1fr;
        gap: 5px;
      }

      .modes-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
      }

      .mode-btn {
        padding: 8px 6px;
      }

      .mode-title {
        font-size: 10px;
      }

      .mode-sub {
        font-size: 9px;
      }
    }
  `;

  private emit(name: string, detail?: unknown): void {
    this.dispatchEvent(
      new CustomEvent(name, { detail, bubbles: true, composed: true }),
    );
  }

  private selectIndex(idx: number): void {
    const clamped = Math.max(0, Math.min(this.levels.length - 1, idx));
    this.emit('select-level', clamped);
  }

  private selectRelative(delta: number): void {
    this.selectIndex(this.selectedIndex + delta);
  }

  private onStart(): void {
    this.emit('start-level', { unlockAll: this.unlockAll });
  }

  override render() {
    const level = this.levels[this.selectedIndex];
    if (!level) return html``;

    const record = this.records[level.id];
    const stop0 = level.backgroundStops[0];
    const stopLast = level.backgroundStops[level.backgroundStops.length - 1];
    const swatchCss = `linear-gradient(90deg, ${hexColor(stop0.topColor)}, ${hexColor(stop0.bottomColor)}, ${hexColor(stopLast.bottomColor)})`;
    const numStr = String(level.index).padStart(2, '0');
    const todayKey = getTodayDateKey();
    const dailySub =
      this.endlessRecord.dailyDate === todayKey &&
      this.endlessRecord.dailyBestScore
        ? `Best: ${this.endlessRecord.dailyBestScore}`
        : todayKey;

    // Collect distinct chapters (by badge prefix) with first level index for quick chapter jump
    const chapters: Array<{ label: string; firstIdx: number }> = [];
    for (let i = 0; i < this.levels.length; i++) {
      const chap = this.levels[i].badge;
      if (!chapters.some((c) => c.label === chap)) {
        chapters.push({ label: chap, firstIdx: i });
      }
    }

    return html`
      <div class="card">
        <button
          class="credits-btn"
          @click=${() => {
            this.showCredits = true;
          }}
        >
          ✦ Credits
        </button>

        <button
          class="settings-btn"
          @click=${() => this.emit('open-settings')}
        >
          ⚙ Settings
        </button>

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
          Sculpt the wave—modulate frequency, amplitude, baseline, and waveform
          shape to pilot the electron through geometric circuits.
        </p>

        ${chapters.length > 1
          ? html`
              <div class="chapters-bar">
                ${chapters.map(
                  (c) => html`
                    <button
                      class="chap-pill ${level.badge === c.label ? 'active' : ''}"
                      @click=${() => this.selectIndex(c.firstIdx)}
                    >
                      ${c.label}
                    </button>
                  `,
                )}
              </div>
            `
          : null}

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
                    ${record.bestGhost ? ' • GHOST SAVED' : ''}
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
          ${typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(pointer: coarse)').matches
            ? html`
                <div class="ctrl-item">
                  <span class="kbd">Pinch ↔ / ↕</span><span>Freq / Amp</span>
                </div>
                <div class="ctrl-item">
                  <span class="kbd">Bottom-Right</span><span>Wave Shapes</span>
                </div>
                <div class="ctrl-item">
                  <span class="kbd">Bottom-Left</span><span>Focus / Flat / Boost / 180°</span>
                </div>
                <div class="ctrl-item">
                  <span class="kbd">Drag / Left Rail</span><span>Axis &amp; Duty / Harm</span>
                </div>
              `
            : html`
                <div class="ctrl-item">
                  <span class="kbd">A/D • W/S</span><span>Freq / Amp</span>
                </div>
                <div class="ctrl-item">
                  <span class="kbd">H J K L ;</span><span>Sine/Tri/Saw/Sqr/PWM</span>
                </div>
                <div class="ctrl-item">
                  <span class="kbd">F / SHIFT / B</span><span>Invert / Focus / Boost</span>
                </div>
                <div class="ctrl-item">
                  <span class="kbd">Q/E • C • Z/X</span><span>Axis / Flatline / Mod</span>
                </div>
              `}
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
                  @click=${() => this.emit('change-speed', spd)}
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

        <div class="modes-grid">
          <button
            class="mode-btn"
            @click=${() => this.emit('start-endless', { daily: false })}
          >
            <span class="mode-title">∞ Endless</span>
            <span class="mode-sub">
              ${this.endlessRecord.bestScore > 0
                ? `Best: ${this.endlessRecord.bestScore}`
                : 'Procedural Arcade'}
            </span>
          </button>

          <button
            class="mode-btn"
            @click=${() => this.emit('start-endless', { daily: true })}
          >
            <span class="mode-title">★ Daily Run</span>
            <span class="mode-sub">${dailySub}</span>
          </button>

          <button
            class="mode-btn"
            @click=${() => this.emit('open-editor')}
          >
            <span class="mode-title">✎ Level Editor</span>
            <span class="mode-sub">Build &amp; Share URLs</span>
          </button>
        </div>

        <div class="audio-note">
          <span>Original GGJ '17 by Prototo Team</span>
          <span>•</span>
          <a
            class="footer-link"
            href=${GGJ17_URL}
            target="_blank"
            rel="noopener noreferrer"
            >GGJ '17 Page ↗</a
          >
          <span>•</span>
          <button
            class="footer-link"
            @click=${() => {
              this.showCredits = true;
            }}
          >
            Credits
          </button>
        </div>
      </div>

      ${this.showCredits
        ? html`
            <div
              class="credits-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label="Original Development Team Credits"
              @click=${(e: Event) => {
                if (e.target === e.currentTarget) this.showCredits = false;
              }}
            >
              <div class="credits-modal">
                <div class="credits-eyebrow">Global Game Jam 2017</div>
                <h2 class="credits-title">Prototo Team</h2>
                <p class="credits-sub">
                  Original <em>Wavescape</em> created in 48 hours for GGJ '17
                  — local winner for the “Most Original Idea” award.
                </p>

                <ul class="team-list">
                  ${ORIGINAL_TEAM.map(
                    (name) => html`<li class="team-member">${name}</li>`,
                  )}
                </ul>

                <div class="credits-links">
                  <a
                    class="ext-link"
                    href=${GGJ17_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GGJ '17 Game Page ↗
                  </a>
                  <a
                    class="ext-link secondary"
                    href=${ORIGINAL_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Original Repo ↗
                  </a>
                </div>

                <button
                  class="close-credits-btn"
                  @click=${() => {
                    this.showCredits = false;
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          `
        : null}
    `;
  }
}
