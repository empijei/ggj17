import type {
  MusicThemeId,
  WaveLimits,
  WaveShape,
  WaveState,
} from '../types.ts';
import { clamp } from '../wave/waveMath.ts';

/**
 * Procedural Web Audio soundtrack & SFX engine driven by live wave state,
 * with distinct musical themes per level (key, chord progression, arpeggio, & groove).
 *
 * - Scale-quantized harmony ensures live frequency modulation always sounds pleasant.
 * - Wave Shape morphs the arpeggio synth timbre (Sine bell, Tri pluck, Saw lead, Square pulse).
 * - Wave Frequency modulates filter brightness, shimmer octave, & hi-hat sparkle.
 * - Wave Amplitude modulates bass warmth, atmospheric pad depth, & delay wet mix.
 * - Pause smoothly muffles the master filter; Focus / Respawn slow-mo bends tempo & warmth.
 */

interface ChordDef {
  rootMidi: number;
  padMidi: number[];
  arpMidi: number[];
}

interface MusicThemeDef {
  progression: ChordDef[];
  arpPattern: number[];
  bassSteps: number[];
  pickupScale: number[];
}

const MUSIC_THEMES: Record<MusicThemeId, MusicThemeDef> = {
  // Level 1: D Dorian — warm, open, inviting tutorial synthwave
  'dorian-calm': {
    progression: [
      {
        rootMidi: 38, // D2
        padMidi: [50, 57, 60, 64],
        arpMidi: [62, 65, 69, 72, 74, 76, 79, 81],
      },
      {
        rootMidi: 34, // Bb1
        padMidi: [46, 53, 57, 62],
        arpMidi: [58, 62, 65, 69, 70, 74, 77, 81],
      },
      {
        rootMidi: 36, // C2
        padMidi: [48, 55, 60, 62],
        arpMidi: [60, 64, 67, 69, 72, 74, 76, 79],
      },
      {
        rootMidi: 33, // A1
        padMidi: [45, 52, 57, 60],
        arpMidi: [57, 60, 64, 67, 69, 72, 74, 76],
      },
    ],
    arpPattern: [0, 2, 4, 2, 1, 3, 5, 3, 2, 4, 6, 4, 3, 5, 4, 2],
    bassSteps: [0, 6, 8, 12],
    pickupScale: [74, 77, 79, 81, 84, 86, 89, 93],
  },

  // Level 2: F# Minor — deeper hypnotic corridor groove
  'fsharp-pulse': {
    progression: [
      {
        rootMidi: 42, // F#2
        padMidi: [54, 57, 61, 66],
        arpMidi: [66, 69, 73, 76, 78, 81, 83, 85],
      },
      {
        rootMidi: 38, // D2
        padMidi: [50, 54, 57, 61],
        arpMidi: [62, 66, 69, 73, 74, 78, 81, 85],
      },
      {
        rootMidi: 40, // E2
        padMidi: [52, 56, 59, 64],
        arpMidi: [64, 68, 71, 73, 76, 78, 80, 83],
      },
      {
        rootMidi: 37, // C#2
        padMidi: [49, 52, 56, 61],
        arpMidi: [61, 64, 68, 71, 73, 76, 78, 80],
      },
    ],
    arpPattern: [0, 1, 3, 4, 2, 4, 5, 3, 0, 2, 4, 6, 5, 4, 2, 1],
    bassSteps: [0, 3, 6, 8, 11, 14],
    pickupScale: [78, 81, 83, 85, 88, 90, 93, 97],
  },

  // Level 3: A Minor — crisp geometric electronic bounce
  'neon-shapes': {
    progression: [
      {
        rootMidi: 33, // A1
        padMidi: [45, 52, 55, 60],
        arpMidi: [57, 60, 64, 67, 69, 72, 76, 79],
      },
      {
        rootMidi: 41, // F2
        padMidi: [53, 57, 60, 64],
        arpMidi: [65, 69, 72, 76, 77, 81, 84, 88],
      },
      {
        rootMidi: 36, // C2
        padMidi: [48, 55, 59, 64],
        arpMidi: [60, 64, 67, 71, 72, 76, 79, 83],
      },
      {
        rootMidi: 43, // G2
        padMidi: [55, 59, 62, 67],
        arpMidi: [62, 67, 71, 74, 76, 79, 83, 86],
      },
    ],
    arpPattern: [0, 4, 2, 5, 1, 4, 3, 6, 2, 5, 3, 7, 4, 2, 5, 1],
    bassSteps: [0, 4, 6, 8, 12, 14],
    pickupScale: [69, 72, 74, 76, 79, 81, 84, 88],
  },

  // Level 4: E Lydian — soaring cosmic elegance
  'lydian-elegance': {
    progression: [
      {
        rootMidi: 40, // E2
        padMidi: [52, 59, 63, 66],
        arpMidi: [64, 68, 71, 75, 76, 78, 80, 83],
      },
      {
        rootMidi: 42, // F#2
        padMidi: [54, 58, 61, 64],
        arpMidi: [66, 70, 73, 76, 78, 80, 82, 85],
      },
      {
        rootMidi: 37, // C#2
        padMidi: [49, 56, 59, 63],
        arpMidi: [61, 64, 68, 71, 73, 75, 76, 80],
      },
      {
        rootMidi: 35, // B1
        padMidi: [47, 54, 59, 63],
        arpMidi: [59, 63, 66, 71, 73, 75, 78, 83],
      },
    ],
    arpPattern: [0, 2, 3, 5, 4, 6, 5, 3, 1, 3, 4, 6, 7, 5, 4, 2],
    bassSteps: [0, 6, 8, 14],
    pickupScale: [76, 78, 80, 83, 85, 88, 90, 95],
  },

  // Level 5: C Minor — driving cyberpunk interference
  'cyber-interference': {
    progression: [
      {
        rootMidi: 36, // C2
        padMidi: [48, 55, 58, 62],
        arpMidi: [60, 63, 67, 70, 72, 74, 75, 79],
      },
      {
        rootMidi: 32, // Ab1
        padMidi: [44, 51, 55, 60],
        arpMidi: [56, 60, 63, 67, 68, 72, 75, 79],
      },
      {
        rootMidi: 34, // Bb1
        padMidi: [46, 53, 58, 60],
        arpMidi: [58, 62, 65, 68, 70, 72, 74, 77],
      },
      {
        rootMidi: 31, // G1
        padMidi: [43, 50, 55, 58],
        arpMidi: [55, 58, 62, 65, 67, 70, 74, 77],
      },
    ],
    arpPattern: [0, 2, 1, 4, 3, 5, 4, 6, 0, 3, 2, 5, 4, 7, 6, 3],
    bassSteps: [0, 2, 6, 8, 10, 14],
    pickupScale: [72, 75, 77, 79, 82, 84, 87, 91],
  },

  // Chapter 3: G Minor — crisp chiptune-meets-electro PWM synthwave
  'pwm-synth': {
    progression: [
      {
        rootMidi: 43, // G2
        padMidi: [55, 58, 62, 65],
        arpMidi: [67, 70, 74, 77, 79, 82, 84, 86],
      },
      {
        rootMidi: 39, // Eb2
        padMidi: [51, 55, 58, 62],
        arpMidi: [63, 67, 70, 74, 75, 79, 82, 86],
      },
      {
        rootMidi: 41, // F2
        padMidi: [53, 57, 60, 65],
        arpMidi: [65, 69, 72, 74, 77, 79, 81, 84],
      },
      {
        rootMidi: 38, // D2
        padMidi: [50, 54, 57, 62],
        arpMidi: [62, 66, 69, 72, 74, 78, 81, 86],
      },
    ],
    arpPattern: [0, 3, 2, 5, 4, 7, 5, 3, 1, 4, 3, 6, 5, 7, 6, 2],
    bassSteps: [0, 3, 4, 8, 10, 12, 14],
    pickupScale: [74, 77, 79, 82, 84, 86, 89, 91],
  },

  // Chapter 4 Finale: D Phrygian/Minor — high-energy heroic singularity anthem
  'singularity-overdrive': {
    progression: [
      {
        rootMidi: 38, // D2
        padMidi: [50, 57, 62, 65],
        arpMidi: [62, 65, 69, 72, 74, 77, 81, 86],
      },
      {
        rootMidi: 39, // Eb2 (Phrygian tension!)
        padMidi: [51, 55, 58, 63],
        arpMidi: [63, 67, 70, 74, 75, 79, 82, 87],
      },
      {
        rootMidi: 36, // C2
        padMidi: [48, 55, 58, 62],
        arpMidi: [60, 63, 67, 70, 72, 75, 79, 84],
      },
      {
        rootMidi: 33, // A1
        padMidi: [45, 52, 55, 61],
        arpMidi: [57, 61, 64, 67, 69, 73, 76, 81],
      },
    ],
    arpPattern: [0, 4, 2, 6, 3, 5, 4, 7, 1, 5, 3, 7, 4, 6, 5, 2],
    bassSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    pickupScale: [74, 77, 81, 84, 86, 89, 93, 98],
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  private running = false;
  private muted = false;
  private paused = false;
  private masterVolume = 0.72;
  private musicVolume = 0.78;
  private sfxVolume = 0.92;
  private bpm = 108;
  private themeId: MusicThemeId = 'dorian-calm';
  private timeScale = 1;
  private pickupStreak = 0;
  private lastPickupTime = 0;

  private waveShape: WaveShape = 'sine';
  private normFreq = 0.4;
  private normAmp = 0.5;

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
      this.setupGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private setupGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.16;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;

    this.masterFilter = ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 14000;
    this.masterFilter.Q.value = 0.7;

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicVolume;

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxVolume;

    this.delayNode = ctx.createDelay(1.0);
    this.delayNode.delayTime.value = (60 / this.bpm) * 0.75;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.34;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2600;

    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.24;

    this.musicBus.connect(this.masterFilter);
    this.musicBus.connect(this.delaySend);
    this.delaySend.connect(this.delayNode);
    this.delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(this.delayNode);
    delayFilter.connect(this.masterFilter);

    this.sfxBus.connect(compressor);
    this.masterFilter.connect(compressor);
    compressor.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.5);
    this.noiseBuffer = ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  startMusic(bpm = 108, theme: MusicThemeId = 'dorian-calm'): void {
    this.bpm = bpm;
    this.themeId = theme;
    this.unlock();
    if (!this.ctx) return;

    if (this.delayNode) {
      this.delayNode.delayTime.setTargetAtTime(
        (60 / this.bpm) * 0.75,
        this.ctx.currentTime,
        0.1,
      );
    }

    if (this.running) {
      // Smoothly switch theme on next bar boundary without clicking
      this.stepIndex = 0;
      return;
    }

    this.running = true;
    this.stepIndex = 0;
    this.nextStepTime = this.ctx.currentTime + 0.06;
    this.schedulerTimer = window.setInterval(() => this.schedulerTick(), 25);
  }

  stopMusic(): void {
    this.running = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  setVolumes(master: number, music: number, sfx: number): void {
    this.masterVolume = clamp(master, 0, 1);
    this.musicVolume = clamp(music, 0, 1);
    this.sfxVolume = clamp(sfx, 0, 1);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.masterVolume,
        now,
        0.04,
      );
    }
    if (this.musicBus) {
      this.musicBus.gain.setTargetAtTime(
        this.paused ? this.musicVolume * 0.55 : this.musicVolume,
        now,
        0.04,
      );
    }
    if (this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(this.sfxVolume, now, 0.04);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.ctx && this.masterFilter && this.musicBus) {
      const now = this.ctx.currentTime;
      this.masterFilter.frequency.setTargetAtTime(
        paused ? 380 : 14000,
        now,
        0.08,
      );
      this.musicBus.gain.setTargetAtTime(
        paused ? this.musicVolume * 0.55 : this.musicVolume,
        now,
        0.08,
      );
    }
  }

  updateWaveState(
    wave: WaveState,
    limits: WaveLimits,
    timeScale: number,
  ): void {
    this.waveShape = wave.shape;
    this.normFreq = clamp(
      (wave.frequency - limits.minFrequency) /
        Math.max(0.001, limits.maxFrequency - limits.minFrequency),
      0,
      1,
    );
    this.normAmp = clamp(
      (wave.amplitude - limits.minAmplitude) /
        Math.max(0.001, limits.maxAmplitude - limits.minAmplitude),
      0,
      1,
    );
    this.timeScale = clamp(timeScale, 0.45, 1.5);

    if (this.ctx && this.delaySend) {
      const wet = 0.16 + this.normAmp * 0.2;
      this.delaySend.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.08);
    }

    // Subtle filter warmth during Focus slow-motion (when not paused)
    if (this.ctx && this.masterFilter && !this.paused) {
      const targetCutoff = this.timeScale < 0.85 ? 2400 : 14000;
      this.masterFilter.frequency.setTargetAtTime(
        targetCutoff,
        this.ctx.currentTime,
        0.07,
      );
    }
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.running) return;
    const theme = MUSIC_THEMES[this.themeId];
    const lookahead = 0.12;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(theme, this.stepIndex, this.nextStepTime);
      const effectiveBpm = this.bpm * (0.62 + 0.38 * this.timeScale);
      const sixteenthDur = 60 / effectiveBpm / 4;
      this.nextStepTime += sixteenthDur;
      this.stepIndex = (this.stepIndex + 1) % (theme.progression.length * 16);
    }
  }

  private scheduleStep(
    theme: MusicThemeDef,
    step: number,
    time: number,
  ): void {
    if (!this.ctx || !this.musicBus) return;

    const bar = Math.floor(step / 16) % theme.progression.length;
    const stepInBar = step % 16;
    const chord = theme.progression[bar];
    const sixteenth = 60 / this.bpm / 4;

    if (stepInBar === 0) {
      this.triggerPad(chord.padMidi, time, sixteenth * 16.5);
    }

    if (theme.bassSteps.includes(stepInBar)) {
      const accent = stepInBar === 0 || stepInBar === 8 ? 1.0 : 0.72;
      this.triggerBass(chord.rootMidi, time, sixteenth * 2.4, accent);
    }

    const isEighth = stepInBar % 2 === 0;
    const playArp = !this.paused && (isEighth || this.normFreq > 0.42);
    if (playArp) {
      const baseIdx = theme.arpPattern[stepInBar % theme.arpPattern.length];
      const idxShift = this.normFreq > 0.72 ? 1 : 0;
      const noteIdx = Math.min(chord.arpMidi.length - 1, baseIdx + idxShift);
      let midi = chord.arpMidi[noteIdx];
      if (!isEighth && this.normFreq > 0.78) {
        midi += 12;
      }
      const velocity = isEighth ? 0.85 : 0.42 + (this.normFreq - 0.42) * 0.6;
      this.triggerWaveArp(midi, time, sixteenth * 1.7, velocity);
    }

    if (!this.paused) {
      if (stepInBar === 0 || stepInBar === 8) {
        this.triggerSoftKick(time);
      }
      if (
        stepInBar % 4 === 2 ||
        (this.normFreq > 0.55 && stepInBar % 2 === 1)
      ) {
        const hatGain = stepInBar % 4 === 2 ? 0.045 : 0.022;
        this.triggerSoftHat(time, hatGain);
      }
    }
  }

  private triggerPad(midiNotes: number[], time: number, dur: number): void {
    if (!this.ctx || !this.musicBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      650 + this.normAmp * 950 + this.normFreq * 400,
      time,
    );
    filter.Q.value = 0.6;

    const env = this.ctx.createGain();
    const peak = 0.055 + this.normAmp * 0.05;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.55);
    env.gain.setValueAtTime(peak * 0.85, time + dur - 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    filter.connect(env);
    env.connect(this.musicBus);

    for (let i = 0; i < midiNotes.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiToHz(midiNotes[i]), time);
      osc.detune.setValueAtTime((i - 1.5) * 4.5, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  private triggerBass(
    midi: number,
    time: number,
    dur: number,
    accent: number,
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToHz(midi), time);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(midiToHz(midi), time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220 + this.normAmp * 320, time);
    filter.frequency.exponentialRampToValueAtTime(140, time + dur);

    const env = this.ctx.createGain();
    const level = (0.14 + this.normAmp * 0.09) * accent;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(level, time + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.03);
    sub.stop(time + dur + 0.03);
  }

  private triggerWaveArp(
    midi: number,
    time: number,
    dur: number,
    velocity: number,
  ): void {
    if (!this.ctx || !this.musicBus) return;

    const freqHz = midiToHz(midi);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';

    let baseLevel = 0.095;
    let cutoffBase = 1100;

    switch (this.waveShape) {
      case 'sine': {
        osc.type = 'sine';
        baseLevel = 0.11;
        cutoffBase = 2400;
        const over = this.ctx.createOscillator();
        const overGain = this.ctx.createGain();
        over.type = 'sine';
        over.frequency.setValueAtTime(freqHz * 2, time);
        overGain.gain.setValueAtTime(0.18, time);
        over.connect(overGain);
        overGain.connect(filter);
        over.start(time);
        over.stop(time + dur + 0.02);
        break;
      }
      case 'triangle': {
        osc.type = 'triangle';
        baseLevel = 0.105;
        cutoffBase = 1800;
        break;
      }
      case 'saw': {
        osc.type = 'sawtooth';
        baseLevel = 0.062;
        cutoffBase = 950;
        filter.Q.value = 2.4;
        break;
      }
      case 'square': {
        osc.type = 'square';
        baseLevel = 0.052;
        cutoffBase = 880;
        filter.Q.value = 1.6;
        break;
      }
      case 'pulse': {
        osc.type = 'square';
        baseLevel = 0.056;
        cutoffBase = 1350;
        filter.Q.value = 2.8;
        // Thin metallic PWM shimmer octave
        const over = this.ctx.createOscillator();
        const overGain = this.ctx.createGain();
        over.type = 'triangle';
        over.frequency.setValueAtTime(freqHz * 3, time);
        overGain.gain.setValueAtTime(0.14, time);
        over.connect(overGain);
        overGain.connect(filter);
        over.start(time);
        over.stop(time + dur + 0.02);
        break;
      }
    }

    osc.frequency.setValueAtTime(freqHz, time);

    const brightCutoff = cutoffBase + this.normFreq * 2600 + this.normAmp * 600;
    filter.frequency.setValueAtTime(brightCutoff, time);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(320, brightCutoff * 0.35),
      time + dur,
    );

    const env = this.ctx.createGain();
    const peak = baseLevel * velocity * (0.72 + this.normAmp * 0.38);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);

    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private triggerSoftKick(time: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.16, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

    osc.connect(env);
    env.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private triggerSoftHat(time: number, gainPeak: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6500 + this.normFreq * 2500, time);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gainPeak, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.musicBus);
    src.start(time);
    src.stop(time + 0.055);
  }

  // -------------------- Procedural Gameplay SFX --------------------

  playPickup(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPickupTime < 2.2) {
      this.pickupStreak = Math.min(7, this.pickupStreak + 1);
    } else {
      this.pickupStreak = 0;
    }
    this.lastPickupTime = now;

    const scale = MUSIC_THEMES[this.themeId].pickupScale;
    const midi = scale[this.pickupStreak % scale.length];
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(midiToHz(midi), now);
    osc2.frequency.setValueAtTime(midiToHz(midi + 7), now + 0.045);

    const env1 = this.ctx.createGain();
    env1.gain.setValueAtTime(0.0001, now);
    env1.gain.linearRampToValueAtTime(0.16, now + 0.008);
    env1.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    const env2 = this.ctx.createGain();
    env2.gain.setValueAtTime(0.0001, now + 0.045);
    env2.gain.linearRampToValueAtTime(0.1, now + 0.055);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc1.connect(env1);
    env1.connect(this.sfxBus);
    osc2.connect(env2);
    env2.connect(this.sfxBus);

    osc1.start(now);
    osc1.stop(now + 0.34);
    osc2.start(now + 0.045);
    osc2.stop(now + 0.38);
  }

  playPowerUp(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const base = MUSIC_THEMES[this.themeId].pickupScale;
    [base[0], base[2], base[4]].forEach((m, i) => {
      if (!this.ctx || !this.sfxBus) return;
      const t = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToHz(m), t);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.14, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }

  playShieldBreak(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.24);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.2, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playShapeSwitch(shape: WaveShape): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const map: Record<WaveShape, { type: OscillatorType; midi: number }> = {
      sine: { type: 'sine', midi: 69 },
      triangle: { type: 'triangle', midi: 72 },
      saw: { type: 'sawtooth', midi: 74 },
      square: { type: 'square', midi: 76 },
      pulse: { type: 'square', midi: 81 },
    };
    const cfg = map[shape];
    osc.type = cfg.type;
    osc.frequency.setValueAtTime(midiToHz(cfg.midi), now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.09, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playPhaseInvert(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.16);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.12, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playPhaseTeleport(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.065);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.065, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playWarpPortal(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(280, now);
    osc1.frequency.exponentialRampToValueAtTime(1120, now + 0.22);
    osc2.frequency.setValueAtTime(560, now);
    osc2.frequency.exponentialRampToValueAtTime(1680, now + 0.22);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc1.connect(env);
    osc2.connect(env);
    env.connect(this.sfxBus);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.3);
    osc2.stop(now + 0.3);
  }

  playShatter(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.16, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.2);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1800, now);
      const nEnv = this.ctx.createGain();
      nEnv.gain.setValueAtTime(0.14, now);
      nEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      src.connect(hp);
      hp.connect(nEnv);
      nEnv.connect(this.sfxBus);
      src.start(now);
      src.stop(now + 0.17);
    }
  }

  playSwitchTrigger(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    [76, 83].forEach((m, i) => {
      if (!this.ctx || !this.sfxBus) return;
      const t = now + i * 0.05;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToHz(m), t);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.15, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playPhaseGatePass(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.14);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.08, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playCheckpoint(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const scale = MUSIC_THEMES[this.themeId].pickupScale;
    const notes = [scale[0] - 12, scale[2] - 12, scale[0], scale[1]];
    notes.forEach((m, i) => {
      if (!this.ctx || !this.sfxBus) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToHz(m), t);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.12, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  playDeath(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.34);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.34);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.24, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.38);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.Q.value = 1.4;

      const nEnv = this.ctx.createGain();
      nEnv.gain.setValueAtTime(0.18, now);
      nEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      src.connect(bp);
      bp.connect(nEnv);
      nEnv.connect(this.sfxBus);
      src.start(now);
      src.stop(now + 0.25);
    }
  }

  playLevelComplete(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const scale = MUSIC_THEMES[this.themeId].pickupScale;
    const notes = [scale[0] - 12, scale[1] - 12, scale[3] - 12, scale[0], scale[2], scale[4]];
    notes.forEach((m, i) => {
      if (!this.ctx || !this.sfxBus) return;
      const t = now + i * 0.08;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToHz(m), t);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.14, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);

      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }
}
