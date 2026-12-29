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
  - [x] Set up unit tests for wave math, collision, modulator zones, and level schema (`npm test`).
- [x] **Asset & Visual Direction**
  - [x] Render the minimalist PCB/circuit aesthetic procedurally in PixiJS (inspired by `old/Assets/Resources/assets_eli/`), keeping crisp geometric shapes at any resolution.
  - [x] Replace legacy `.wav` assets with procedural Web Audio synthesis (music + SFX).
  - [x] Pick clean geometric web fonts (or system geometric sans + monospace) matching the original `ANDES` / `SATELLITE` look.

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

- [x] **Level Data Schema & Loader**
  - [x] Design a declarative level format containing: metadata (name, palette/theme, music theme, scroll speed, wave limits), initial wave state, static/dynamic obstacles, modulator zones, power-ups, collectibles, checkpoints, `Activator` unlock zones, and tutorial triggers.
  - [x] Implement level loading, resetting, schema validation, and end-of-level transition (fade out + level complete summary + Next Level flow).
- [x] **Checkpoints & Respawn Flow**
  - [x] Port `CheckpointSystem`: trigger checkpoints as the particle passes their X coordinate, saving wave parameters and unlocked controls.
  - [x] Implement respawn slow-motion grace period (`0.62x` timescale smoothly ramping back to `1.0x` over ~1.85 seconds) and procedural audio tempo sync.
  - [x] Support instant zero-latency retry from last checkpoint or full level restart (`R`).
- [x] **Port & Remaster the Original 4 Levels**
  - [x] **Level 1 — Frequency**: Calm tutorial with wide circuit pillars, spacious amplitude corridor, and Square phase-teleport showcase.
  - [x] **Level 2 — Amplitude**: Tight corridors, ceilings, splitters, Amplifier/Dampener fields, Focus slow-mo, and Shield power-up.
  - [x] **Level 3 — Shapes**: Angled geometric blades, colorblind-safe Waveform Phase Gates, Magnet power-up, and Square phase-teleport rails.
  - [x] **Level 4 — Elegance**: Cosmic circular clusters, orbiting satellites, moving nodes, and 180° Phase Invert (`F`).
  - [x] Upgrade tutorial prompts (`ShowPad`) so they dynamically show the player's currently active input device (keyboard keys or gamepad buttons) instead of hardcoded Xbox glyphs.
- [x] **Menus, HUD & Audio Polish**
  - [x] Main Menu with animated wave typography (recreating `WaveText.cs` cleanly) and background ambient wave simulation.
  - [x] Level Select carousel with live palette previews, mechanic tags, completion state, and saved best scores/ranks.
  - [x] In-game HUD: minimal & unobtrusive — collectible counter, active waveform icon bar (`H J K L`), progress bar, Focus & Power-Up indicators, and live amplitude/frequency meters.
  - [x] Pause menu with smooth Web Audio low-pass muffle and auto-pause on browser tab visibility change (`visibilitychange`).

---

## Phase 3: Expanded Gameplay Mechanics & Challenges

Moving beyond simple obstacle avoidance into rich wave-manipulation puzzles and action sequences:

- [x] **New Wave Controls & Player Abilities**
  - [x] **Phase Invert (180° Flip)**: Dedicated `F` key / Gamepad LB (with brief cooldown & flash) to instantly invert the wave vertically.
  - [x] **Baseline / DC Offset Shift**: Shift the wave's center axis up or down (`Q / E` or Right Stick) in advanced levels & Endless mode.
  - [x] **Time Dilation / Focus Mode** *(evolving `TimeDistortionCuzWhyNot.cs`)*: Hold `Shift` / Gamepad LT to slow down time using a rechargeable Focus meter (replenished by collecting nodes or grazing obstacles).
  - [x] **Speed Control / Overclock** *(evolving `canChangeSpeed`)*: Boost / Brake speed zones + player-controlled Overclock hold (`B` / Gamepad RT) granting 2× Focus recharge and bonus Endless score.
  - [x] **Advanced Waveforms**:
    - [x] **Pulse / PWM Wave**: Unlockable 5th waveform (`;` / `5`) with adjustable duty cycle (`Z / X` or D-Pad) and phase-teleport vertical edges.
    - [x] **Flatline / Zero-Amplitude**: Hold `C` / Gamepad RB to collapse into a straight horizontal laser beam (with capacitor heat gauge) to thread needle-thin tunnels.
    - [x] **Harmonic Blend / Dual-Wave Mode**: Modulate a secondary harmonic overtone (`Z / X`) layered onto the primary carrier wave (featured in Chapter 4 `HARMONICS`).
- [x] **Interactive Obstacles & Wave-Specific Challenges**
  - [x] **Waveform Phase Gates**: Color- and icon-coded barriers that let the particle pass safely when riding the matching waveform (colorblind-safe waveform glyphs drawn on each gate).
  - [x] **Resonance Switches & Nodes**: Glowing diamond switches linked via energy tethers to locked barriers ahead (featured in Level 6 `OVERCLOCK`, Level 9 `HARMONICS`, Level 10 `SINGULARITY`).
  - [x] **Fragile / Shatterable Barriers**: Amber cracked barriers that shatter on impact when riding sharp waveforms (`Saw`, `Square`, or `Pulse`).
  - [x] **Dynamic & Moving Hazards**:
    - [x] Upgraded falling/rising obstacles & vertically wrapping circuit nodes.
    - [x] Orbiting circular geometric hubs with visible orbital tracks.
    - [x] Beat-synced pulsing laser emitters (with off / telegraph / active phases) and expanding harmonic rings synced to each level's BPM.
  - [x] **Environmental Modulator Fields**:
    - [x] **Amplifier / Dampener Zones**: Regions that smoothly multiply or compress your current amplitude while inside.
    - [x] **Frequency Jammer / Lock Fields**: Yellow caution fields that temporarily lock frequency or amplitude while inside (featured in Level 6 `OVERCLOCK` & Level 10 `SINGULARITY`).
    - [x] **Interference Zones**: An external ambient carrier wave crosses the level; your particle rides the *sum* (superposition) of your wave and the ambient wave (featured in Level 5 `INTERFERENCE`, Level 9, Level 10).
    - [x] **Phase Warp Portals**: Vertical energy portals that mirror polarity, shift the baseline centerline, or morph waveform upon passing through.
- [x] **Power-Ups & Collectibles** *(fulfilling `PowerUp.cs`)*
  - [x] **Energy Nodes (Score / Mastery Collectibles)**: Placed along wave arcs to reward skillful tuning and earn `S/A/B/C` ranks per level.
  - [x] **Functional Power-Ups**:
    - [x] **Capacitor Shield**: Absorbs one wall collision (shattering the shield with brief invulnerability instead of dying).
    - [x] **Phase Ghost**: Brief intangibility allowing passage through solid walls.
    - [x] **Node Magnet**: Attracts nearby Energy Nodes toward the particle.
  - [x] **Graze / Near-Miss System**: Passing close to obstacles sparks visual feedback and recharges Focus energy.
- [x] **Procedural Wave-Driven Music & Audio Synthesis**
  - [x] Build a fully procedural **Web Audio API** music engine that continuously adapts to the live wave state while always staying harmonic and pleasant:
    - [x] **Scale-quantized harmony**: Lock all melodic/arpeggio voices to a musical key & chord progression so live frequency changes never sound dissonant.
    - [x] **Waveform -> Timbre**: Morph lead/arp synthesis character based on active wave shape (Sine = pure warm bell/FM, Triangle = mellow plucked synth, Sawtooth = rich low-pass synthwave lead, Square = crisp filtered pulse).
    - [x] **Frequency -> Energy & Brightness**: Modulate low-pass filter cutoff, shimmer/octave harmonics, and rhythmic subdivision density with wave frequency.
    - [x] **Amplitude -> Dynamics & Depth**: Drive bass/pad warmth, stereo width, and harmonic fullness with wave amplitude.
    - [x] **State Transitions**: Smooth low-pass muffle on pause, pitch/tempo dilation during Focus & respawn slow-mo, and musical scale-climbing chimes for collectible pickups + punchy procedural hit/checkpoint/power-up SFX.
  - [x] Support per-level musical themes (7 distinct keys, chord progressions, and grooves across Chapters 1–4).

---

## Phase 4: Game Modes, Progression & Tooling

- [x] **Expanded Campaign Structure**
  - [x] Design 4 themed chapters (10 handcrafted levels total) with quick chapter jump navigation, distinct color palettes, circuit motifs, and signature mechanics:
    1. *Chapter 1: Fundamentals* (`01 FREQUENCY`, `02 AMPLITUDE`, `03 SHAPES`, `04 ELEGANCE` — remastered GGJ '17 quartet).
    2. *Chapter 2: Polarity & Modulators* (`05 INTERFERENCE`, `06 OVERCLOCK` — Interference, Phase Ghost, Shatter Walls, Resonance Switches, Lock Fields, DC Shift).
    3. *Chapter 3: Pulse & Precision* (`07 PULSE WIDTH`, `08 RESONANCE` — Pulse PWM Duty Cycle, Flatline Beam, Phase Warp Portals, Beat-Synced Lasers, Expanding Rings, Boost/Brake Zones).
    4. *Chapter 4: Harmonic Singularity* (`09 HARMONICS`, `10 SINGULARITY` — Harmonic Blend Dual-Wave Mode, Overclock Boost, and Grand Finale Escape).
- [x] **Endless / Procedural Arcade Mode**
  - [x] Build a chunk-based procedural level generator where each obstacle chunk has verified solvable wave-parameter bounds and smooth entry/exit transitions.
  - [x] Escalate scroll speed and mechanic variety over distance, with local high scores and deterministic **Daily Run** (`YYYY-MM-DD`) seeds.
- [x] **Mastery, Stats & Replayability**
  - [x] Persist progress in `localStorage`: best completion time, fewest deaths, collectibles found, and rank (`C / B / A / S`).
  - [x] Record lightweight wave state logs per run to render a **Ghost Particle** of your personal best run.
- [x] **In-Browser Level Editor**
  - [x] Build a visual Pure Lit editor to place obstacles, power-ups, checkpoints, and collectibles along a timeline.
  - [x] Include an **Interactive Wave Overlay / Playtest Tool** so designers can tune a reference wave curve directly in the editor to verify a level is fair and fun.
  - [x] Support JSON import/export and shareable URL hash links (`#custom=...`) for community levels.

---

## Phase 5: Polish, Accessibility & Deployment

- [x] **Visual Polish ("Juice")**
  - [x] Procedural multi-layer parallax circuit-board backgrounds with animated traveling signal pulses and color transitions across level sections.
  - [x] Crisp multi-pass glow/bloom halos on the wave, electron, collectibles, warp portals, beat lasers, and resonance switches.
  - [x] Smooth transitions between menus, level start launch sync countdown, and death/respawn ring contraction.
- [x] **Accessibility & Settings**
  - [x] Volume sliders (Master, Music Synth, SFX) + mute toggle (`<wavescape-settings>`).
  - [x] Colorblind-safe design: always pair color coding (e.g., Waveform Gates) with clear geometric icons/patterns.
  - [x] Assist options: adjustable global game speed (`0.75× / 1.0× / 1.25×`), Sandbox unlock-all mode, PB Ghost toggle, FPS counter toggle, and Reduced Motion / Flash toggle.
  - [x] Remappable keyboard controls (click-to-rebind with defaults reset) and gamepad axis inversion options.
- [ ] **Testing & Performance**
  - [x] Automated tests for waveform math, PWM, flatline, harmonic blend, beat-synced hazards, phase continuity, collision edge cases, modulator zones, and all 10 campaign levels (`tests/wavescape.test.ts`).
  - [x] Zero-GC pre-allocated object pooling for trail segments, burst particles, and teleport flashes + optional live FPS HUD counter.
  - [ ] Cross-browser verification (Chrome, Firefox, Safari) + desktop/tablet responsive layout testing.
- [x] **Build & Release**
  - [x] Configure automated CI verification & GitHub Pages deployment (`.github/workflows/deploy.yml`).
  - [x] Add PWA web manifest (`manifest.webmanifest`) for installability.
  - [x] Update root [`README.md`](./README.md) with gameplay overview, controls, and dev setup instructions.

---

## Locked-In Design Decisions

1. **UI Framework & Build:** **Pure Lit** (Web Components, no other WC frameworks) + TypeScript, without Vite (`@web/dev-server` + `esbuild`).
2. **Renderer:** **PixiJS** (WebGL/WebGPU) for crisp procedural geometric/PCB visuals, glow, and particle effects.
3. **Square-Wave Behavior:** **Intentional phase-teleport** across vertical edges so players can blink past obstacles sitting in the middle of the lane.
4. **Audio Direction:** **Fully procedural Web Audio music & SFX** driven dynamically by the live wave state (amplitude, frequency, waveform shape, slow-mo/pause), quantized to pleasing harmonies.
5. **First Vertical Slice:** Build **Level 1 (`Frequency`)** end-to-end first, iterate on the wave feel and audio, then expand to the remaining levels and new mechanics.
