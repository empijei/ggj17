# WAVESCAPE

A full web rebuild and expansion of **Wavescape**, originally created in 48 hours for Global Game Jam 2017 (legacy Unity source preserved in [`old/`](./old/), original repo at https://codeberg.org/silverweed/ggj17).

Built with **Pure Lit** (Web Components), **PixiJS** (WebGL/Canvas rendering), **TypeScript**, and a **fully procedural Web Audio API synthesizer** whose music reacts live to your wave's frequency, amplitude, and waveform shape.

## Gameplay & Features

- **6 Handcrafted Levels** across Chapters 1 & 2 (`01 FREQUENCY` Tutorial, `02 AMPLITUDE`, `03 SHAPES`, `04 ELEGANCE`, `05 INTERFERENCE`, `06 OVERCLOCK`), each with its own procedural musical key, chord progression, and visual gradient palette.
- **Wave Sculpting & Phase-Teleport**: Control Frequency, Amplitude, Waveform (`Sine`, `Triangle`, `Sawtooth`, `Square`), 180° Phase Invert, Focus Slow-Motion, and Baseline/DC Offset Shift. Vertical edges on `Square` wave act as intentional **phase-teleports** across central barriers.
- **Expanded Challenges**: Colorblind-safe Waveform Phase Gates, Angled OBB Blades, Orbiting Hubs, Shatterable Barriers (`Saw`/`Square`), Resonance Switches & Linked Doors, Amplifier/Dampener/Jammer Fields, and **Carrier Wave Interference Zones** (wave superposition).
- **Power-Ups & Mastery**: Capacitor Shield, Node Magnet, Phase Ghost, Near-Miss Graze Focus recharge, `localStorage` `S/A/B/C` ranks, and **Personal-Best Ghost Particle** replays.
- **Endless Overdrive & Daily Run**: Seeded procedural chunk generator with escalating speed and deterministic `YYYY-MM-DD` Daily Seeds.
- **In-Browser Level Editor**: Place obstacles, power-ups, and checkpoints on a visual timeline with a live **Interactive Wave Overlay**, instant playtesting, JSON export/import, and shareable `#custom=...` links.

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Frequency (compress / stretch) | `A / D` or `← / →` | Left Stick `← / →` |
| Amplitude (grow / shrink) | `W / S` or `↑ / ↓` | Left Stick `↑ / ↓` |
| Waveforms (Sine / Tri / Saw / Square) | `H / J / K / L` (`1–4`) | `A / B / X / Y` |
| 180° Phase Invert | `F` | `LB / RB` |
| Focus Slow-Motion | Hold `Shift` | Hold `LT` |
| Baseline / DC Offset Shift | `Q / E` | Right Stick `↑ / ↓` |
| Pause / Quick Restart | `Space` or `Esc` / `R` | `Start` / `Select` |

## Development

```bash
npm install
npm run dev        # Incremental esbuild watch + @web/dev-server on http://localhost:8000
npm test           # Run native Node TypeScript unit tests
npm run typecheck  # Strict TypeScript check
npm run build      # Typecheck + minified production bundle in dist/
```
