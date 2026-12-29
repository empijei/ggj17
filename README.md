# WAVESCAPE

A full web rebuild and expansion of **Wavescape**, originally created in 48 hours for [Global Game Jam 2017](https://globalgamejam.org/2017/games/wavescape-0) (local winner for the *"Most Original Idea"* award; legacy Unity source preserved in [`old/`](./old/), original repo at https://codeberg.org/silverweed/ggj17).

Built with **Pure Lit** (Web Components), **PixiJS** (WebGL/Canvas rendering), **TypeScript**, and a **fully procedural Web Audio API synthesizer** whose music reacts live to your wave's frequency, amplitude, and waveform shape.

## Gameplay & Features

- **10 Handcrafted Levels across 4 Themed Chapters**:
  - *Chapter 1 — Fundamentals*: `01 FREQUENCY`, `02 AMPLITUDE`, `03 SHAPES`, `04 ELEGANCE`
  - *Chapter 2 — Polarity & Modulators*: `05 INTERFERENCE`, `06 OVERCLOCK`
  - *Chapter 3 — Pulse & Precision*: `07 PULSE WIDTH`, `08 RESONANCE`
  - *Chapter 4 — Harmonic Singularity*: `09 HARMONICS`, `10 SINGULARITY`
- **Wave Sculpting & Phase-Teleport**: Control Frequency, Amplitude, 5 Waveforms (`Sine`, `Triangle`, `Sawtooth`, `Square`, and adjustable-duty-cycle `Pulse PWM`), 180° Phase Invert, Focus Slow-Motion, Baseline/DC Offset Shift, **Flatline Beam**, **Overclock Boost**, and **Harmonic Blend** (dual-wave superposition). Vertical edges on `Square` & `Pulse` waves act as intentional **phase-teleports** across central barriers.
- **Expanded Challenges**: Colorblind-safe Waveform Phase Gates, Angled OBB Blades, Orbiting Hubs, Shatterable Barriers (`Saw`/`Square`/`Pulse`), Resonance Switches & Linked Doors, **Beat-Synced Pulsing Lasers**, **Expanding Harmonic Rings**, **Phase Warp Portals**, Amplifier/Dampener/Jammer/Boost/Brake Fields, and **Carrier Wave Interference Zones**.
- **Power-Ups, Accessibility & Mastery**: Capacitor Shield, Node Magnet, Phase Ghost, Near-Miss Graze Focus recharge, remappable keyboard controls, gamepad axis inversion, optional FPS counter, zero-GC pooled particles, `localStorage` `S/A/B/C` ranks, and **Personal-Best Ghost Particle** replays.
- **Endless Overdrive & Daily Run**: Seeded procedural chunk generator with escalating speed and deterministic `YYYY-MM-DD` Daily Seeds.
- **In-Browser Level Editor**: Place obstacles, pulsing lasers, warp portals, power-ups, and checkpoints on a visual timeline with a live **Interactive Wave Overlay**, instant playtesting, JSON export/import, and shareable `#custom=...` links.

## Controls (Remappable in Settings)

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Frequency (compress / stretch) | `A / D` or `← / →` | Left Stick `← / →` |
| Amplitude (grow / shrink) | `W / S` or `↑ / ↓` | Left Stick `↑ / ↓` |
| Waveforms (Sine / Tri / Saw / Square / PWM) | `H / J / K / L / ;` (`1–5`) | `A / B / X / Y` / `D-Pad ↑` |
| 180° Phase Invert | `F` | `LB` |
| Focus Slow-Motion | Hold `Shift` | Hold `LT` |
| Flatline Zero-Amplitude Beam | Hold `C` | Hold `RB` |
| Overclock Speed Boost | Hold `B` | Hold `RT` |
| Baseline / DC Offset Shift | `Q / E` | Right Stick `↑ / ↓` |
| PWM Duty Cycle / Harmonic Blend | `Z / X` | `D-Pad ← / →` |
| Pause / Quick Restart | `Space` or `Esc` / `Backspace` | `Start` / `Select` |

## Development

```bash
npm install
npm run dev        # Incremental esbuild watch + @web/dev-server on http://localhost:8000
npm test           # Run native Node TypeScript unit tests
npm run typecheck  # Strict TypeScript check
npm run build      # Typecheck + minified production bundle in dist/
```

## Original GGJ '17 Credits

Originally created in 48 hours for Global Game Jam 2017 by **Prototo Team** (*local winner for the "Most Original Idea" award*):

- Ilaria Cislaghi
- Francesco Komauli
- Giacomo Parolini
- Elisa Ragazzini
- Alberto Vismara
- Roberto Clapis

Links: [Global Game Jam 2017 Game Page](https://globalgamejam.org/2017/games/wavescape-0) · [Original Repository](https://codeberg.org/silverweed/ggj17)
