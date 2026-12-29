import { LitElement, css, html } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import type {
  EndlessRecord,
  HudSnapshot,
  LevelDef,
  LevelRecord,
  UserSettings,
  WaveShape,
} from '../types.ts';
import { LEVELS, decodeCustomLevel } from '../levels/index.ts';
import { createEndlessLevelDef } from '../levels/endlessGenerator.ts';
import { GameEngine } from '../engine/gameEngine.ts';
import {
  loadEndlessRecord,
  loadProgress,
  loadSettings,
  saveEndlessRun,
  saveLevelCompletion,
  saveSettings,
} from '../engine/storage.ts';
import { PixiWaveRenderer } from '../render/pixiRenderer.ts';
import { createStarterCustomLevel } from './wavescape-editor.ts';
import './wavescape-hud.ts';
import './wavescape-menu.ts';
import './wavescape-overlay.ts';
import './wavescape-settings.ts';
import './wavescape-editor.ts';

@customElement('wavescape-app')
export class WavescapeApp extends LitElement {
  @query('#stage-host')
  private stageHost!: HTMLDivElement;

  @state()
  private hud: HudSnapshot | null = null;

  @state()
  private selectedLevelIndex = 0;

  @state()
  private settings: UserSettings = loadSettings();

  @state()
  private records: Record<string, LevelRecord> = loadProgress();

  @state()
  private endlessRecord: EndlessRecord = loadEndlessRecord();

  @state()
  private showSettings = false;

  @state()
  private showRestartConfirm = false;

  @state()
  private customLevel: LevelDef = createStarterCustomLevel();

  private restartConfirmFromPaused = false;
  private unlockAllLast = false;
  private engine = new GameEngine(LEVELS[0], LEVELS.length > 1);
  private renderer = new PixiWaveRenderer();

  private pointerActive = false;
  private pointerOriginX = 0;
  private pointerOriginY = 0;

  static override styles = css`
    :host {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }

    #stage-host {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }

    .confirm-backdrop {
      position: fixed;
      inset: 0;
      z-index: 45;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(6, 9, 20, 0.74);
      backdrop-filter: blur(10px);
    }

    .confirm-dialog {
      width: min(390px, 100%);
      padding: 26px 26px 22px;
      border-radius: 20px;
      background: rgba(11, 15, 28, 0.96);
      border: 1px solid rgba(255, 255, 255, 0.18);
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
      text-align: center;
      color: #f4f7fb;
    }

    .confirm-kicker {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #ff7a90;
      margin-bottom: 6px;
    }

    .confirm-title {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      margin-bottom: 10px;
    }

    .confirm-text {
      font-size: 13px;
      line-height: 1.5;
      color: rgba(242, 246, 255, 0.74);
      margin-bottom: 20px;
    }

    .confirm-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .confirm-btn {
      cursor: pointer;
      padding: 11px 16px;
      border-radius: 12px;
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      transition: transform 110ms ease, filter 110ms ease, background 120ms ease;
    }

    .confirm-cancel {
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.06);
      color: #f2f6ff;
    }

    .confirm-cancel:hover {
      background: rgba(255, 255, 255, 0.15);
    }

    .confirm-restart {
      border: none;
      background: linear-gradient(135deg, #ff5d7a, #ff8764);
      color: #16070d;
    }

    .confirm-restart:hover {
      transform: translateY(-1px);
      filter: brightness(1.06);
    }

    .confirm-hint {
      margin-top: 12px;
      font-size: 10.5px;
      letter-spacing: 0.08em;
      color: rgba(242, 246, 255, 0.45);
    }
  `;

  override async firstUpdated(): Promise<void> {
    await this.renderer.mount(this.stageHost);
    this.engine.applySettings(this.settings);
    this.engine.setCallbacks(
      (renderState) => this.renderer.render(renderState),
      (snapshot) => {
        this.hud = snapshot;
      },
      (result) => {
        if (result.isEndless) {
          this.endlessRecord = saveEndlessRun(
            result.endlessDistance,
            result.endlessScore,
            result.dailyDate,
          );
        } else if (!result.levelId.startsWith('custom-')) {
          this.records = saveLevelCompletion(
            result.levelId,
            result.elapsedSeconds,
            result.deaths,
            result.collected,
            result.totalCollectibles,
            result.ghostTrace,
          );
        }
      },
      () => this.requestRestartConfirmation(),
    );
    this.engine.startLoop();

    // Auto-load shared custom level if present in URL hash (`#custom=...`)
    if (window.location.hash.startsWith('#custom=')) {
      const encoded = window.location.hash.slice('#custom='.length);
      const decoded = decodeCustomLevel(encoded);
      if (decoded) {
        this.customLevel = decoded;
        this.engine.enterEditorScreen();
      }
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this.onConfirmKeyDown, true);
    this.engine.stopLoop();
    this.renderer.destroy();
  }

  private readonly onConfirmKeyDown = (e: KeyboardEvent): void => {
    if (!this.showRestartConfirm) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.cancelRestartConfirmation();
    } else if (e.code === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      this.confirmRestart();
    }
  };

  private requestRestartConfirmation(): void {
    if (this.showSettings || this.showRestartConfirm) return;
    const screen = this.hud?.screen;
    if (screen !== 'playing' && screen !== 'paused') return;

    this.restartConfirmFromPaused = screen === 'paused';
    if (screen === 'playing') {
      this.engine.setPaused(true);
    }
    this.engine.input.setCaptureSuppressed(true);
    this.showRestartConfirm = true;
    window.addEventListener('keydown', this.onConfirmKeyDown, true);
  }

  private cancelRestartConfirmation(): void {
    window.removeEventListener('keydown', this.onConfirmKeyDown, true);
    this.showRestartConfirm = false;
    this.engine.input.setCaptureSuppressed(false);
    if (!this.restartConfirmFromPaused) {
      this.engine.setPaused(false);
    }
  }

  private confirmRestart(): void {
    window.removeEventListener('keydown', this.onConfirmKeyDown, true);
    this.showRestartConfirm = false;
    this.engine.input.setCaptureSuppressed(false);
    this.engine.restartFromStart();
  }

  private onSelectLevel(index: number): void {
    this.selectedLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const lvl = LEVELS[this.selectedLevelIndex];
    this.engine.setLevelPreview(
      lvl,
      this.selectedLevelIndex < LEVELS.length - 1,
    );
  }

  private onUpdateSettings(next: UserSettings): void {
    this.settings = next;
    saveSettings(next);
    this.engine.applySettings(next);
  }

  private onChangeSpeed(speed: number): void {
    this.onUpdateSettings({ ...this.settings, assistSpeed: speed });
  }

  private onStartLevel(unlockAll: boolean): void {
    this.unlockAllLast = unlockAll;
    const lvl = LEVELS[this.selectedLevelIndex];
    const pbGhost = this.records[lvl.id]?.bestGhost;
    this.engine.startLevel(lvl, {
      hasNextLevel: this.selectedLevelIndex < LEVELS.length - 1,
      unlockAll,
      playbackGhost: pbGhost,
    });
  }

  private onStartEndless(daily: boolean): void {
    const { level, seed } = createEndlessLevelDef(daily);
    this.engine.startLevel(level, {
      hasNextLevel: false,
      unlockAll: true,
      endlessSeed: seed,
    });
  }

  private onPlaytestCustom(level: LevelDef): void {
    this.customLevel = level;
    this.engine.startLevel(level, {
      hasNextLevel: false,
      unlockAll: true,
      isCustomPlaytest: true,
    });
  }

  private onNextLevel(): void {
    if (this.selectedLevelIndex < LEVELS.length - 1) {
      this.selectedLevelIndex += 1;
      const lvl = LEVELS[this.selectedLevelIndex];
      const pbGhost = this.records[lvl.id]?.bestGhost;
      this.engine.startLevel(lvl, {
        hasNextLevel: this.selectedLevelIndex < LEVELS.length - 1,
        unlockAll: this.unlockAllLast,
        playbackGhost: pbGhost,
      });
    } else {
      this.engine.returnToMenu();
    }
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.hud?.screen !== 'playing') return;
    this.pointerActive = true;
    this.pointerOriginX = e.clientX;
    this.pointerOriginY = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.pointerActive || this.hud?.screen !== 'playing') return;
    const dx = (e.clientX - this.pointerOriginX) / 80;
    const dy = (this.pointerOriginY - e.clientY) / 80;
    this.engine.input.setPointerAxes(
      Math.max(-1, Math.min(1, dy)),
      Math.max(-1, Math.min(1, dx)),
    );
  }

  private onPointerUp(): void {
    this.pointerActive = false;
    this.engine.input.setPointerAxes(0, 0);
  }

  override render() {
    const screen = this.hud?.screen ?? 'menu';

    return html`
      <div
        id="stage-host"
        @pointerdown=${this.onPointerDown}
        @pointermove=${this.onPointerMove}
        @pointerup=${this.onPointerUp}
        @pointercancel=${this.onPointerUp}
      ></div>

      ${screen !== 'editor'
        ? html`
            <wavescape-hud
              .snapshot=${this.hud}
              @select-shape=${(e: CustomEvent<WaveShape>) =>
                this.engine.selectShapeFromUI(e.detail)}
              @phase-invert=${() => this.engine.triggerPhaseInvertFromUI()}
              @toggle-pause=${() =>
                this.engine.setPaused(this.hud?.screen !== 'paused')}
              @toggle-mute=${() => this.engine.toggleMute()}
            ></wavescape-hud>
          `
        : null}

      ${screen === 'menu'
        ? html`
            <wavescape-menu
              .levels=${LEVELS}
              .selectedIndex=${this.selectedLevelIndex}
              .records=${this.records}
              .endlessRecord=${this.endlessRecord}
              .assistSpeed=${this.settings.assistSpeed}
              @select-level=${(e: CustomEvent<number>) =>
                this.onSelectLevel(e.detail)}
              @change-speed=${(e: CustomEvent<number>) =>
                this.onChangeSpeed(e.detail)}
              @start-level=${(e: CustomEvent<{ unlockAll: boolean }>) =>
                this.onStartLevel(e.detail.unlockAll)}
              @start-endless=${(e: CustomEvent<{ daily: boolean }>) =>
                this.onStartEndless(e.detail.daily)}
              @open-editor=${() => this.engine.enterEditorScreen()}
              @open-settings=${() => {
                this.showSettings = true;
              }}
            ></wavescape-menu>
          `
        : null}

      ${screen === 'editor'
        ? html`
            <wavescape-editor
              .level=${this.customLevel}
              @level-change=${(e: CustomEvent<LevelDef>) => {
                this.customLevel = e.detail;
              }}
              @playtest-level=${(e: CustomEvent<LevelDef>) =>
                this.onPlaytestCustom(e.detail)}
              @close=${() => this.engine.returnToMenu()}
            ></wavescape-editor>
          `
        : null}

      ${(screen === 'paused' || screen === 'complete') && !this.showRestartConfirm
        ? html`
            <wavescape-overlay
              .snapshot=${this.hud}
              @resume=${() => this.engine.setPaused(false)}
              @restart=${() => {
                if (screen === 'paused') {
                  this.requestRestartConfirmation();
                } else {
                  this.engine.restartFromStart();
                }
              }}
              @next-level=${() => this.onNextLevel()}
              @back-to-editor=${() => this.engine.enterEditorScreen()}
              @open-settings=${() => {
                this.showSettings = true;
              }}
              @change-speed=${(e: CustomEvent<number>) =>
                this.onChangeSpeed(e.detail)}
              @menu=${() => this.engine.returnToMenu()}
            ></wavescape-overlay>
          `
        : null}

      ${this.showRestartConfirm
        ? html`
            <div
              class="confirm-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label="Confirm Restart"
              @click=${(e: Event) => {
                if (e.target === e.currentTarget) {
                  this.cancelRestartConfirmation();
                }
              }}
            >
              <div class="confirm-dialog">
                <div class="confirm-kicker">Confirm Action</div>
                <h2 class="confirm-title">
                  ${this.hud?.isEndless ? 'Restart Run?' : 'Restart Level?'}
                </h2>
                <p class="confirm-text">
                  ${this.hud?.isEndless
                    ? 'Start a fresh run from the beginning? Your current score and distance will be reset.'
                    : 'Restart from the beginning? Current checkpoint progress in this run will be lost.'}
                </p>
                <div class="confirm-actions">
                  <button
                    class="confirm-btn confirm-cancel"
                    @click=${() => this.cancelRestartConfirmation()}
                  >
                    Cancel
                  </button>
                  <button
                    class="confirm-btn confirm-restart"
                    @click=${() => this.confirmRestart()}
                  >
                    Restart
                  </button>
                </div>
                <div class="confirm-hint">Enter to restart • Esc to cancel</div>
              </div>
            </div>
          `
        : null}

      ${this.showSettings
        ? html`
            <wavescape-settings
              .settings=${this.settings}
              @update-settings=${(e: CustomEvent<UserSettings>) =>
                this.onUpdateSettings(e.detail)}
              @rebind-state=${(e: CustomEvent<boolean>) =>
                this.engine.input.setCaptureSuppressed(e.detail)}
              @close=${() => {
                this.engine.input.setCaptureSuppressed(false);
                this.showSettings = false;
              }}
            ></wavescape-settings>
          `
        : null}
    `;
  }
}
