import { LitElement, css, html } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import type { HudSnapshot, WaveShape } from '../types.ts';
import { LEVEL_1_FREQUENCY } from '../levels/level1Frequency.ts';
import { GameEngine } from '../engine/gameEngine.ts';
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

  private engine = new GameEngine(LEVEL_1_FREQUENCY);
  private renderer = new PixiWaveRenderer();

  // Optional pointer/touch drag pad for modulating amplitude & frequency directly on canvas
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
    );
    this.engine.startLoop();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine.stopLoop();
    this.renderer.destroy();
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
        @toggle-pause=${() =>
          this.engine.setPaused(this.hud?.screen !== 'paused')}
        @toggle-mute=${() => this.engine.toggleMute()}
      ></wavescape-hud>

      ${screen === 'menu'
        ? html`
            <wavescape-menu
              @start-level=${(e: CustomEvent<{ unlockAll: boolean }>) =>
                this.engine.startLevel(e.detail.unlockAll)}
            ></wavescape-menu>
          `
        : null}
      ${screen === 'paused' || screen === 'complete'
        ? html`
            <wavescape-overlay
              .snapshot=${this.hud}
              @resume=${() => this.engine.setPaused(false)}
              @restart=${() => this.engine.restartFromStart()}
              @menu=${() => this.engine.returnToMenu()}
            ></wavescape-overlay>
          `
        : null}
    `;
  }
}
