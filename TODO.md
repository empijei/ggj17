# Wavescape — Web Rebuild & Expansion Roadmap

A full web-based rebuild and expansion of **Wavescape**, originally created in 48 hours for Global Game Jam 2017 (legacy Unity source and assets preserved in [`old/`](./old/)).

> **Core Concept:** You pilot a glowing particle (an electron) riding a continuously scrolling wave. Rather than moving the particle directly, you sculpt the wave itself—adjusting **amplitude**, **frequency**, and **waveform shape** (Sine, Triangle, Sawtooth, Square)—to weave through geometric circuits, collect energy nodes, and survive escalating wave-based challenges.

---

## Reference: What Existed in the GGJ '17 Prototype (`old/`)

Before building, keep track of the original features and half-finished ideas found in `old/Assets/`:

- **Wave Engine (`Wave.cs`)**: Continuous scrolling offset + phase; 4 waveforms (`SINE`, `TRIANGLE`, `SAW`, `SQUARE`); particle rides at ~1/8 screen width with camera look-ahead.
- **Controls (`Controls.cs`, `JoystickListener.cs`)**: Vertical axis for amplitude, horizontal axis for frequency (inverted so right stretches / left compresses), face buttons / `H J K L` for waveforms, unfinished debug right-stick speed control (`canChangeSpeed`).
- **Levels & Progression (`LevelsScroller.cs`, `Activator.cs`, `ShowPad.cs`)**: 4 levels (`Level1_Frequency`, `Level2_Amplitude`, `Level3_Shapes`, `Level4_Elegance`), progressive mechanic-unlock trigger zones, and interactive tutorial overlays.
- **Checkpoints & Respawn (`CheckpointSystem.cs`)**: Saves full wave state (shape, amplitude, frequency, phase, offset, unlocked controls), resyncs music timestamp to horizontal progress, and triggers a 2-second slow-motion (`0.65x`) grace period on respawn.
- **Hazards & Unfinished Ideas**: Static geometric walls, vertically wrapping `FallingObstacle` hazards, `PowerUp` collectibles (currently counter-only with a `//Todo do something` stub), and a cut `TimeDistortionCuzWhyNot` slow-mo experiment.
- **Aesthetic & Audio (`old/Assets/Resources/`)**: Minimalist PCB/circuit-board geometry on vibrant multi-stop gradients, morphing particle shapes (circle/triangle/square) rotated along its tangent (`Turn.cs`), crossfading pause music, and existing `.wav` SFX/tracks (`MenuLoop`, `Tutorial0`, `Tutorial1`, `HitCrack3`, `HitMap`, `PickUp`).

---

## Phase 0: Architecture & Project Setup

- [x] **Finalize Tech Stack**
  - [x] UI & App Shell: **Pure Lit** (Web Components) + TypeScript — no Vite, no other web component frameworks. Use `@web/dev-server` + `tsc` / `esbuild` for dev & production builds.
  - [x] Renderer: **PixiJS** (WebGL/WebGPU vector graphics, glow/particles, crisp HiDPI rendering).
  - [x] Audio Layer: **Fully Procedural Web Audio API** — generative music & SFX dynamically shaped by the live wave state (amplitude, frequency, waveform, slow-mo, pause) while staying strictly musical/harmonious.
- [x] **Scaffold Web Project Structure**
  - [x] Initialize `package.json`, `tsconfig.json`, and `@web/dev-server` + `esbuild` build scripts at repo root (keeping `old/` untouched as archive/reference).
  - [x] Define clean module boundaries: `src/engine/` (loop, input, audio, collision), `src/wave/` (math, waveforms, modifiers), `src/entities/` (particle, obstacles, collectibles, zones), `src/levels/` (schema, loader, built-in levels), `src/render/` (PixiJS renderer, themes, particles), `src/ui/` (pure Lit Web Components for menus, HUD, editor).
  - [ ] Set up linting, formatting, and unit tests for wave math and collision logic.
- [ ] **Asset & Visual Direction**
  - [ ] Render the minimalist PCB/circuit aesthetic procedurally in PixiJS (inspired by `old/Assets/Resources/assets_eli/`), keeping crisp geometric shapes at any resolution.
  - [ ] Replace legacy `.wav` assets with procedural Web Audio synthesis (music + SFX).
  - [ ] Pick clean geometric web fonts (or system geometric sans + monospace) matching the original `ANDES` / `SATELLITE` look.

---

## Phase 1: Core Engine & Wave Physics (MVP)

- [x] **Simulation Loop & Viewport**
  - [x] Implement a fixed-timestep simulation loop with render interpolation so physics and collisions behave identically on 60Hz, 120Hz, and 144Hz monitors.
  - [x] Build a responsive aspect-ratio camera with HiDPI (`devicePixelRatio`) scaling and configurable forward look-ahead (showing the upcoming wave curve and obstacles clearly).
- [x] **Wave Math & Smooth Feel**
  - [x] Implement core waveforms: `Sine`, `Triangle`, `Sawtooth`, and `Square`.
  - [x] **Fix legacy phase & frequency feel issues**:
    - [x] Ensure changing frequency smoothly adjusts the wave ahead of the particle without causing jarring vertical teleports at the particle's current position (maintain phase continuity at `x = particleX`).
    - [x] Fix the legacy frame-rate-dependent frequency bug from `old/Assets/Scripts/Controls.cs` (where `FREQUENCY_CHANGE_SPEED * 0.01f` lacked `deltaTime`).
    - [x] Add tunable response curves and subtle smoothing/damping for amplitude and frequency transitions.
  - [x] **Square Wave & Sawtooth Phase-Teleport Semantics**:
    - [x] Vertical discontinuities act as an intentional **phase-teleport**: the particle skips across the vertical jump without colliding with obstacles in the middle of the lane (enabling dodging long central barriers!).
    - [x] Continuous wave segments (Sine, Triangle, and horizontal/sloped parts of Square/Saw) use sub-stepped swept collision so the particle cannot tunnel unfairly.
    - [x] Render subtle dashed/sparkling vertical teleport lines on discontinuities so the mechanic is visually legible.
- [x] **Electron Particle Entity**
  - [x] Track particle position on the wave and compute tangent angle for smooth directional rotation (replacing `Turn.cs`).
  - [x] Implement smooth shape morphing when switching waveforms (Circle for Sine, Triangle for Triangle/Saw, Square for Square) plus a fading motion trail.
  - [x] Implement sub-stepped / swept collision detection (circle/point vs. AABB, oriented boxes, circles, and polygons) to prevent tunneling at high frequencies.
  - [x] Add death explosion particle burst, brief hit-stop/screen shake, and clean respawn transition.
- [x] **Multi-Device Input System**
  - [x] **Keyboard**: `W/S` or `Up/Down` (amplitude), `A/D` or `Left/Right` (frequency), `H/J/K/L` (default waveforms, `1-4` aliases), `Space`/`Esc` (pause), `R` (quick restart).
  - [x] **Gamepad API**: Support standard controllers (left stick for amplitude/frequency, face buttons for waveforms, Start to pause, bumpers/triggers for expanded abilities) with deadzone handling.
  - [x] **Mouse / Touch (Web-friendly)**: Design an optional pointer/touch control scheme (e.g., 2D drag pad for amplitude/frequency + quick waveform buttons) so the game is playable on laptops and tablets.

---

## Phase 2: Complete Base Game & Legacy Parity

- [ ] **Level Data Schema & Loader**
  - [ ] Design a declarative JSON level format containing: metadata (name, palette/theme, music track, scroll speed, wave limits), initial wave state, static/dynamic obstacles, collectibles, checkpoints, `Activator` unlock zones, and tutorial triggers.
  - [ ] Implement level loading, resetting, and end-of-level transition (fade out + level complete summary).
- [ ] **Checkpoints & Respawn Flow**
  - [ ] Port `CheckpointSystem`: trigger checkpoints as the particle passes their X coordinate, saving wave parameters and unlocked controls.
  - [ ] Implement respawn slow-motion grace period (`0.65x` timescale smoothly ramping back to `1.0x` over ~2 seconds) and audio playback position sync.
  - [ ] Support instant zero-latency retry from last checkpoint or full level restart.
- [ ] **Port & Remaster the Original 4 Levels**
  - [x] **Level 1 — Frequency**: Vertical circuit pillars and rhythm gates teaching wavelength compression/stretching (plus amplitude corridor, moving nodes, and Square phase-teleport showcase in the vertical slice).
  - [ ] **Level 2 — Amplitude**: Tight corridors, ceilings, and valleys teaching peak/trough height control.
  - [ ] **Level 3 — Shapes**: Sharp geometric chicanes and angled hazards introducing Triangle, Sawtooth, and Square switching.
  - [ ] **Level 4 — Elegance**: Circular/organic clusters and moving hazards combining all base mechanics.
  - [ ] Upgrade tutorial prompts (`ShowPad`) so they dynamically show the player's currently active input device (keyboard keys, gamepad buttons, or touch icons) instead of hardcoded Xbox glyphs.
- [ ] **Menus, HUD & Audio Polish**
  - [ ] Main Menu with animated wave typography (recreating `WaveText.cs` cleanly) and background ambient wave simulation.
  - [ ] Level Select carousel with level previews, completion state, and best scores/ranks.
  - [ ] In-game HUD: minimal & unobtrusive — collectible counter, active waveform icon bar (highlighting locked vs. unlocked shapes), progress bar, and optional subtle amplitude/frequency meters.
  - [ ] Pause menu with smooth Web Audio crossfade to pause music and auto-pause on browser tab visibility change (`visibilitychange`).

---

## Phase 3: Expanded Gameplay Mechanics & Challenges

Moving beyond simple obstacle avoidance into rich wave-manipulation puzzles and action sequences:

- [ ] **New Wave Controls & Player Abilities**
  - [ ] **Phase Invert (180° Flip)**: A dedicated button/trigger (with brief cooldown) to instantly invert the wave vertically—creating clutch dodges and puzzle paths.
  - [ ] **Baseline / DC Offset Shift**: Allow shifting the wave's center axis up or down (either freely via a secondary axis/keys, or snapping between discrete "circuit rails" in specific levels).
  - [ ] **Time Dilation / Focus Mode** *(evolving `TimeDistortionCuzWhyNot.cs`)*: Hold a trigger/Shift to slow down time using a rechargeable energy meter (replenished by collecting nodes or grazing obstacles).
  - [ ] **Speed Control / Overclock** *(evolving `canChangeSpeed`)*: Optional speed-up / brake zones or player-controlled tempo shifts for risk-reward scoring.
  - [ ] **Advanced Waveforms**:
    - [ ] **Pulse / PWM Wave**: Adjustable duty cycle (staying high longer than low, or vice versa).
    - [ ] **Flatline / Zero-Amplitude**: Briefly collapse into a straight horizontal beam (limited duration or overheat mechanic) to thread needle-thin tunnels.
    - [ ] **Harmonic Blend / Dual-Wave Mode**: Special chapters where you modulate a secondary harmonic layered onto the primary carrier wave.
- [ ] **Interactive Obstacles & Wave-Specific Challenges**
  - [ ] **Waveform Phase Gates**: Color- and pattern-coded barriers that only let the particle pass when riding the matching waveform (e.g., Sine-only blue curve gate, Square-only cyan digital gate).
  - [ ] **Resonance Switches & Nodes**: Targets that require hitting them at a specific state (e.g., matching frequency band, riding a sharp Saw/Square wave to "slice" a tether, or hitting a sequence of peaks) to open gates ahead.
  - [ ] **Fragile / Shatterable Barriers**: Obstacles that break on impact if the particle is in a high-energy state (e.g., Square/Sawtooth wave or high frequency/speed).
  - [ ] **Dynamic & Moving Hazards**:
    - [ ] Upgraded falling/rising obstacles (with telegraphing indicators before wrapping).
    - [ ] Rotating/orbiting geometric shields and sliding pistons.
    - [ ] Beat-synced pulsing laser emitters and expanding rings.
  - [ ] **Environmental Modulator Fields**:
    - [ ] **Amplifier / Dampener Zones**: Regions that multiply or compress your current amplitude while inside.
    - [ ] **Frequency Jammer / Lock Fields**: Temporarily lock one parameter (e.g., frequency locked, survive using amplitude + shape only).
    - [ ] **Interference Zones**: An external environmental wave crosses the level; your particle rides the *sum* (superposition) of your wave and the ambient wave!
    - [ ] **Phase Warp Portals**: Shift the centerline or mirror the wave vertically upon passing through.
- [ ] **Power-Ups & Collectibles** *(fulfilling `PowerUp.cs`)*
  - [ ] **Energy Nodes (Score / Mastery Collectibles)**: Placed along challenging wave arcs to reward skillful tuning; collecting all in a level earns a mastery badge.
  - [ ] **Functional Power-Ups**:
    - [ ] **Capacitor Shield**: Absorbs one wall collision (shattering the shield with brief invulnerability instead of dying).
    - [ ] **Phase Ghost**: Brief intangibility allowing passage through solid walls.
    - [ ] **Node Magnet**: Attracts nearby Energy Nodes toward the particle.
    - [ ] **Overdrive / Charge**: Fills Time Dilation energy and doubles score multiplier.
  - [ ] **Graze / Near-Miss System**: Passing close to obstacles without hitting them sparks visual feedback, builds a combo multiplier, and recharges Focus energy.
- [ ] **Procedural Wave-Driven Music & Audio Synthesis**
  - [ ] Build a fully procedural **Web Audio API** music engine that continuously adapts to the live wave state while always staying harmonic and pleasant:
    - [ ] **Scale-quantized harmony**: Lock all melodic/arpeggio voices to a musical key & chord progression (e.g., D minor / Dorian synthwave chords) so live frequency changes never sound dissonant.
    - [ ] **Waveform -> Timbre**: Morph lead/arp synthesis character based on active wave shape (Sine = pure warm bell/FM, Triangle = mellow plucked synth, Sawtooth = rich low-pass synthwave lead, Square = crisp filtered pulse).
    - [ ] **Frequency -> Energy & Brightness**: Modulate low-pass filter cutoff, shimmer/octave harmonics, and rhythmic subdivision density with wave frequency.
    - [ ] **Amplitude -> Dynamics & Depth**: Drive bass/pad warmth, stereo width, and harmonic fullness with wave amplitude.
    - [ ] **State Transitions**: Smooth low-pass muffle on pause, pitch/tempo dilation during respawn slow-mo, and musical scale-climbing chimes for collectible pickups + punchy procedural hit/checkpoint SFX.
  - [ ] Support per-level musical themes (key, BPM, chord progression, synth voice preset) so each level sounds distinct and beat-synced.

---

## Phase 4: Game Modes, Progression & Tooling

- [ ] **Expanded Campaign Structure**
  - [ ] Design 4–5 themed chapters (3–4 levels each, ~15–20 levels total), each with its own color palette, circuit motif, and signature mechanic:
    1. *Chapter 1: Fundamentals* (Frequency, Amplitude, Shapes, Elegance — remastered GGJ '17 levels).
    2. *Chapter 2: Phase & Polarity* (Phase Gates, Phase Inversion, Shatterable Barriers).
    3. *Chapter 3: Modulators* (Amplifier/Dampener Zones, Lock Fields, Rail Shifting).
    4. *Chapter 4: Interference* (Carrier Wave Superposition, Resonance Switches, Moving Hazards).
    5. *Chapter 5: Overclock* (High-speed gauntlets, Time Dilation mastery, Boss/Escape sequences).
- [ ] **Endless / Procedural Arcade Mode**
  - [ ] Build a chunk-based procedural level generator where each obstacle chunk has verified solvable wave-parameter bounds and smooth entry/exit transitions.
  - [ ] Escalate scroll speed and mechanic variety over distance, with combo multipliers, local high scores, and deterministic **Daily Run** seeds.
- [ ] **Mastery, Stats & Replayability**
  - [ ] Persist progress in `localStorage`: unlocked levels, best completion time, fewest deaths, collectibles found, and rank (`C / B / A / S`).
  - [ ] Record lightweight input/wave state logs per run to render a **Ghost Particle** of your personal best run.
- [ ] **In-Browser Level Editor**
  - [ ] Build a visual drag-and-drop editor to place obstacles, modulator zones, checkpoints, and collectibles along a timeline.
  - [ ] Include an **Interactive Wave Overlay / Playtest Tool** so designers can draw/simulate a reference wave curve directly in the editor to verify a level is fair and fun.
  - [ ] Support JSON import/export and compressed shareable URL links for community levels.

---

## Phase 5: Polish, Accessibility & Deployment

- [ ] **Visual Polish ("Juice")**
  - [ ] Procedural parallax circuit-board backgrounds with animated traces and color transitions across level sections.
  - [ ] Crisp glow/bloom effects on the wave, electron, collectibles, and resonance switches.
  - [ ] Smooth transitions between menus, level start countdowns, and death/respawn states.
- [ ] **Accessibility & Settings**
  - [ ] Volume sliders (Master, Music, SFX, Synth feedback) + mute toggle.
  - [ ] Colorblind-safe design: always pair color coding (e.g., Waveform Gates) with clear geometric icons/patterns.
  - [ ] Assist options: adjustable global game speed (e.g., 75% / 100% / 125%), infinite-checkpoint/practice mode, and reduced-motion / reduced-flash toggles.
  - [ ] Remappable keyboard controls and gamepad axis inversion options.
- [ ] **Testing & Performance**
  - [ ] Automated tests for waveform math, phase continuity, collision edge cases, and level schema validation.
  - [ ] Profile frame times and memory/GC allocations during gameplay (object pooling for particles) to guarantee rock-solid 60–120fps.
  - [ ] Cross-browser verification (Chrome, Firefox, Safari) + desktop/tablet responsive layout testing.
- [ ] **Build & Release**
  - [ ] Configure automated production build and deployment (GitHub Pages, Cloudflare Pages, or itch.io HTML5 embed).
  - [ ] Add PWA manifest/service worker for optional offline play.
  - [ ] Update root [`README.md`](./README.md) with gameplay overview, controls, screenshots/GIFs, and dev setup instructions.

---

## Locked-In Design Decisions

1. **UI Framework & Build:** **Pure Lit** (Web Components, no other WC frameworks) + TypeScript, without Vite (`@web/dev-server` + `esbuild`).
2. **Renderer:** **PixiJS** (WebGL/WebGPU) for crisp procedural geometric/PCB visuals, glow, and particle effects.
3. **Square-Wave Behavior:** **Intentional phase-teleport** across vertical edges so players can blink past obstacles sitting in the middle of the lane.
4. **Audio Direction:** **Fully procedural Web Audio music & SFX** driven dynamically by the live wave state (amplitude, frequency, waveform shape, slow-mo/pause), quantized to pleasing harmonies.
5. **First Vertical Slice:** Build **Level 1 (`Frequency`)** end-to-end first, iterate on the wave feel and audio, then expand to the remaining levels and new mechanics.
