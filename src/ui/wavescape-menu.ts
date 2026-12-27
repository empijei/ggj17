import { LitElement, css, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';

const TITLE_LETTERS = 'WAVESCAPE'.split('');

@customElement('wavescape-menu')
export class WavescapeMenu extends LitElement {
  @state()
  private unlockAll = false;

  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: radial-gradient(
        circle at 50% 45%,
        rgba(14, 18, 38, 0.35),
        rgba(8, 10, 22, 0.78)
      );
    }

    .card {
      width: min(560px, 100%);
      padding: 36px 34px 30px;
      border-radius: 22px;
      background: rgba(10, 13, 24, 0.78);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(16px);
      text-align: center;
    }

    .eyebrow {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.24em;
      color: #3bf5d0;
      margin-bottom: 14px;
      text-transform: uppercase;
    }

    .wave-title {
      display: inline-flex;
      align-items: baseline;
      justify-content: center;
      gap: 4px;
      font-size: clamp(36px, 7vw, 56px);
      font-weight: 800;
      letter-spacing: 0.14em;
      margin-bottom: 12px;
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
        transform: translateY(-6px);
      }
      50% {
        transform: translateY(6px);
      }
    }

    .tagline {
      font-size: 14px;
      line-height: 1.55;
      color: rgba(242, 246, 255, 0.78);
      margin-bottom: 24px;
    }

    .level-box {
      text-align: left;
      padding: 16px 18px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(87, 247, 255, 0.28);
      margin-bottom: 20px;
    }

    .level-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }

    .level-name {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #ffffff;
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

    .level-desc {
      font-size: 13px;
      color: rgba(242, 246, 255, 0.74);
      line-height: 1.45;
    }

    .controls-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 14px;
      text-align: left;
      margin-bottom: 22px;
      font-size: 12px;
      color: rgba(242, 246, 255, 0.8);
    }

    .ctrl-item {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .kbd {
      padding: 2px 7px;
      border-radius: 5px;
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.16);
      font-weight: 700;
      font-size: 11px;
      color: #ffffff;
      white-space: nowrap;
    }

    .toggle-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-bottom: 20px;
      font-size: 12px;
      color: rgba(242, 246, 255, 0.75);
      cursor: pointer;
    }

    .toggle-row input {
      accent-color: #3bf5d0;
      width: 15px;
      height: 15px;
      cursor: pointer;
    }

    .play-btn {
      cursor: pointer;
      width: 100%;
      padding: 14px 24px;
      border: none;
      border-radius: 12px;
      background: linear-gradient(135deg, #3bf5d0, #45b8ff);
      color: #08101c;
      font-family: inherit;
      font-size: 15px;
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
      margin-top: 12px;
      font-size: 11px;
      color: rgba(242, 246, 255, 0.52);
      letter-spacing: 0.06em;
    }
  `;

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
          guide the electron through the circuit. Square-wave edges
          phase-teleport across center barriers.
        </p>

        <div class="level-box">
          <div class="level-header">
            <span class="level-name">01 // FREQUENCY</span>
            <span class="level-badge">TUTORIAL</span>
          </div>
          <div class="level-desc">
            A calm introduction to sculpting the wave: weave through wide
            circuit pillars, tune amplitude for corridors, and phase-teleport
            across cyan rails with Square wave.
          </div>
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
            <span class="kbd">SPACE / R</span><span>Pause / Quick Restart</span>
          </div>
        </div>

        <label class="toggle-row">
          <input
            type="checkbox"
            .checked=${this.unlockAll}
            @change=${(e: Event) => {
              this.unlockAll = (e.target as HTMLInputElement).checked;
            }}
          />
          <span>Unlock all wave controls from the start (Sandbox mode)</span>
        </label>

        <button class="play-btn" @click=${this.onStart}>
          Launch Level 01
        </button>

        <div class="audio-note">
          Procedural wave-reactive Web Audio synth • Keyboard &amp; Gamepad supported
        </div>
      </div>
    `;
  }
}
