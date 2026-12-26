import type { WaveLimits, WaveShape, WaveState } from '../types.ts';
import { clamp } from '../wave/waveMath.ts';

/**
 * Procedural Web Audio soundtrack & SFX engine driven by live wave state.
 *
 * Musical design:
 * - Key: D Dorian / Minor 9 synthwave progression (Dm9 -> BbMaj7 -> C6/9 -> Am7)
 * - Every melodic note is strictly quantized to the active chord/scale so
 *   continuous frequency modulation sounds lush, fluid, and harmonious.
 * - Wave Shape morphs the arpeggio synth timbre:
 *     sine     -> warm glassy bell (sine + soft 2nd harmonic)
 *     triangle -> mellow wooden synth pluck
 *     saw      -> lush filtered synthwave sawtooth
 *     square   -> crisp softened retro pulse
 * - Wave Frequency modulates filter cutoff brightness, shimmer octave, & hi-hat sparkle.
 * - Wave Amplitude modulates bass warmth, atmospheric pad depth, & echo wet mix.
 * - Pause smoothly sweeps the master filter down to an ambient muffled pulse.
 * - Respawn slow-mo smoothly bends the step tempo & warmth.
 */

interface ChordDef {
  rootMidi: number;
  padMidi: number[];
  arpMidi: number[];
}

// D minor / Dorian progression — warm, atmospheric, uplifting electronic mood
const PROGRESSION: ChordDef[] = [
  {
    rootMidi: 38, // D2
    padMidi: [50, 57, 60, 64], // D3 A3 C4 E4 (Dm9)
    arpMidi: [62, 65, 69, 72, 74, 76, 79, 81], // D4 F4 A4 C5 D5 E5 G5 A5
  },
  {
    rootMidi: 34, // Bb1
    padMidi: [46, 53, 57, 62], // Bb2 F3 A3 D4 (BbMaj7)
    arpMidi: [58, 62, 65, 69, 70, 74, 77, 81],
  },
  {
    rootMidi: 36, // C2
    padMidi: [48, 55, 60, 62], // C3 G3 C4 D4 (Cadd9)
    arpMidi: [60, 64, 67, 69, 72, 74, 76, 79],
  },
  {
    rootMidi: 33, // A1
    padMidi: [45, 52, 57, 60], // A2 E3 A3 C4 (Am7)
    arpMidi: [57, 60, 64, 67, 69, 72, 74, 76],
  },
];

// Gentle, hypnotic 16-step arp pattern indices
const ARP_PATTERN = [0, 2, 4, 2, 1, 3, 5, 3, 2, 4, 6, 4, 3, 5, 4, 2];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  private running = false;
  private muted = false;
  private paused = false;
  private bpm = 116;
  private timeScale = 1;
  private pickupStreak = 0;
  private lastPickupTime = 0;

  // Live wave parameters mirrored into audio engine
  private waveShape: WaveShape = 'sine';
  private normFreq = 0.4; // 0..1
  private normAmp = 0.5; // 0..1

  /**
   * Must be invoked inside a user gesture (click/keydown) to unlock AudioContext.
   */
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
    this.masterGain.gain.value = this.muted ? 0 : 0.72;

    this.masterFilter = ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 14000;
    this.masterFilter.Q.value = 0.7;

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.78;

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.92;

    // Warm dotted-eighth stereo-style feedback delay for atmospheric depth
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = (60 / this.bpm) * 0.75;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.34;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2600;

    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.24;

    this.musicBus.connect(this.masterFilter);
    this.musicBus.connect(this.delaySend);
    this.delaySend.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delay);
    delayFilter.connect(this.masterFilter);

    this.sfxBus.connect(compressor);
    this.masterFilter.connect(compressor);
    compressor.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-generate short white noise buffer for percussion & shatter SFX
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.5);
    this.noiseBuffer = ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  startMusic(bpm = 116): void {
    this.bpm = bpm;
    this.unlock();
    if (!this.ctx || this.running) return;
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

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.72,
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
      // Smoothly muffle the music into a warm ambient pulse when paused
      this.masterFilter.frequency.setTargetAtTime(
        paused ? 380 : 14000,
        now,
        0.08,
      );
      this.musicBus.gain.setTargetAtTime(paused ? 0.45 : 0.78, now, 0.08);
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
    this.timeScale = clamp(timeScale, 0.5, 1.5);

    if (this.ctx && this.delaySend) {
      const wet = 0.16 + this.normAmp * 0.2;
      this.delaySend.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.08);
    }
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.running) return;
    const lookahead = 0.12;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.stepIndex, this.nextStepTime);
      const effectiveBpm = this.bpm * (0.65 + 0.35 * this.timeScale);
      const sixteenthDur = 60 / effectiveBpm / 4;
      this.nextStepTime += sixteenthDur;
      this.stepIndex = (this.stepIndex + 1) % (PROGRESSION.length * 16);
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx || !this.musicBus) return;

    const bar = Math.floor(step / 16) % PROGRESSION.length;
    const stepInBar = step % 16;
    const chord = PROGRESSION[bar];
    const sixteenth = 60 / this.bpm / 4;

    // 1. Lush pad chord on the downbeat of every bar
    if (stepInBar === 0) {
      this.triggerPad(chord.padMidi, time, sixteenth * 16.5);
    }

    // 2. Warm sub-bass groove (steps 0, 6, 8, 12, 14)
    if (
      stepInBar === 0 ||
      stepInBar === 6 ||
      stepInBar === 8 ||
      stepInBar === 12
    ) {
      const accent = stepInBar === 0 || stepInBar === 8 ? 1.0 : 0.72;
      this.triggerBass(chord.rootMidi, time, sixteenth * 2.4, accent);
    }

    // 3. Wave-driven arpeggiator (plays every 8th at low freq, adds shimmering 16ths as freq rises)
    const isEighth = stepInBar % 2 === 0;
    const playArp =
      !this.paused && (isEighth || this.normFreq > 0.42);
    if (playArp) {
      const baseIdx = ARP_PATTERN[stepInBar];
      // Higher frequency reaches gracefully into upper harmonic notes of the chord
      const idxShift = this.normFreq > 0.72 ? 1 : 0;
      const noteIdx = Math.min(chord.arpMidi.length - 1, baseIdx + idxShift);
      let midi = chord.arpMidi[noteIdx];
      if (!isEighth && this.normFreq > 0.78) {
        midi += 12; // gentle upper-octave sparkle on fast 16ths
      }
      const velocity = isEighth ? 0.85 : 0.42 + (this.normFreq - 0.42) * 0.6;
      this.triggerWaveArp(midi, time, sixteenth * 1.7, velocity);
    }

    // 4. Soft electronic percussion (kick on 0 & 8, gentle hat ticks)
    if (!this.paused) {
      if (stepInBar === 0 || stepInBar === 8) {
        this.triggerSoftKick(time);
      }
      if (stepInBar % 4 === 2 || (this.normFreq > 0.55 && stepInBar % 2 === 1)) {
        const hatGain = stepInBar % 4 === 2 ? 0.045 : 0.022;
        this.triggerSoftHat(time, hatGain);
      }
    }
  }

  private triggerPad(midiNotes: number[], time: number, dur: number): void {
    if (!this.ctx || !this.musicBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650 + this.normAmp * 950 + this.normFreq * 400, time);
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

    // Shape the synth timbre to reflect the player's active waveform!
    switch (this.waveShape) {
      case 'sine': {
        osc.type = 'sine';
        baseLevel = 0.11;
        cutoffBase = 2400;
        // Soft glassy 2nd harmonic overtone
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

    // Climb D minor pentatonic chime scale on consecutive pickups!
    const scale = [74, 77, 79, 81, 84, 86, 89, 93];
    const midi = scale[this.pickupStreak];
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

  playShapeSwitch(shape: WaveShape): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const map: Record<WaveShape, { type: OscillatorType; midi: number }> = {
      sine: { type: 'sine', midi: 69 },
      triangle: { type: 'triangle', midi: 72 },
      saw: { type: 'sawtooth', midi: 74 },
      square: { type: 'square', midi: 76 },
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

  playCheckpoint(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const notes = [62, 69, 74, 76]; // D4 A4 D5 E5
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

    // Punchy low sub drop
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

    // Crisp crystalline shatter burst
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
    const notes = [62, 66, 69, 74, 78, 81]; // Bright D Major 9 triumph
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
