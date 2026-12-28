import { LitElement, css, html } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import type { HudSnapshot, LevelRecord, WaveShape } from '../types.ts';
import { LEVELS } from '../levels/index.ts';
import { GameEngine } from '../engine/gameEngine.ts';
import { loadProgress, saveLevelCompletion } from '../engine/storage.ts';
import { PixiWaveRenderer } from '../render/pixiRenderer.ts';
import './wavescape-hud.ts';
import './wavescape-menu.ts';
import './wavescape-overlay.ts';

@customElement('wavescape-app')
export class WavescapeApp extends LitElement {
  @query('#stage-host')
  private stageHost!: HTMLDivElement;

  @state()
  private hud: HudSnapshot | null = null;

  @state()
  private selectedLevelIndex = 0;

  @state()
  private assistSpeed = 1.0;

  @state()
  private records: Record<string, LevelRecord> = loadProgress();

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
  `;

  override async firstUpdated(): Promise<void> {
    await this.renderer.mount(this.stageHost);
    this.engine.setCallbacks(
      (renderState) => this.renderer.render(renderState),
      (snapshot) => {
        this.hud = snapshot;
      },
      (result) => {
        this.records = saveLevelCompletion(
          result.levelId,
          result.elapsedSeconds,
          result.deaths,
          result.collected,
          result.totalCollectibles,
        );
      },
    );
    this.engine.startLoop();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine.stopLoop();
    this.renderer.destroy();
  }

  private onSelectLevel(index: number): void {
    this.selectedLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const lvl = LEVELS[this.selectedLevelIndex];
    this.engine.setLevelPreview(
      lvl,
      this.selectedLevelIndex < LEVELS.length - 1,
    );
  }

  private onChangeSpeed(speed: number): void {
    this.assistSpeed = speed;
    this.engine.setAssistSpeed(speed);
  }

  private onStartLevel(unlockAll: boolean): void {
    this.unlockAllLast = unlockAll;
    const lvl = LEVELS[this.selectedLevelIndex];
    this.engine.startLevel(
      lvl,
      this.selectedLevelIndex < LEVELS.length - 1,
      unlockAll,
      this.assistSpeed,
    );
  }

  private onNextLevel(): void {
    if (this.selectedLevelIndex < LEVELS.length - 1) {
      this.selectedLevelIndex += 1;
      const lvl = LEVELS[this.selectedLevelIndex];
      this.engine.startLevel(
        lvl,
        this.selectedLevelIndex < LEVELS.length - 1,
        this.unlockAllLast,
        this.assistSpeed,
      );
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

      <wavescape-hud
        .snapshot=${this.hud}
        @select-shape=${(e: CustomEvent<WaveShape>) =>
          this.engine.selectShapeFromUI(e.detail)}
        @phase-invert=${() => this.engine.triggerPhaseInvertFromUI()}
        @toggle-pause=${() =>
          this.engine.setPaused(this.hud?.screen !== 'paused')}
        @toggle-mute=${() => this.engine.toggleMute()}
      ></wavescape-hud>

      ${screen === 'menu'
        ? html`
            <wavescape-menu
              .levels=${LEVELS}
              .selectedIndex=${this.selectedLevelIndex}
              .records=${this.records}
              .assistSpeed=${this.assistSpeed}
              @select-level=${(e: CustomEvent<number>) =>
                this.onSelectLevel(e.detail)}
              @change-speed=${(e: CustomEvent<number>) =>
                this.onChangeSpeed(e.detail)}
              @start-level=${(e: CustomEvent<{ unlockAll: boolean }>) =>
                this.onStartLevel(e.detail.unlockAll)}
            ></wavescape-menu>
          `
        : null}
      ${screen === 'paused' || screen === 'complete'
        ? html`
            <wavescape-overlay
              .snapshot=${this.hud}
              @resume=${() => this.engine.setPaused(false)}
              @restart=${() => this.engine.restartFromStart()}
              @next-level=${() => this.onNextLevel()}
              @change-speed=${(e: CustomEvent<number>) =>
                this.onChangeSpeed(e.detail)}
              @menu=${() => this.engine.returnToMenu()}
            ></wavescape-overlay>
          `
        : null}
    `;
  }
}
