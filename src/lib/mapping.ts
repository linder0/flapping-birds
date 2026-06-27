import type { EasingName, RenderMode } from '../types';

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Ping-pong wave: 0 -> 1 -> 0 over one unit of phase. Good for a wingbeat. */
export function triangle01(phase: number): number {
  const x = phase - Math.floor(phase);
  return 1 - Math.abs(2 * x - 1);
}

/** Deterministic pseudo-random in [0,1] from an integer seed (stable per bird). */
export function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const EASINGS: Record<EasingName, (t: number) => number> = {
  linear: (t) => t,
  easeIn: (t) => t * t,
  easeOut: (t) => 1 - (1 - t) * (1 - t),
  easeInOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  expoOut: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

/**
 * Convert a raw distance (px) into an eased intensity in [0,1].
 * 1 = cursor is on the cell, 0 = at/beyond the falloff radius.
 */
export function intensity(
  distance: number,
  radius: number,
  easing: EasingName,
  invert: boolean,
): number {
  const raw = clamp01(1 - distance / Math.max(radius, 1));
  const eased = EASINGS[easing](raw);
  return invert ? 1 - eased : eased;
}

/**
 * Map an intensity in [0,1] onto a continuous progress over the frame list.
 */
export function progress(intensityValue: number, frameCount: number): number {
  return clamp01(intensityValue) * Math.max(frameCount - 1, 0);
}

/**
 * Imperatively set the opacity of stacked frame elements so they reflect the
 * given progress `p`. This runs every animation frame, so it avoids React
 * re-renders and writes directly to the DOM.
 */
export function applyFrames(frames: HTMLElement[], p: number, mode: RenderMode): void {
  const n = frames.length;
  if (n === 0) return;

  if (mode === 'discrete') {
    const active = Math.round(p);
    for (let i = 0; i < n; i++) {
      frames[i].style.opacity = i === active ? '1' : '0';
    }
    return;
  }

  // crossfade: blend the two frames adjacent to `p`
  const lower = Math.floor(p);
  const upper = Math.min(lower + 1, n - 1);
  const frac = p - lower;
  for (let i = 0; i < n; i++) {
    let o = 0;
    if (i === lower) o = 1 - frac;
    else if (i === upper) o = frac;
    // when lower === upper (at the top frame) the second branch wins -> frac,
    // so ensure the final frame is fully visible at p === n-1
    if (lower === upper && i === lower) o = 1;
    frames[i].style.opacity = String(o);
  }
}
