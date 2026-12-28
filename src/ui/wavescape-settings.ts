import { LitElement, css, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { UserSettings } from '../types.ts';

@customElement('wavescape-settings')
export class WavescapeSettings extends LitElement {
  @property({ attribute: false })
  settings!: UserSettings;

  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(6, 9, 20, 0.72);
      backdrop-filter: blur(10px);
    }

    .panel {
      width: min(460px, 100%);
      padding: 28px 26px;
      border-radius: 20px;
      background: rgba(11, 15, 28, 0.94);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
      color: #f4f7fb;
    }

    .head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
    }

    h2 {
      font-size: 20px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }

    .close-btn {
      cursor: pointer;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.06);
      color: #ffffff;
      font-size: 16px;
    }

    .section {
      margin-bottom: 18px;
      padding-bottom: 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .section-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: #57f7ff;
      text-transform: uppercase;
      margin-bottom: 12px;
    }

    .slider-row {
      display: grid;
      grid-template-columns: 95px 1fr 42px;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
      font-size: 12.5px;
      color: rgba(242, 246, 255, 0.85);
    }

    input[type='range'] {
      accent-color: #3bf5d0;
      cursor: pointer;
    }

    .val {
      text-align: right;
      font-variant-numeric: tabular-nums;
      font-size: 12px;
      color: rgba(242, 246, 255, 0.72);
    }

    .toggle {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 10px;
      font-size: 13px;
      cursor: pointer;
    }

    .toggle input {
      accent-color: #3bf5d0;
      width: 16px;
      height: 16px;
      cursor: pointer;
    }

    .speed-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 13px;
    }

    .pills {
      display: flex;
      gap: 6px;
    }

    .pill {
      cursor: pointer;
      padding: 5px 11px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.05);
      color: #f4f7fb;
      font-family: inherit;
      font-size: 12px;
      font-weight: 700;
    }

    .pill.active {
      background: rgba(87, 247, 255, 0.24);
      border-color: #57f7ff;
    }

    .done-btn {
      cursor: pointer;
      width: 100%;
      padding: 12px;
      border: none;
      border-radius: 11px;
      background: linear-gradient(135deg, #3bf5d0, #45b8ff);
      color: #08101c;
      font-family: inherit;
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }
  `;

  private updateField<K extends keyof UserSettings>(
    key: K,
    value: UserSettings[K],
  ): void {
    const next: UserSettings = { ...this.settings, [key]: value };
    this.dispatchEvent(
      new CustomEvent<UserSettings>('update-settings', {
        detail: next,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  override render() {
    const s = this.settings;
    if (!s) return html``;

    return html`
      <div class="panel">
        <div class="head">
          <h2>Settings &amp; Accessibility</h2>
          <button class="close-btn" @click=${this.close}>×</button>
        </div>

        <div class="section">
          <div class="section-title">Procedural Audio Mixer</div>
          <div class="slider-row">
            <span>Master</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              .value=${String(s.masterVolume)}
              @input=${(e: Event) =>
                this.updateField(
                  'masterVolume',
                  Number((e.target as HTMLInputElement).value),
                )}
            />
            <span class="val">${Math.round(s.masterVolume * 100)}%</span>
          </div>
          <div class="slider-row">
            <span>Music Synth</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              .value=${String(s.musicVolume)}
              @input=${(e: Event) =>
                this.updateField(
                  'musicVolume',
                  Number((e.target as HTMLInputElement).value),
                )}
            />
            <span class="val">${Math.round(s.musicVolume * 100)}%</span>
          </div>
          <div class="slider-row">
            <span>SFX</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              .value=${String(s.sfxVolume)}
              @input=${(e: Event) =>
                this.updateField(
                  'sfxVolume',
                  Number((e.target as HTMLInputElement).value),
                )}
            />
            <span class="val">${Math.round(s.sfxVolume * 100)}%</span>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Gameplay &amp; Comfort</div>
          <label class="toggle">
            <span>Show Personal-Best Ghost Particle</span>
            <input
              type="checkbox"
              .checked=${s.showGhost}
              @change=${(e: Event) =>
                this.updateField(
                  'showGhost',
                  (e.target as HTMLInputElement).checked,
                )}
            />
          </label>
          <label class="toggle">
            <span>Reduced Motion (No Screen Shake / Flash)</span>
            <input
              type="checkbox"
              .checked=${s.reducedMotion}
              @change=${(e: Event) =>
                this.updateField(
                  'reducedMotion',
                  (e.target as HTMLInputElement).checked,
                )}
            />
          </label>
          <div class="speed-row">
            <span>Global Speed Assist</span>
            <div class="pills">
              ${[0.75, 1.0, 1.25].map(
                (spd) => html`
                  <button
                    class="pill ${Math.abs(s.assistSpeed - spd) < 0.01 ? 'active' : ''}"
                    @click=${() => this.updateField('assistSpeed', spd)}
                  >
                    ${spd}×
                  </button>
                `,
              )}
            </div>
          </div>
        </div>

        <button class="done-btn" @click=${this.close}>Save &amp; Close</button>
      </div>
    `;
  }
}
