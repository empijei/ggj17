import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { KeyBindings, UserSettings } from '../types.ts';
import { DEFAULT_KEY_BINDINGS, formatKeyCode } from '../engine/storage.ts';

const BINDING_ROWS: Array<{ key: keyof KeyBindings; label: string }> = [
  { key: 'ampUp', label: 'Amplitude Up' },
  { key: 'ampDown', label: 'Amplitude Down' },
  { key: 'freqLeft', label: 'Freq Compress' },
  { key: 'freqRight', label: 'Freq Stretch' },
  { key: 'shapeSine', label: 'Wave: Sine' },
  { key: 'shapeTriangle', label: 'Wave: Triangle' },
  { key: 'shapeSaw', label: 'Wave: Sawtooth' },
  { key: 'shapeSquare', label: 'Wave: Square' },
  { key: 'shapePulse', label: 'Wave: Pulse PWM' },
  { key: 'phaseInvert', label: '180° Phase Invert' },
  { key: 'focus', label: 'Focus Slow-Mo' },
  { key: 'baselineDown', label: 'Baseline Down' },
  { key: 'baselineUp', label: 'Baseline Up' },
  { key: 'modDown', label: 'PWM / Harm −' },
  { key: 'modUp', label: 'PWM / Harm +' },
  { key: 'flatline', label: 'Flatline Beam' },
  { key: 'overclock', label: 'Overclock Boost' },
  { key: 'pause', label: 'Pause' },
  { key: 'restart', label: 'Quick Restart' },
];

@customElement('wavescape-settings')
export class WavescapeSettings extends LitElement {
  @property({ attribute: false })
  settings!: UserSettings;

  @state()
  private capturingKey: keyof KeyBindings | null = null;

  private readonly onCaptureKeyDown = (e: KeyboardEvent): void => {
    if (!this.capturingKey) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.code !== 'Escape') {
      const nextBindings: KeyBindings = {
        ...this.settings.keyBindings,
        [this.capturingKey]: e.code,
      };
      this.updateField('keyBindings', nextBindings);
    }
    this.setCapturing(null);
  };

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.setCapturing(null);
  }

  private setCapturing(field: keyof KeyBindings | null): void {
    if (this.capturingKey && !field) {
      window.removeEventListener('keydown', this.onCaptureKeyDown, true);
    } else if (!this.capturingKey && field) {
      window.addEventListener('keydown', this.onCaptureKeyDown, true);
    }
    this.capturingKey = field;
    this.dispatchEvent(
      new CustomEvent<boolean>('rebind-state', {
        detail: Boolean(field),
        bubbles: true,
        composed: true,
      }),
    );
  }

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
      width: min(540px, 100%);
      max-height: 90vh;
      overflow-y: auto;
      touch-action: pan-y;
      -webkit-overflow-scrolling: touch;
      padding: 26px 24px;
      border-radius: 20px;
      background: rgba(11, 15, 28, 0.95);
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

    .section-head-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }

    .reset-btn {
      cursor: pointer;
      padding: 4px 10px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.06);
      color: #f4f7fb;
      font-family: inherit;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .reset-btn:hover {
      background: rgba(255, 255, 255, 0.15);
    }

    .bindings-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px 12px;
    }

    .bind-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 11.5px;
      color: rgba(242, 246, 255, 0.82);
    }

    .bind-btn {
      cursor: pointer;
      min-width: 64px;
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.07);
      color: #ffffff;
      font-family: inherit;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-align: center;
    }

    .bind-btn.capturing {
      background: rgba(87, 247, 255, 0.28);
      border-color: #57f7ff;
      color: #57f7ff;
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

    @media (max-width: 520px) {
      .panel {
        padding: 20px 16px;
      }

      .bindings-grid {
        grid-template-columns: 1fr;
      }

      .slider-row {
        grid-template-columns: 82px 1fr 38px;
      }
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
          <label class="toggle">
            <span>Show FPS Performance Counter</span>
            <input
              type="checkbox"
              .checked=${s.showPerfHud}
              @change=${(e: Event) =>
                this.updateField(
                  'showPerfHud',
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

        <div class="section">
          <div class="section-title">Gamepad Axis Inversion</div>
          <label class="toggle">
            <span>Invert Gamepad Amplitude (Vertical Stick)</span>
            <input
              type="checkbox"
              .checked=${s.invertGamepadAmp}
              @change=${(e: Event) =>
                this.updateField(
                  'invertGamepadAmp',
                  (e.target as HTMLInputElement).checked,
                )}
            />
          </label>
          <label class="toggle">
            <span>Invert Gamepad Frequency (Horizontal Stick)</span>
            <input
              type="checkbox"
              .checked=${s.invertGamepadFreq}
              @change=${(e: Event) =>
                this.updateField(
                  'invertGamepadFreq',
                  (e.target as HTMLInputElement).checked,
                )}
            />
          </label>
        </div>

        <div class="section">
          <div class="section-head-row">
            <div class="section-title" style="margin-bottom:0">
              Keyboard Controls (Click to Rebind)
            </div>
            <button
              class="reset-btn"
              @click=${() =>
                this.updateField('keyBindings', { ...DEFAULT_KEY_BINDINGS })}
            >
              Reset Defaults
            </button>
          </div>
          <div class="bindings-grid">
            ${BINDING_ROWS.map((row) => {
              const isCap = this.capturingKey === row.key;
              return html`
                <div class="bind-row">
                  <span>${row.label}</span>
                  <button
                    class="bind-btn ${isCap ? 'capturing' : ''}"
                    @click=${() => this.setCapturing(isCap ? null : row.key)}
                  >
                    ${isCap
                      ? 'PRESS KEY…'
                      : formatKeyCode(s.keyBindings[row.key])}
                  </button>
                </div>
              `;
            })}
          </div>
        </div>

        <button class="done-btn" @click=${this.close}>Save &amp; Close</button>
      </div>
    `;
  }
}
