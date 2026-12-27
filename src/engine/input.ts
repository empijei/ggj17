import type { WaveShape } from '../types.ts';

export interface InputFrame {
  /** -1 (decrease amplitude) to +1 (increase amplitude) */
  amplitudeAxis: number;
  /** -1 (compress / raise freq) to +1 (stretch / lower freq) — matching original GGJ '17 feel */
  frequencyAxis: number;
  /** Requested waveform shape this frame, if any */
  requestedShape: WaveShape | null;
  /** Edge-triggered pause request */
  pausePressed: boolean;
  /** Edge-triggered quick restart request */
  restartPressed: boolean;
  /** Most recently used input device for adaptive tutorial glyphs */
  activeDevice: 'keyboard' | 'gamepad' | 'pointer';
}

const KEY_TO_SHAPE: Record<string, WaveShape> = {
  KeyH: 'sine',
  KeyJ: 'triangle',
  KeyK: 'saw',
  KeyL: 'square',
  Digit1: 'sine',
  Digit2: 'triangle',
  Digit3: 'saw',
  Digit4: 'square',
};

export class InputManager {
  private keys = new Set<string>();
  private queuedShape: WaveShape | null = null;
  private pauseQueued = false;
  private restartQueued = false;
  private prevGamepadPause = false;
  private prevGamepadRestart = false;
  private prevGamepadButtons = [false, false, false, false];
  private activeDevice: 'keyboard' | 'gamepad' | 'pointer' = 'keyboard';

  // Virtual touch/pointer axes (optional pointer drag or UI buttons)
  private pointerAmpAxis = 0;
  private pointerFreqAxis = 0;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    this.activeDevice = 'keyboard';

    if (!e.repeat) {
      if (e.code === 'Space' || e.code === 'Escape' || e.code === 'KeyP') {
        this.pauseQueued = true;
      }
      if (e.code === 'KeyR') {
        this.restartQueued = true;
      }
      const shape = KEY_TO_SHAPE[e.code];
      if (shape) {
        this.queuedShape = shape;
      }
    }

    this.keys.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
    this.pointerAmpAxis = 0;
    this.pointerFreqAxis = 0;
  };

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

  requestShapeFromUI(shape: WaveShape): void {
    this.activeDevice = 'pointer';
    this.queuedShape = shape;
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

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) amp += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) amp -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) freq += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) freq -= 1;

    let shape = this.queuedShape;
    this.queuedShape = null;

    let pausePressed = this.pauseQueued;
    this.pauseQueued = false;

    let restartPressed = this.restartQueued;
    this.restartQueued = false;

    // Poll standard Gamepad API
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads.find((p) => p && p.connected);
    if (pad) {
      const deadzone = 0.22;
      const lx = pad.axes[0] ?? 0;
      const ly = -(pad.axes[1] ?? 0); // Up is negative on standard gamepads

      if (Math.abs(ly) > deadzone) {
        amp = Math.sign(ly) * ((Math.abs(ly) - deadzone) / (1 - deadzone));
        this.activeDevice = 'gamepad';
      }
      if (Math.abs(lx) > deadzone) {
        freq = Math.sign(lx) * ((Math.abs(lx) - deadzone) / (1 - deadzone));
        this.activeDevice = 'gamepad';
      }

      // Face buttons: A(0)=sine, B(1)=triangle, X(2)=saw, Y(3)=square
      const padShapes: WaveShape[] = ['sine', 'triangle', 'saw', 'square'];
      for (let i = 0; i < 4; i++) {
        const down = Boolean(pad.buttons[i]?.pressed);
        if (down && !this.prevGamepadButtons[i]) {
          shape = padShapes[i];
          this.activeDevice = 'gamepad';
        }
        this.prevGamepadButtons[i] = down;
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
      pausePressed,
      restartPressed,
      activeDevice: this.activeDevice,
    };
  }
}
