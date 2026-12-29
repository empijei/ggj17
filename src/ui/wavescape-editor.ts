import { LitElement, css, html, svg } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { LevelDef, ObstacleDef, WaveShape } from '../types.ts';
import { ALL_WAVE_SHAPES } from '../types.ts';
import { evaluateUnitWave } from '../wave/waveMath.ts';
import {
  encodeCustomLevel,
  validateLevelDef,
} from '../levels/index.ts';

type EditorTool =
  | 'pillar'
  | 'core'
  | 'blade'
  | 'teleport-rail'
  | 'phase-gate'
  | 'shatter-wall'
  | 'pulsing-laser'
  | 'warp-portal'
  | 'collectible'
  | 'shield'
  | 'checkpoint'
  | 'erase';

export function createStarterCustomLevel(): LevelDef {
  return {
    id: 'custom-level',
    index: 0,
    name: 'CUSTOM CIRCUIT',
    badge: 'CUSTOM',
    subtitle: 'CUSTOM LEVEL — BUILT IN EDITOR',
    description: 'User-crafted Wavescape level.',
    mechanicsTags: ['Custom'],
    length: 140,
    bpm: 118,
    musicTheme: 'neon-shapes',
    initialWave: {
      shape: 'sine',
      amplitude: 2.2,
      frequency: 0.8,
      speed: 3.4,
      offset: 0,
      phaseRad: 0,
      baselineY: 0,
    },
    limits: {
      minAmplitude: 0.25,
      maxAmplitude: 3.85,
      minFrequency: 0.34,
      maxFrequency: 2.1,
    },
    initialPermissions: {
      amplitude: true,
      frequency: true,
      shapes: [...ALL_WAVE_SHAPES],
      focus: true,
      phaseInvert: true,
      baselineShift: true,
      flatline: true,
      overclock: true,
      harmonicBlend: true,
    },
    backgroundStops: [
      { t: 0.0, topColor: 0x1e1a4a, bottomColor: 0x265d78 },
      { t: 0.5, topColor: 0x3b185f, bottomColor: 0x1a7870 },
      { t: 1.0, topColor: 0x122645, bottomColor: 0x28998c },
    ],
    obstacles: [
      {
        id: 'ed-o1',
        kind: 'rect',
        x: 22,
        y: 3.0,
        width: 1.35,
        height: 5.0,
        accentColor: 0xff3b9a,
        style: 'circuit-pillar',
      },
      {
        id: 'ed-o2',
        kind: 'rect',
        x: 34,
        y: -3.0,
        width: 1.35,
        height: 5.0,
        accentColor: 0x3bf5d0,
        style: 'circuit-pillar',
      },
      {
        id: 'ed-o3',
        kind: 'rect',
        x: 54,
        y: 0,
        width: 14,
        height: 1.15,
        accentColor: 0x45f3ff,
        style: 'laser-bar',
        teleportHint: true,
      },
      {
        id: 'ed-o4',
        kind: 'rect',
        x: 78,
        y: 0,
        width: 1.05,
        height: 9.4,
        requiredShape: 'triangle',
        style: 'phase-gate',
      },
      {
        id: 'ed-o5',
        kind: 'rect',
        x: 96,
        y: 0,
        width: 1.15,
        height: 9.2,
        shatterable: true,
        accentColor: 0xff9f1c,
        style: 'shatter-wall',
      },
    ],
    switches: [],
    zones: [],
    powerups: [{ id: 'ed-p1', kind: 'shield', x: 44, y: 0 }],
    collectibles: [
      { id: 'ed-c1', x: 22, y: -2.1 },
      { id: 'ed-c2', x: 34, y: 2.1 },
      { id: 'ed-c3', x: 78, y: 0 },
    ],
    checkpoints: [{ id: 'ed-cp1', x: 66, label: 'CHECKPOINT 01' }],
    activators: [],
    tutorials: [],
  };
}

@customElement('wavescape-editor')
export class WavescapeEditor extends LitElement {
  @property({ attribute: false })
  level: LevelDef = createStarterCustomLevel();

  @state()
  private tool: EditorTool = 'pillar';

  @state()
  private gateShape: WaveShape = 'square';

  @state()
  private viewX = 0;

  @state()
  private showWaveOverlay = true;

  @state()
  private overlayAmp = 2.2;

  @state()
  private overlayFreq = 0.8;

  @state()
  private overlayShape: WaveShape = 'sine';

  @state()
  private statusMsg = 'Click the timeline to place items. Toggle the Wave Overlay to check gaps!';

  private nextId = 100;

  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: 30;
      display: flex;
      flex-direction: column;
      background: #0c1020;
      color: #f4f7fb;
      padding: 14px 18px;
      gap: 10px;
    }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .title-group {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .name-input {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 8px;
      color: #ffffff;
      font-family: inherit;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.1em;
      padding: 6px 10px;
      width: 200px;
      text-transform: uppercase;
    }

    .btn-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    button {
      cursor: pointer;
      padding: 7px 12px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.07);
      color: #f4f7fb;
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    button:hover {
      background: rgba(255, 255, 255, 0.16);
    }

    button.active {
      background: rgba(87, 247, 255, 0.24);
      border-color: #57f7ff;
      color: #ffffff;
    }

    button.primary {
      border: none;
      background: linear-gradient(135deg, #3bf5d0, #45b8ff);
      color: #08101c;
    }

    button.danger {
      border-color: rgba(255, 90, 95, 0.6);
      color: #ff9fa2;
    }

    .toolbar {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
      padding: 8px 10px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .canvas-wrap {
      flex: 1;
      min-height: 280px;
      border-radius: 14px;
      border: 1px solid rgba(87, 247, 255, 0.28);
      background: linear-gradient(180deg, #1b1742, #173d59);
      overflow: hidden;
      position: relative;
      cursor: crosshair;
    }

    svg.stage {
      width: 100%;
      height: 100%;
      display: block;
    }

    .controls-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
      padding: 10px 14px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 12px;
    }

    .slider-group {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .slider-group label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: rgba(242, 246, 255, 0.8);
    }

    input[type='range'] {
      accent-color: #3bf5d0;
      width: 96px;
    }

    .status {
      font-size: 11.5px;
      color: #9bfce7;
    }
  `;

  private emitLevelChange(updated: LevelDef): void {
    this.level = updated;
    this.dispatchEvent(
      new CustomEvent<LevelDef>('level-change', {
        detail: updated,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onStageClick(e: MouseEvent): void {
    const svgEl = e.currentTarget as SVGSVGElement;
    const rect = svgEl.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const viewSpan = 48;
    const wx = Math.round((this.viewX + nx * viewSpan) * 2) / 2;
    const wy = Math.round((5 - ny * 10) * 4) / 4;

    if (wx < 6 || wx > this.level.length - 4) {
      this.statusMsg = 'Keep objects between X=6 and X=' + (this.level.length - 4);
      return;
    }

    if (this.tool === 'erase') {
      const obs = this.level.obstacles.filter(
        (o) => Math.hypot(o.x - wx, o.y - wy) > 2.2,
      );
      const cols = this.level.collectibles.filter(
        (c) => Math.hypot(c.x - wx, c.y - wy) > 1.8,
      );
      const pus = (this.level.powerups ?? []).filter(
        (p) => Math.hypot(p.x - wx, p.y - wy) > 1.8,
      );
      const cps = this.level.checkpoints.filter(
        (cp) => Math.abs(cp.x - wx) > 1.8,
      );
      const portals = (this.level.portals ?? []).filter(
        (p) => Math.abs(p.x - wx) > 1.8,
      );
      this.emitLevelChange({
        ...this.level,
        obstacles: obs,
        collectibles: cols,
        powerups: pus,
        checkpoints: cps,
        portals,
      });
      this.statusMsg = `Erased items near (${wx}, ${wy}).`;
      return;
    }

    const id = `ed-${this.nextId++}`;
    if (this.tool === 'warp-portal') {
      this.emitLevelChange({
        ...this.level,
        portals: [
          ...(this.level.portals ?? []),
          {
            id,
            x: wx,
            kind: 'mirror',
            accentColor: 0xd980ff,
            label: 'MIRROR WARP',
          },
        ],
      });
      this.statusMsg = `Placed Mirror Warp Portal at X=${wx}.`;
      return;
    }
    if (this.tool === 'collectible') {
      this.emitLevelChange({
        ...this.level,
        collectibles: [...this.level.collectibles, { id, x: wx, y: wy }],
      });
      this.statusMsg = `Placed Energy Node at (${wx}, ${wy}).`;
      return;
    }

    if (this.tool === 'shield') {
      this.emitLevelChange({
        ...this.level,
        powerups: [...(this.level.powerups ?? []), { id, kind: 'shield', x: wx, y: wy }],
      });
      this.statusMsg = `Placed Capacitor Shield at (${wx}, ${wy}).`;
      return;
    }

    if (this.tool === 'checkpoint') {
      this.emitLevelChange({
        ...this.level,
        checkpoints: [
          ...this.level.checkpoints,
          { id, x: wx, label: `CHECKPOINT (${wx})` },
        ],
      });
      this.statusMsg = `Placed Checkpoint at X=${wx}.`;
      return;
    }

    let newObs: ObstacleDef;
    if (this.tool === 'pillar') {
      newObs = {
        id,
        kind: 'rect',
        x: wx,
        y: wy >= 0 ? 3.0 : -3.0,
        width: 1.35,
        height: 5.0,
        accentColor: wy >= 0 ? 0xff3b9a : 0x3bf5d0,
        style: 'circuit-pillar',
      };
    } else if (this.tool === 'core') {
      newObs = {
        id,
        kind: 'circle',
        x: wx,
        y: wy,
        radius: 1.25,
        accentColor: 0xffb020,
        style: 'circuit-node',
      };
    } else if (this.tool === 'blade') {
      newObs = {
        id,
        kind: 'rect',
        x: wx,
        y: wy,
        width: 1.25,
        height: 4.8,
        angleDeg: wy >= 0 ? 24 : -24,
        accentColor: 0x3bf5d0,
        style: 'angled-blade',
      };
    } else if (this.tool === 'teleport-rail') {
      newObs = {
        id,
        kind: 'rect',
        x: wx,
        y: wy,
        width: 12,
        height: 1.15,
        accentColor: 0x45f3ff,
        style: 'laser-bar',
        teleportHint: true,
      };
    } else if (this.tool === 'phase-gate') {
      newObs = {
        id,
        kind: 'rect',
        x: wx,
        y: 0,
        width: 1.05,
        height: 9.4,
        requiredShape: this.gateShape,
        style: 'phase-gate',
      };
    } else if (this.tool === 'pulsing-laser') {
      newObs = {
        id,
        kind: 'rect',
        x: wx,
        y: 0,
        width: 0.8,
        height: 8.8,
        pulseBeats: 4,
        pulseDuty: 0.42,
        pulsePhase: 0,
        accentColor: 0xff3b9a,
        style: 'pulsing-laser',
      };
    } else {
      newObs = {
        id,
        kind: 'rect',
        x: wx,
        y: 0,
        width: 1.15,
        height: 9.2,
        shatterable: true,
        accentColor: 0xff9f1c,
        style: 'shatter-wall',
      };
    }

    this.emitLevelChange({
      ...this.level,
      obstacles: [...this.level.obstacles, newObs],
    });
    this.statusMsg = `Placed ${this.tool} at (${newObs.x}, ${newObs.y}).`;
  }

  private async onCopyShareLink(): Promise<void> {
    const encoded = encodeCustomLevel(this.level);
    const url = `${window.location.origin}${window.location.pathname}#custom=${encoded}`;
    try {
      await navigator.clipboard.writeText(url);
      this.statusMsg = 'Copied shareable level URL to clipboard!';
    } catch {
      window.location.hash = `custom=${encoded}`;
      this.statusMsg = 'Updated URL hash — copy the browser address bar to share!';
    }
  }

  private onExportJson(): void {
    const blob = new Blob([JSON.stringify(this.level, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.level.name.toLowerCase().replace(/\s+/g, '-')}.wavescape.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    this.statusMsg = 'Downloaded level JSON!';
  }

  private onImportJson(): void {
    const raw = window.prompt('Paste Wavescape Level JSON:');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as LevelDef;
      const errs = validateLevelDef(parsed);
      if (errs.length > 0) {
        this.statusMsg = `Invalid JSON: ${errs[0]}`;
        return;
      }
      this.emitLevelChange(parsed);
      this.statusMsg = `Loaded "${parsed.name}" cleanly!`;
    } catch {
      this.statusMsg = 'Could not parse JSON.';
    }
  }

  private onPlaytest(): void {
    this.dispatchEvent(
      new CustomEvent<LevelDef>('playtest-level', {
        detail: this.level,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onExit(): void {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  override render() {
    const viewSpan = 48;
    const xMin = this.viewX;
    const xMax = this.viewX + viewSpan;
    const toSvgX = (wx: number) => ((wx - xMin) / viewSpan) * 1000;
    const toSvgY = (wy: number) => ((5 - wy) / 10) * 400;

    // Build reference wave overlay SVG path
    let wavePath = '';
    if (this.showWaveOverlay) {
      const pts: string[] = [];
      for (let i = 0; i <= 240; i++) {
        const wx = xMin + (i / 240) * viewSpan;
        const wy =
          this.overlayAmp *
          evaluateUnitWave(this.overlayShape, this.overlayFreq * wx);
        pts.push(
          `${i === 0 ? 'M' : 'L'}${toSvgX(wx).toFixed(1)},${toSvgY(wy).toFixed(1)}`,
        );
      }
      wavePath = pts.join(' ');
    }

    const tools: Array<{ id: EditorTool; label: string }> = [
      { id: 'pillar', label: 'Pillar' },
      { id: 'core', label: 'Core' },
      { id: 'blade', label: 'Blade' },
      { id: 'teleport-rail', label: 'Teleport Rail' },
      { id: 'phase-gate', label: 'Phase Gate' },
      { id: 'shatter-wall', label: 'Shatter Wall' },
      { id: 'pulsing-laser', label: 'Pulse Laser' },
      { id: 'warp-portal', label: 'Warp Portal' },
      { id: 'collectible', label: 'Node' },
      { id: 'shield', label: 'Shield' },
      { id: 'checkpoint', label: 'Checkpoint' },
      { id: 'erase', label: 'Erase' },
    ];

    return html`
      <div class="topbar">
        <div class="title-group">
          <button @click=${this.onExit}>← Menu</button>
          <input
            class="name-input"
            .value=${this.level.name}
            @input=${(e: Event) =>
              this.emitLevelChange({
                ...this.level,
                name: (e.target as HTMLInputElement).value.toUpperCase() || 'CUSTOM',
              })}
          />
        </div>
        <div class="btn-row">
          <button @click=${this.onCopyShareLink}>Share Link</button>
          <button @click=${this.onExportJson}>Export JSON</button>
          <button @click=${this.onImportJson}>Import JSON</button>
          <button
            class="danger"
            @click=${() => {
              this.emitLevelChange({
                ...this.level,
                obstacles: [],
                collectibles: [],
                powerups: [],
                checkpoints: [],
              });
              this.statusMsg = 'Cleared all objects.';
            }}
          >
            Clear
          </button>
          <button class="primary" @click=${this.onPlaytest}>▶ Playtest</button>
        </div>
      </div>

      <div class="toolbar">
        ${tools.map(
          (t) => html`
            <button
              class="${this.tool === t.id ? 'active' : ''}"
              @click=${() => {
                this.tool = t.id;
              }}
            >
              ${t.label}
            </button>
          `,
        )}
        ${this.tool === 'phase-gate'
          ? html`
              <span style="margin-left:8px;font-size:11px;opacity:0.75;">GATE:</span>
              ${ALL_WAVE_SHAPES.map(
                (sh) => html`
                  <button
                    class="${this.gateShape === sh ? 'active' : ''}"
                    @click=${() => {
                      this.gateShape = sh;
                    }}
                  >
                    ${sh}
                  </button>
                `,
              )}
            `
          : null}
      </div>

      <div class="canvas-wrap">
        <svg
          class="stage"
          viewBox="0 0 1000 400"
          preserveAspectRatio="none"
          @click=${this.onStageClick}
        >
          <!-- Centerline & grid -->
          <line
            x1="0"
            y1="200"
            x2="1000"
            y2="200"
            stroke="rgba(255,255,255,0.2)"
            stroke-dasharray="6 6"
          />
          ${Array.from({ length: 13 }, (_, i) => {
            const gx = Math.ceil(xMin / 10) * 10 + i * 10;
            if (gx > xMax) return null;
            const sx = toSvgX(gx);
            return svg`
              <line x1="${sx}" y1="0" x2="${sx}" y2="400" stroke="rgba(255,255,255,0.08)" />
              <text x="${sx + 4}" y="16" fill="rgba(255,255,255,0.45)" font-size="11">X=${gx}</text>
            `;
          })}

          <!-- Finish Portal line -->
          ${this.level.length >= xMin && this.level.length <= xMax
            ? svg`<line x1="${toSvgX(this.level.length)}" y1="0" x2="${toSvgX(this.level.length)}" y2="400" stroke="#3bf5d0" stroke-width="5" />`
            : null}

          <!-- Checkpoints -->
          ${this.level.checkpoints
            .filter((cp) => cp.x >= xMin && cp.x <= xMax)
            .map(
              (cp) => svg`
                <line x1="${toSvgX(cp.x)}" y1="0" x2="${toSvgX(cp.x)}" y2="400" stroke="#3bf5d0" stroke-width="2" stroke-dasharray="8 6" />
              `,
            )}

          <!-- Phase Warp Portals -->
          ${(this.level.portals ?? [])
            .filter((p) => p.x >= xMin && p.x <= xMax)
            .map(
              (p) => svg`
                <line x1="${toSvgX(p.x)}" y1="0" x2="${toSvgX(p.x)}" y2="400" stroke="#d980ff" stroke-width="3.5" />
                <circle cx="${toSvgX(p.x)}" cy="200" r="14" fill="rgba(217,128,255,0.25)" stroke="#d980ff" stroke-width="2" />
              `,
            )}

          <!-- Obstacles -->
          ${this.level.obstacles
            .filter((o) => o.x + 12 >= xMin && o.x - 12 <= xMax)
            .map((o) => {
              const cx = toSvgX(o.x);
              const cy = toSvgY(o.y);
              if (o.kind === 'circle') {
                const rx = ((o.radius ?? 1) / viewSpan) * 1000;
                const ry = ((o.radius ?? 1) / 10) * 400;
                return svg`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#0a0d14" stroke="#ffb020" stroke-width="2" />`;
              }
              const rw = ((o.width ?? 1.2) / viewSpan) * 1000;
              const rh = ((o.height ?? 4) / 10) * 400;
              const stroke = o.requiredShape
                ? '#58a6ff'
                : o.shatterable
                  ? '#ff9f1c'
                  : o.teleportHint
                    ? '#45f3ff'
                    : '#ff3b9a';
              const fill = o.requiredShape
                ? 'rgba(88,166,255,0.28)'
                : o.shatterable
                  ? 'rgba(255,159,28,0.32)'
                  : '#0a0d14';
              return svg`
                <rect
                  x="${cx - rw / 2}"
                  y="${cy - rh / 2}"
                  width="${rw}"
                  height="${rh}"
                  rx="6"
                  fill="${fill}"
                  stroke="${stroke}"
                  stroke-width="2"
                  transform="${o.angleDeg ? `rotate(${-o.angleDeg} ${cx} ${cy})` : ''}"
                />
              `;
            })}

          <!-- Powerups -->
          ${(this.level.powerups ?? [])
            .filter((p) => p.x >= xMin && p.x <= xMax)
            .map(
              (p) => svg`
                <circle cx="${toSvgX(p.x)}" cy="${toSvgY(p.y)}" r="9" fill="rgba(87,247,255,0.35)" stroke="#57f7ff" stroke-width="2" />
              `,
            )}

          <!-- Collectibles -->
          ${this.level.collectibles
            .filter((c) => c.x >= xMin && c.x <= xMax)
            .map(
              (c) => svg`
                <circle cx="${toSvgX(c.x)}" cy="${toSvgY(c.y)}" r="6" fill="#ff9f1c" stroke="#ffffff" stroke-width="1.5" />
              `,
            )}

          <!-- Interactive Reference Wave Overlay -->
          ${this.showWaveOverlay
            ? svg`<path d="${wavePath}" fill="none" stroke="rgba(255,255,255,0.78)" stroke-width="2.4" />`
            : null}
        </svg>
      </div>

      <div class="controls-footer">
        <div class="slider-group">
          <label>
            Pan X (${this.viewX})
            <input
              type="range"
              min="0"
              max="${Math.max(10, this.level.length - 44)}"
              step="2"
              .value=${String(this.viewX)}
              @input=${(e: Event) => {
                this.viewX = Number((e.target as HTMLInputElement).value);
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              .checked=${this.showWaveOverlay}
              @change=${(e: Event) => {
                this.showWaveOverlay = (e.target as HTMLInputElement).checked;
              }}
            />
            Wave Overlay
          </label>
          <label>
            Amp ${this.overlayAmp.toFixed(1)}
            <input
              type="range"
              min="0.3"
              max="3.8"
              step="0.1"
              .value=${String(this.overlayAmp)}
              @input=${(e: Event) => {
                this.overlayAmp = Number((e.target as HTMLInputElement).value);
              }}
            />
          </label>
          <label>
            Freq ${this.overlayFreq.toFixed(2)}
            <input
              type="range"
              min="0.35"
              max="2.0"
              step="0.05"
              .value=${String(this.overlayFreq)}
              @input=${(e: Event) => {
                this.overlayFreq = Number((e.target as HTMLInputElement).value);
              }}
            />
          </label>
          ${ALL_WAVE_SHAPES.map(
            (sh) => html`
              <button
                class="${this.overlayShape === sh ? 'active' : ''}"
                @click=${() => {
                  this.overlayShape = sh;
                }}
              >
                ${sh}
              </button>
            `,
          )}
        </div>
        <div class="status">${this.statusMsg}</div>
      </div>
    `;
  }
}
