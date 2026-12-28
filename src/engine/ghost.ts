import type { GhostSample, WaveShape } from '../types.ts';

export interface GhostPose {
  x: number;
  y: number;
  shape: WaveShape;
}

/**
 * Interpolate a recorded personal-best Ghost trace by world X offset.
 * Returns null if the ghost has no samples or X is beyond the recorded trace.
 */
export function sampleGhostAtX(
  samples: readonly GhostSample[] | undefined,
  worldX: number,
): GhostPose | null {
  if (!samples || samples.length < 2) return null;
  if (worldX < samples[0].x || worldX > samples[samples.length - 1].x) {
    return null;
  }

  // Binary search for bracketing samples
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].x <= worldX) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.x - a.x;
  const t = span > 0.0001 ? (worldX - a.x) / span : 0;

  // Preserve square-wave teleports cleanly instead of interpolating across jumps
  const y = Math.abs(b.y - a.y) > 1.8 && a.s === 'square' ? b.y : a.y + (b.y - a.y) * t;
  return {
    x: worldX,
    y,
    shape: t < 0.5 ? a.s : b.s,
  };
}
