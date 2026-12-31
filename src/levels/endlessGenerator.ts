import type {
  CollectibleDef,
  LevelDef,
  ModulatorZoneDef,
  ObstacleDef,
  PowerUpDef,
  WaveShape,
} from '../types.ts';
import { ALL_WAVE_SHAPES } from '../types.ts';

/**
 * Deterministic Mulberry32 PRNG for reproducible Endless & Daily Arcade runs.
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface GeneratedChunk {
  nextX: number;
  obstacles: ObstacleDef[];
  collectibles: CollectibleDef[];
  zones: ModulatorZoneDef[];
  powerups: PowerUpDef[];
}

export class EndlessChunkGenerator {
  private rng: () => number;
  private chunkIndex = 0;
  private cursorX = 24;

  constructor(seed: number) {
    this.rng = createSeededRng(seed);
  }

  getCursorX(): number {
    return this.cursorX;
  }

  /**
   * Generate one verified-solvable obstacle chunk starting at `cursorX` and advance `cursorX`.
   * Difficulty scales smoothly with `chunkIndex`.
   */
  generateNextChunk(): GeneratedChunk {
    const idx = this.chunkIndex++;
    const x0 = this.cursorX;
    const obs: ObstacleDef[] = [];
    const cols: CollectibleDef[] = [];
    const zones: ModulatorZoneDef[] = [];
    const powerups: PowerUpDef[] = [];

    const difficulty = Math.min(1, idx / 18);
    const kindPool = idx < 2 ? [0, 1] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const pattern = kindPool[Math.floor(this.rng() * kindPool.length)];
    const accents = [0xff3b9a, 0x3bf5d0, 0xffb020, 0x58a6ff, 0xd980ff];
    const pickAccent = () => accents[Math.floor(this.rng() * accents.length)];

    let chunkLength = 26;

    if (pattern === 0) {
      // Alternating frequency pillars with generous spacing
      const spacing = 10.5 - difficulty * 2.2;
      const count = 3;
      const startTop = this.rng() > 0.5;
      for (let i = 0; i < count; i++) {
        const px = x0 + i * spacing;
        const isTop = (i % 2 === 0) === startTop;
        obs.push({
          id: `end-${idx}-p${i}`,
          kind: 'rect',
          x: px,
          y: isTop ? 2.95 : -2.95,
          width: 1.35,
          height: 5.2 + difficulty * 0.5,
          accentColor: pickAccent(),
          style: 'circuit-pillar',
        });
        cols.push({
          id: `end-${idx}-c${i}`,
          x: px,
          y: isTop ? -2.0 : 2.0,
        });
      }
      chunkLength = count * spacing + 4;
    } else if (pattern === 1) {
      // Amplitude corridor + center hub
      const tunnelLen = 13;
      const gapHalf = 1.95 - difficulty * 0.35;
      const wallH = 5.2 - gapHalf;
      const wallY = gapHalf + wallH * 0.5;
      obs.push(
        {
          id: `end-${idx}-ct`,
          kind: 'rect',
          x: x0 + tunnelLen * 0.5,
          y: wallY,
          width: tunnelLen,
          height: wallH,
          accentColor: 0x3bf5d0,
          style: 'circuit-rail',
        },
        {
          id: `end-${idx}-cb`,
          kind: 'rect',
          x: x0 + tunnelLen * 0.5,
          y: -wallY,
          width: tunnelLen,
          height: wallH,
          accentColor: 0x3bf5d0,
          style: 'circuit-rail',
        },
        {
          id: `end-${idx}-hub`,
          kind: 'circle',
          x: x0 + tunnelLen + 9,
          y: 0,
          radius: 1.2 + difficulty * 0.3,
          accentColor: 0xffb020,
          style: 'circuit-node',
        },
      );
      cols.push(
        { id: `end-${idx}-c0`, x: x0 + tunnelLen * 0.5, y: 0 },
        { id: `end-${idx}-c1`, x: x0 + tunnelLen + 9, y: 2.6 },
      );
      chunkLength = tunnelLen + 17;
    } else if (pattern === 2) {
      // Square-wave Phase-Teleport central rail
      const railW = 15;
      const midX = x0 + railW * 0.5 + 2;
      const flip = this.rng() > 0.5 ? 1 : -1;
      obs.push(
        {
          id: `end-${idx}-rail`,
          kind: 'rect',
          x: midX,
          y: 0,
          width: railW,
          height: 1.15,
          accentColor: 0x45f3ff,
          style: 'laser-bar',
          teleportHint: true,
        },
        {
          id: `end-${idx}-g1`,
          kind: 'rect',
          x: midX - 4.5,
          y: 3.35 * flip,
          width: 1.35,
          height: 4.3,
          accentColor: 0xff3b9a,
          style: 'circuit-pillar',
        },
        {
          id: `end-${idx}-g2`,
          kind: 'rect',
          x: midX + 4.5,
          y: -3.35 * flip,
          width: 1.35,
          height: 4.3,
          accentColor: 0xffb020,
          style: 'circuit-pillar',
        },
      );
      cols.push(
        { id: `end-${idx}-c0`, x: midX - 4.5, y: -2.2 * flip },
        { id: `end-${idx}-c1`, x: midX + 4.5, y: 2.2 * flip },
      );
      chunkLength = railW + 12;
    } else if (pattern === 3) {
      // Waveform Phase Gate pair
      const s1: WaveShape =
        ALL_WAVE_SHAPES[Math.floor(this.rng() * ALL_WAVE_SHAPES.length)];
      const s2: WaveShape =
        ALL_WAVE_SHAPES[Math.floor(this.rng() * ALL_WAVE_SHAPES.length)];
      obs.push(
        {
          id: `end-${idx}-pg1`,
          kind: 'rect',
          x: x0 + 6,
          y: 0,
          width: 1.0,
          height: 9.6,
          requiredShape: s1,
          style: 'phase-gate',
        },
        {
          id: `end-${idx}-pg2`,
          kind: 'rect',
          x: x0 + 19,
          y: 0,
          width: 1.0,
          height: 9.6,
          requiredShape: s2,
          style: 'phase-gate',
        },
      );
      cols.push(
        { id: `end-${idx}-c0`, x: x0 + 6, y: 0 },
        { id: `end-${idx}-c1`, x: x0 + 19, y: 0 },
      );
      chunkLength = 28;
    } else if (pattern === 4) {
      // Shatterable Barrier wall (slice through with Saw or Square!)
      obs.push(
        {
          id: `end-${idx}-sh1`,
          kind: 'rect',
          x: x0 + 8,
          y: 0,
          width: 1.15,
          height: 9.2,
          shatterable: true,
          accentColor: 0xff9f1c,
          style: 'shatter-wall',
        },
        {
          id: `end-${idx}-bl1`,
          kind: 'rect',
          x: x0 + 20,
          y: 2.6,
          width: 1.25,
          height: 5.0,
          angleDeg: 24,
          accentColor: 0x3bf5d0,
          style: 'angled-blade',
        },
      );
      cols.push(
        { id: `end-${idx}-c0`, x: x0 + 8, y: 0 },
        { id: `end-${idx}-c1`, x: x0 + 20, y: -2.1 },
      );
      chunkLength = 29;
    } else if (pattern === 5) {
      // Orbiting satellite cluster
      const spd = (this.rng() > 0.5 ? 1 : -1) * (1.2 + difficulty * 0.4);
      obs.push(
        {
          id: `end-${idx}-orbA`,
          kind: 'circle',
          x: x0 + 10,
          y: 0,
          radius: 0.85,
          orbitRadius: 2.1,
          orbitSpeed: spd,
          orbitPhase: 0,
          accentColor: 0x58a6ff,
          style: 'circuit-node',
        },
        {
          id: `end-${idx}-orbB`,
          kind: 'circle',
          x: x0 + 10,
          y: 0,
          radius: 0.85,
          orbitRadius: 2.1,
          orbitSpeed: spd,
          orbitPhase: Math.PI,
          accentColor: 0xff3b9a,
          style: 'circuit-node',
        },
      );
      cols.push({ id: `end-${idx}-c0`, x: x0 + 10, y: 0 });
      chunkLength = 22;
    } else if (pattern === 6) {
      // Interference wave zone with gentle alternating gates
      zones.push({
        id: `end-${idx}-iz`,
        kind: 'interference',
        xStart: x0,
        xEnd: x0 + 30,
        carrierAmplitude: 1.05,
        carrierFrequency: 0.34,
        carrierSpeed: 1.0,
        label: 'INTERFERENCE FIELD',
      });
      obs.push(
        {
          id: `end-${idx}-ip1`,
          kind: 'rect',
          x: x0 + 10,
          y: 3.1,
          width: 1.3,
          height: 4.7,
          accentColor: 0xd980ff,
          style: 'circuit-pillar',
        },
        {
          id: `end-${idx}-ip2`,
          kind: 'rect',
          x: x0 + 22,
          y: -3.1,
          width: 1.3,
          height: 4.7,
          accentColor: 0x57f7ff,
          style: 'circuit-pillar',
        },
      );
      cols.push(
        { id: `end-${idx}-c0`, x: x0 + 10, y: -2.0 },
        { id: `end-${idx}-c1`, x: x0 + 22, y: 2.0 },
      );
      chunkLength = 34;
    } else if (pattern === 7) {
      // Beat-synced Pulsing Laser pair
      obs.push(
        {
          id: `end-${idx}-las1`,
          kind: 'rect',
          x: x0 + 8,
          y: 0,
          width: 0.8,
          height: 8.8,
          pulseBeats: 4,
          pulseDuty: 0.42,
          pulsePhase: 0,
          accentColor: 0xff3b9a,
          style: 'pulsing-laser',
        },
        {
          id: `end-${idx}-las2`,
          kind: 'rect',
          x: x0 + 20,
          y: 0,
          width: 0.8,
          height: 8.8,
          pulseBeats: 4,
          pulseDuty: 0.42,
          pulsePhase: 2,
          accentColor: 0x57f7ff,
          style: 'pulsing-laser',
        },
      );
      cols.push(
        { id: `end-${idx}-c0`, x: x0 + 8, y: 0 },
        { id: `end-${idx}-c1`, x: x0 + 20, y: 0 },
      );
      chunkLength = 29;
    } else {
      // Expanding Harmonic Rings + Boost Zone sprint
      zones.push({
        id: `end-${idx}-bz`,
        kind: 'boost',
        xStart: x0,
        xEnd: x0 + 26,
        factor: 1.28,
        label: 'TURBO BOOST ZONE',
      });
      obs.push(
        {
          id: `end-${idx}-er1`,
          kind: 'circle',
          x: x0 + 10,
          y: 1.5,
          radius: 1.0,
          expandMinRadius: 0.7,
          expandMaxRadius: 1.85,
          expandBeats: 3,
          expandPhase: 0,
          accentColor: 0x58a6ff,
          style: 'expanding-ring',
        },
        {
          id: `end-${idx}-er2`,
          kind: 'circle',
          x: x0 + 22,
          y: -1.5,
          radius: 1.0,
          expandMinRadius: 0.7,
          expandMaxRadius: 1.85,
          expandBeats: 3,
          expandPhase: 1.5,
          accentColor: 0x3bf5d0,
          style: 'expanding-ring',
        },
      );
      cols.push(
        { id: `end-${idx}-c0`, x: x0 + 10, y: -2.0 },
        { id: `end-${idx}-c1`, x: x0 + 22, y: 2.0 },
      );
      chunkLength = 31;
    }

    // Periodically spawn a helpful Power-Up every 4 chunks
    if (idx > 0 && idx % 4 === 0) {
      const puKinds: PowerUpDef['kind'][] = ['shield', 'magnet', 'ghost'];
      const kind = puKinds[Math.floor(this.rng() * puKinds.length)];
      powerups.push({
        id: `end-${idx}-pu`,
        kind,
        x: x0 - 4,
        y: (this.rng() - 0.5) * 3.2,
      });
    }

    this.cursorX = x0 + chunkLength;
    return {
      nextX: this.cursorX,
      obstacles: obs,
      collectibles: cols,
      zones,
      powerups,
    };
  }
}

export function createEndlessLevelDef(isDaily: boolean): {
  level: LevelDef;
  seed: number;
} {
  const dateKey = getTodayDateKey();
  const seed = isDaily
    ? hashStringToSeed(`wavescape-daily-${dateKey}`)
    : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;

  const level: LevelDef = {
    id: isDaily ? `daily-${dateKey}` : 'endless-arcade',
    index: isDaily ? 99 : 98,
    name: isDaily ? `DAILY // ${dateKey}` : 'ENDLESS OVERDRIVE',
    badge: isDaily ? 'DAILY SEED' : 'ARCADE',
    subtitle: isDaily
      ? `DAILY RUN ${dateKey} — SAME SEED FOR EVERYONE`
      : 'ENDLESS PROCEDURAL CIRCUIT — SURVIVE AS FAR AS YOU CAN',
    description:
      'Procedural wave-solvable obstacle chunks with escalating speed, power-ups, phase gates, and interference zones.',
    mechanicsTags: ['Procedural', 'All Abilities', 'High Score'],
    length: 99999,
    bpm: 124,
    musicTheme: isDaily ? 'lydian-elegance' : 'cyber-interference',
    isEndless: true,
    endlessSeedLabel: isDaily ? dateKey : `#${seed.toString(16).slice(0, 6)}`,
    initialWave: {
      shape: 'sine',
      amplitude: 2.2,
      frequency: 0.82,
      speed: 3.4,
      offset: 0,
      phaseRad: 0,
      baselineY: 0,
    },
    limits: {
      minAmplitude: 0.25,
      maxAmplitude: 3.85,
      minFrequency: 0.34,
      maxFrequency: 2.2,
    },
    initialPermissions: {
      amplitude: true,
      frequency: true,
      shapes: ['sine', 'triangle', 'saw', 'square', 'pulse'],
      focus: true,
      phaseInvert: true,
      baselineShift: true,
      flatline: true,
      overclock: true,
      harmonicBlend: true,
    },
    backgroundStops: [
      { t: 0.0, topColor: 0x16123a, bottomColor: 0x204d69 },
      { t: 0.25, topColor: 0x35144a, bottomColor: 0x1c6966 },
      { t: 0.5, topColor: 0x122645, bottomColor: 0x6b265e },
      { t: 0.75, topColor: 0x1c3a40, bottomColor: 0x3d2266 },
      { t: 1.0, topColor: 0x16123a, bottomColor: 0x204d69 },
    ],
    obstacles: [],
    switches: [],
    zones: [],
    powerups: [],
    collectibles: [],
    checkpoints: [],
    activators: [],
    tutorials: [
      {
        id: 'end-tut',
        x: 1,
        title: isDaily ? `DAILY RUN (${dateKey})` : 'ENDLESS OVERDRIVE',
        hintKeyboard:
          'All tools unlocked: A/D Freq • W/S Amp • H/J/K/L Shapes • F Invert • Shift Focus • Q/E Rail Shift',
        hintGamepad:
          'All tools unlocked: Stick Freq/Amp • A/B/X/Y Shapes • LB Invert • LT Focus',
        hintTouch:
          'Pinch ↔ Freq / ↕ Amp • Drag/Rail Axis • Tap Shapes • Hold FOCUS / FLAT / BOOST • Tap 180°',
        action: 'timed',
      },
    ],
  };

  return { level, seed };
}
