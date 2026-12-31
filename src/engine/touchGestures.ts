import { clamp } from '../wave/waveMath.ts';

export interface TouchPoint {
  x: number;
  y: number;
}

export interface TouchGestureDelta {
  /** Normalized horizontal pinch span delta (+ = spread out / lower freq, - = pinch in / raise freq) */
  pinchXNorm: number;
  /** Normalized vertical pinch span delta (+ = spread out / raise amp, - = pinch in / lower amp) */
  pinchYNorm: number;
  /** Normalized 1-finger vertical drag delta (+ = drag up / raise baseline) */
  singleDragYNorm: number;
  /** Active two-finger pinch points for visual caliper overlay, or null when not pinching */
  pinchPoints: readonly [TouchPoint, TouchPoint] | null;
}

const SINGLE_DRAG_SLOP_PX = 14;
const SINGLE_DRAG_VERTICAL_RATIO = 1.15;

/**
 * Pure, DOM-free multi-touch gesture tracker.
 *
 * - Two-finger horizontal span delta drives frequency.
 * - Two-finger vertical span delta drives amplitude.
 * - Single-finger vertical drag (with slop) drives baseline / DC offset shift.
 * - Lifting one finger after a pinch never leaks into a single-finger drag.
 * - Lifting a third finger re-anchors the pinch pair cleanly without spikes.
 */
export class TouchGestureTracker {
  private pointers = new Map<number, TouchPoint>();
  private pinchPair: [number, number] | null = null;
  private lastPinchSpanX: number | null = null;
  private lastPinchSpanY: number | null = null;
  private gestureHadMultiTouch = false;
  private singleOriginX = 0;
  private singleOriginY = 0;
  private singleLastY = 0;
  private singleDragEngaged = false;

  onPointerDown(
    id: number,
    x: number,
    y: number,
  ): readonly [TouchPoint, TouchPoint] | null {
    this.pointers.set(id, { x, y });

    if (this.pointers.size === 1) {
      this.gestureHadMultiTouch = false;
      this.singleDragEngaged = false;
      this.singleOriginX = x;
      this.singleOriginY = y;
      this.singleLastY = y;
      this.pinchPair = null;
      this.lastPinchSpanX = null;
      this.lastPinchSpanY = null;
    } else if (this.pointers.size === 2) {
      this.gestureHadMultiTouch = true;
      this.singleDragEngaged = false;
      this.anchorFirstTwoPointers();
    } else {
      this.gestureHadMultiTouch = true;
      this.singleDragEngaged = false;
    }

    return this.getPinchPoints();
  }

  onPointerMove(
    id: number,
    x: number,
    y: number,
    viewportWidth: number,
    viewportHeight: number,
  ): TouchGestureDelta {
    if (!this.pointers.has(id)) {
      return {
        pinchXNorm: 0,
        pinchYNorm: 0,
        singleDragYNorm: 0,
        pinchPoints: this.getPinchPoints(),
      };
    }

    this.pointers.set(id, { x, y });

    const minDim = Math.max(1, Math.min(viewportWidth, viewportHeight));
    const freqRefPx = clamp(minDim * 0.52, 150, 240);
    const ampRefPx = clamp(minDim * 0.45, 140, 220);
    const baselineRefPx = Math.max(1, viewportHeight * 0.52);

    if (this.pinchPair && (id === this.pinchPair[0] || id === this.pinchPair[1])) {
      const pA = this.pointers.get(this.pinchPair[0]);
      const pB = this.pointers.get(this.pinchPair[1]);
      if (pA && pB && this.lastPinchSpanX !== null && this.lastPinchSpanY !== null) {
        const spanX = Math.abs(pB.x - pA.x);
        const spanY = Math.abs(pB.y - pA.y);
        const dSpanX = spanX - this.lastPinchSpanX;
        const dSpanY = spanY - this.lastPinchSpanY;
        this.lastPinchSpanX = spanX;
        this.lastPinchSpanY = spanY;

        return {
          pinchXNorm: dSpanX / freqRefPx,
          pinchYNorm: dSpanY / ampRefPx,
          singleDragYNorm: 0,
          pinchPoints: [pA, pB],
        };
      }
    }

    if (this.pointers.size === 1 && !this.gestureHadMultiTouch) {
      if (!this.singleDragEngaged) {
        const totalDy = Math.abs(y - this.singleOriginY);
        const totalDx = Math.abs(x - this.singleOriginX);
        if (
          totalDy >= SINGLE_DRAG_SLOP_PX &&
          totalDy > totalDx * SINGLE_DRAG_VERTICAL_RATIO
        ) {
          this.singleDragEngaged = true;
          this.singleLastY = y;
        }
        return {
          pinchXNorm: 0,
          pinchYNorm: 0,
          singleDragYNorm: 0,
          pinchPoints: null,
        };
      }

      const dy = this.singleLastY - y;
      this.singleLastY = y;
      return {
        pinchXNorm: 0,
        pinchYNorm: 0,
        singleDragYNorm: dy / baselineRefPx,
        pinchPoints: null,
      };
    }

    return {
      pinchXNorm: 0,
      pinchYNorm: 0,
      singleDragYNorm: 0,
      pinchPoints: this.getPinchPoints(),
    };
  }

  onPointerUp(id: number): readonly [TouchPoint, TouchPoint] | null {
    this.pointers.delete(id);

    if (this.pointers.size >= 2) {
      if (
        !this.pinchPair ||
        this.pinchPair[0] === id ||
        this.pinchPair[1] === id
      ) {
        this.anchorFirstTwoPointers();
      }
    } else {
      this.pinchPair = null;
      this.lastPinchSpanX = null;
      this.lastPinchSpanY = null;
      if (this.pointers.size === 0) {
        this.gestureHadMultiTouch = false;
        this.singleDragEngaged = false;
      }
    }

    return this.getPinchPoints();
  }

  getPinchPoints(): readonly [TouchPoint, TouchPoint] | null {
    if (!this.pinchPair) return null;
    const pA = this.pointers.get(this.pinchPair[0]);
    const pB = this.pointers.get(this.pinchPair[1]);
    if (!pA || !pB) return null;
    return [pA, pB];
  }

  reset(): void {
    this.pointers.clear();
    this.pinchPair = null;
    this.lastPinchSpanX = null;
    this.lastPinchSpanY = null;
    this.gestureHadMultiTouch = false;
    this.singleOriginX = 0;
    this.singleOriginY = 0;
    this.singleLastY = 0;
    this.singleDragEngaged = false;
  }

  private anchorFirstTwoPointers(): void {
    const entries = Array.from(this.pointers.entries());
    if (entries.length < 2) {
      this.pinchPair = null;
      this.lastPinchSpanX = null;
      this.lastPinchSpanY = null;
      return;
    }
    const [idA, pA] = entries[0];
    const [idB, pB] = entries[1];
    this.pinchPair = [idA, idB];
    this.lastPinchSpanX = Math.abs(pB.x - pA.x);
    this.lastPinchSpanY = Math.abs(pB.y - pA.y);
  }
}

/**
 * Apply normalized horizontal pinch delta to wave frequency in log-space.
 * Positive `pinchXNorm` (spread out) lowers frequency (stretches wave).
 * Negative `pinchXNorm` (pinch in) raises frequency (compresses wave).
 */
export function applyPinchFrequency(
  currentFreq: number,
  pinchXNorm: number,
  minFreq: number,
  maxFreq: number,
): number {
  const safeMin = Math.max(0.001, minFreq);
  const logRatio = Math.log(Math.max(safeMin, maxFreq) / safeMin);
  return clamp(currentFreq * Math.exp(-pinchXNorm * logRatio), minFreq, maxFreq);
}

/**
 * Apply normalized vertical pinch delta linearly to wave amplitude.
 * Positive `pinchYNorm` (spread out) raises amplitude.
 * Negative `pinchYNorm` (pinch in) lowers amplitude.
 */
export function applyPinchAmplitude(
  currentAmp: number,
  pinchYNorm: number,
  minAmp: number,
  maxAmp: number,
): number {
  return clamp(currentAmp + pinchYNorm * (maxAmp - minAmp), minAmp, maxAmp);
}
