import type { KeyBindings, WaveShape } from '../types.ts';
import { DEFAULT_KEY_BINDINGS } from './storage.ts';

export interface InputFrame {
  /** -1 (decrease amplitude) to +1 (increase amplitude) */
  amplitudeAxis: number;
  /** -1 (compress / raise freq) to +1 (stretch / lower freq) — matching original GGJ '17 feel */
  frequencyAxis: number;
  /** Requested waveform shape this frame, if any */
  requestedShape: WaveShape | null;
  /** Edge-triggered 180° phase invert request (F / Gamepad LB or RB) */
  phaseInvertPressed: boolean;
  /** Continuous Focus slow-motion hold (Shift / Gamepad LT) */
  focusHeld: boolean;
  /** Baseline / DC offset shift axis: -1 (down / Q) to +1 (up / E) */
  baselineAxis: number;
  /** Modulation axis (-1 Z to +1 X): PWM duty cycle or Harmonic blend */
  modAxis: number;
  /** Continuous Flatline zero-amplitude beam hold (C / Gamepad R3) */
  flatlineHeld: boolean;
  /** Continuous Overclock speed boost hold (B / Gamepad RT) */
  overclockHeld: boolean;
  /** Direct normalized vertical pinch delta (+ = spread out / raise amp) */
  pinchAmplitudeDelta: number;
  /** Direct normalized horizontal pinch delta (+ = spread out / lower freq) */
  pinchFrequencyDelta: number;
  /** Direct normalized single-finger vertical drag delta for baseline shift */
  touchBaselineDelta: number;
  /** Direct target baseline Y from interactive AXIS rail */
  requestedBaselineY: number | null;
  /** Direct normalized [0..1] modulation target from DUTY/HARM slider */
  requestedModNormalized: number | null;
  /** Edge-triggered pause request */
  pausePressed: boolean;
  /** Edge-triggered quick restart request */
  restartPressed: boolean;
  /** Most recently used input device for adaptive tutorial glyphs */
  activeDevice: 'keyboard' | 'gamepad' | 'touch' | 'pointer';
}

const DIGIT_TO_SHAPE: Record<string, WaveShape> = {
  Digit1: 'sine',
  Digit2: 'triangle',
  Digit3: 'saw',
  Digit4: 'square',
  Digit5: 'pulse',
};

export class InputManager {
  private keys = new Set<string>();
  private bindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  private invertGamepadAmp = false;
  private invertGamepadFreq = false;
  private captureSuppressed = false;

  private queuedShape: WaveShape | null = null;
  private phaseInvertQueued = false;
  private pauseQueued = false;
  private restartQueued = false;
  private prevGamepadPause = false;
  private prevGamepadRestart = false;
  private prevGamepadInvert = false;
  private prevGamepadButtons = [false, false, false, false, false];
  private activeDevice: 'keyboard' | 'gamepad' | 'touch' | 'pointer' =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
      ? 'touch'
      : 'keyboard';

  private pointerAmpAxis = 0;
  private pointerFreqAxis = 0;

  private uiFocusHeld = false;
  private uiFlatlineHeld = false;
  private uiOverclockHeld = false;

  private pendingPinchAmpDelta = 0;
  private pendingPinchFreqDelta = 0;
  private pendingTouchBaselineDelta = 0;
  private requestedBaselineY: number | null = null;
  private requestedModNormalized: number | null = null;

  setConfig(
    bindings: KeyBindings,
    invertGamepadAmp: boolean,
    invertGamepadFreq: boolean,
  ): void {
    this.bindings = { ...bindings };
    this.invertGamepadAmp = invertGamepadAmp;
    this.invertGamepadFreq = invertGamepadFreq;
  }

  /** Temporarily suppress game hotkeys while user is rebinding keys in Settings */
  setCaptureSuppressed(suppressed: boolean): void {
    this.captureSuppressed = suppressed;
    if (suppressed) {
      this.keys.clear();
    }
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (this.captureSuppressed) return;
    // Ignore typing inside form inputs (e.g. Level Editor name field)
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space' ||
      e.code === 'Backspace'
    ) {
      e.preventDefault();
    }

    this.activeDevice = 'keyboard';

    if (!e.repeat) {
      if (
        e.code === this.bindings.pause ||
        e.code === 'Escape' ||
        e.code === 'KeyP'
      ) {
        this.pauseQueued = true;
      }
      if (e.code === this.bindings.restart) {
        this.restartQueued = true;
      }
      if (e.code === this.bindings.phaseInvert) {
        this.phaseInvertQueued = true;
      }
      const shape = this.resolveShapeForKey(e.code);
      if (shape) {
        this.queuedShape = shape;
      }
    }

    this.keys.add(e.code);
  };

  private resolveShapeForKey(code: string): WaveShape | null {
    if (code === this.bindings.shapeSine) return 'sine';
    if (code === this.bindings.shapeTriangle) return 'triangle';
    if (code === this.bindings.shapeSaw) return 'saw';
    if (code === this.bindings.shapeSquare) return 'square';
    if (code === this.bindings.shapePulse) return 'pulse';
    return DIGIT_TO_SHAPE[code] ?? null;
  }

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
    this.clearTransientControls();
  };

  clearTransientControls(): void {
    this.pointerAmpAxis = 0;
    this.pointerFreqAxis = 0;
    this.uiFocusHeld = false;
    this.uiFlatlineHeld = false;
    this.uiOverclockHeld = false;
    this.pendingPinchAmpDelta = 0;
    this.pendingPinchFreqDelta = 0;
    this.pendingTouchBaselineDelta = 0;
    this.requestedBaselineY = null;
    this.requestedModNormalized = null;
    this.queuedShape = null;
    this.phaseInvertQueued = false;
    this.pauseQueued = false;
    this.restartQueued = false;
  }

  getActiveDevice(): 'keyboard' | 'gamepad' | 'touch' | 'pointer' {
    return this.activeDevice;
  }

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  markTouchActive(): void {
    this.activeDevice = 'touch';
  }

  addTouchPinchDelta(pinchXNorm: number, pinchYNorm: number): void {
    if (pinchXNorm !== 0 || pinchYNorm !== 0) {
      this.activeDevice = 'touch';
    }
    this.pendingPinchFreqDelta += pinchXNorm;
    this.pendingPinchAmpDelta += pinchYNorm;
  }

  addTouchBaselineDelta(baselineNorm: number): void {
    if (baselineNorm !== 0) {
      this.activeDevice = 'touch';
    }
    this.pendingTouchBaselineDelta += baselineNorm;
  }

  setFocusFromUI(held: boolean, isTouch = false): void {
    if (held) this.activeDevice = isTouch ? 'touch' : 'pointer';
    this.uiFocusHeld = held;
  }

  setFlatlineFromUI(held: boolean, isTouch = false): void {
    if (held) this.activeDevice = isTouch ? 'touch' : 'pointer';
    this.uiFlatlineHeld = held;
  }

  setOverclockFromUI(held: boolean, isTouch = false): void {
    if (held) this.activeDevice = isTouch ? 'touch' : 'pointer';
    this.uiOverclockHeld = held;
  }

  setBaselineTargetFromUI(baselineY: number, isTouch = false): void {
    this.activeDevice = isTouch ? 'touch' : 'pointer';
    this.requestedBaselineY = baselineY;
  }

  setModTargetFromUI(normalized: number, isTouch = false): void {
    this.activeDevice = isTouch ? 'touch' : 'pointer';
    this.requestedModNormalized = normalized;
  }

  requestShapeFromUI(shape: WaveShape, isTouch = false): void {
    this.activeDevice = isTouch ? 'touch' : 'pointer';
    this.queuedShape = shape;
  }

  requestPhaseInvertFromUI(isTouch = false): void {
    this.activeDevice = isTouch ? 'touch' : 'pointer';
    this.phaseInvertQueued = true;
  }

  setPointerAxes(amplitudeAxis: number, frequencyAxis: number): void {
    if (amplitudeAxis !== 0 || frequencyAxis !== 0) {
      this.activeDevice = 'pointer';
    }
    this.pointerAmpAxis = amplitudeAxis;
    this.pointerFreqAxis = frequencyAxis;
  }

  poll(): InputFrame {
    let amp = 0;
    let freq = 0;

    if (this.keys.has(this.bindings.ampUp) || this.keys.has('ArrowUp')) amp += 1;
    if (this.keys.has(this.bindings.ampDown) || this.keys.has('ArrowDown')) amp -= 1;
    if (this.keys.has(this.bindings.freqRight) || this.keys.has('ArrowRight')) freq += 1;
    if (this.keys.has(this.bindings.freqLeft) || this.keys.has('ArrowLeft')) freq -= 1;

    let focusHeld =
      this.uiFocusHeld ||
      this.keys.has(this.bindings.focus) ||
      (this.bindings.focus === 'ShiftLeft' && this.keys.has('ShiftRight'));

    let baselineAxis = 0;
    if (this.keys.has(this.bindings.baselineUp)) baselineAxis += 1;
    if (this.keys.has(this.bindings.baselineDown)) baselineAxis -= 1;

    let modAxis = 0;
    if (this.keys.has(this.bindings.modUp)) modAxis += 1;
    if (this.keys.has(this.bindings.modDown)) modAxis -= 1;

    let flatlineHeld = this.uiFlatlineHeld || this.keys.has(this.bindings.flatline);
    let overclockHeld =
      this.uiOverclockHeld || this.keys.has(this.bindings.overclock);

    const pinchAmplitudeDelta = this.pendingPinchAmpDelta;
    const pinchFrequencyDelta = this.pendingPinchFreqDelta;
    const touchBaselineDelta = this.pendingTouchBaselineDelta;
    const requestedBaselineY = this.requestedBaselineY;
    const requestedModNormalized = this.requestedModNormalized;

    this.pendingPinchAmpDelta = 0;
    this.pendingPinchFreqDelta = 0;
    this.pendingTouchBaselineDelta = 0;
    this.requestedBaselineY = null;
    this.requestedModNormalized = null;

    let shape = this.queuedShape;
    this.queuedShape = null;

    let phaseInvertPressed = this.phaseInvertQueued;
    this.phaseInvertQueued = false;

    let pausePressed = this.pauseQueued;
    this.pauseQueued = false;

    let restartPressed = this.restartQueued;
    this.restartQueued = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads.find((p) => p && p.connected);
    if (pad) {
      const deadzone = 0.22;
      const lx = (pad.axes[0] ?? 0) * (this.invertGamepadFreq ? -1 : 1);
      const ly = -(pad.axes[1] ?? 0) * (this.invertGamepadAmp ? -1 : 1);

      if (Math.abs(ly) > deadzone) {
        amp = Math.sign(ly) * ((Math.abs(ly) - deadzone) / (1 - deadzone));
        this.activeDevice = 'gamepad';
      }
      if (Math.abs(lx) > deadzone) {
        freq = Math.sign(lx) * ((Math.abs(lx) - deadzone) / (1 - deadzone));
        this.activeDevice = 'gamepad';
      }

      const padShapes: WaveShape[] = ['sine', 'triangle', 'saw', 'square'];
      for (let i = 0; i < 4; i++) {
        const down = Boolean(pad.buttons[i]?.pressed);
        if (down && !this.prevGamepadButtons[i]) {
          shape = padShapes[i];
          this.activeDevice = 'gamepad';
        }
        this.prevGamepadButtons[i] = down;
      }

      // D-pad Up (12) selects Pulse (PWM) waveform
      const pulseDown = Boolean(pad.buttons[12]?.pressed);
      if (pulseDown && !this.prevGamepadButtons[4]) {
        shape = 'pulse';
        this.activeDevice = 'gamepad';
      }
      this.prevGamepadButtons[4] = pulseDown;

      // D-pad Left (14) / Right (15) adjusts PWM duty cycle / Harmonic blend
      if (pad.buttons[15]?.pressed) {
        modAxis = 1;
        this.activeDevice = 'gamepad';
      } else if (pad.buttons[14]?.pressed) {
        modAxis = -1;
        this.activeDevice = 'gamepad';
      }

      // Bumpers (LB=4) triggers 180° Phase Invert; RB=5 holds Flatline beam
      const invertDown = Boolean(pad.buttons[4]?.pressed);
      if (invertDown && !this.prevGamepadInvert) {
        phaseInvertPressed = true;
        this.activeDevice = 'gamepad';
      }
      this.prevGamepadInvert = invertDown;

      if (pad.buttons[5]?.pressed) {
        flatlineHeld = true;
        this.activeDevice = 'gamepad';
      }

      // Left trigger (LT=6) holds Focus slow-mo; Right trigger (RT=7) holds Overclock boost
      if ((pad.buttons[6]?.value ?? 0) > 0.35 || pad.buttons[6]?.pressed) {
        focusHeld = true;
        this.activeDevice = 'gamepad';
      }
      if ((pad.buttons[7]?.value ?? 0) > 0.35 || pad.buttons[7]?.pressed) {
        overclockHeld = true;
        this.activeDevice = 'gamepad';
      }

      // Right stick vertical shifts baseline when available
      const ry = -(pad.axes[3] ?? 0);
      if (Math.abs(ry) > deadzone) {
        baselineAxis = Math.sign(ry) * ((Math.abs(ry) - deadzone) / (1 - deadzone));
        this.activeDevice = 'gamepad';
      }

      const startDown = Boolean(pad.buttons[9]?.pressed);
      if (startDown && !this.prevGamepadPause) {
        pausePressed = true;
        this.activeDevice = 'gamepad';
      }
      this.prevGamepadPause = startDown;

      const selectDown = Boolean(pad.buttons[8]?.pressed);
      if (selectDown && !this.prevGamepadRestart) {
        restartPressed = true;
        this.activeDevice = 'gamepad';
      }
      this.prevGamepadRestart = selectDown;
    }

    if (amp === 0 && this.pointerAmpAxis !== 0) amp = this.pointerAmpAxis;
    if (freq === 0 && this.pointerFreqAxis !== 0) freq = this.pointerFreqAxis;

    return {
      amplitudeAxis: amp,
      frequencyAxis: freq,
      requestedShape: shape,
      phaseInvertPressed,
      focusHeld,
      baselineAxis,
      modAxis,
      flatlineHeld,
      overclockHeld,
      pinchAmplitudeDelta,
      pinchFrequencyDelta,
      touchBaselineDelta,
      requestedBaselineY,
      requestedModNormalized,
      pausePressed,
      restartPressed,
      activeDevice: this.activeDevice,
    };
  }
}
