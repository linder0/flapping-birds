import { useEffect, useRef, useState } from 'react';
import { useDialKit } from 'dialkit';
import type { EasingName, Point, RenderMode } from '../types';
import { clamp01, hash01, intensity, triangle01 } from '../lib/mapping';
import { usePointer } from '../lib/usePointer';
import { AttractorCell, type CellHandle } from './AttractorCell';

interface AttractorFieldProps {
  /** The image sequence each bird flaps through. */
  images: string[];
}

interface LiveConfig {
  radius: number;
  mode: RenderMode;
  easing: EasingName;
  smoothing: number;
  columns: number;
  invert: boolean;
  flapSpeed: number;
  flapBoost: number;
  idleAmplitude: number;
  stagger: number;
  columnWave: number;
  rowWave: number;
  settle: number;
}

function useViewport() {
  const [size, setSize] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }));
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}

export function AttractorField({ images }: AttractorFieldProps) {
  const dials = useDialKit('Attractor Field', {
    radius: [220, 40, 800],
    mode: { type: 'select', options: ['crossfade', 'discrete'], default: 'discrete' },
    easing: {
      type: 'select',
      options: ['linear', 'easeIn', 'easeOut', 'easeInOut', 'expoOut'],
      default: 'easeOut',
    },
    smoothing: [0.15, 0, 0.95],
    birdSize: [90, 40, 240, 1],
    gap: [0, 0, 48],
    invert: false,
    flap: {
      _collapsed: true,
      flapSpeed: [0.7, 0, 6],
      flapBoost: [1.7, 0, 8],
      idleAmplitude: [1, 0, 1],
      stagger: [0, 0, 1],
      columnWave: [1, 0, 6],
      rowWave: [1, 0, 6],
      settle: [1.5, 0, 6],
    },
  });

  const flap = dials.flap as {
    flapSpeed: number;
    flapBoost: number;
    idleAmplitude: number;
    stagger: number;
    columnWave: number;
    rowWave: number;
    settle: number;
  };

  const gap = dials.gap as number;
  const birdSize = dials.birdSize as number;

  // Column/row counts come from the screen size and target bird size so the
  // flock keeps a consistent density and fills the viewport at any size.
  const { w, h } = useViewport();
  const columns = Math.max(1, Math.round((w + gap) / (birdSize + gap)));
  const rows = Math.max(1, Math.round((h + gap) / (birdSize + gap)));
  const count = columns * rows;

  // Latest dial values, read inside the rAF loop without re-binding it.
  const configRef = useRef<LiveConfig>({} as LiveConfig);
  configRef.current = {
    radius: dials.radius as number,
    mode: dials.mode as RenderMode,
    easing: dials.easing as EasingName,
    smoothing: dials.smoothing as number,
    columns,
    invert: dials.invert as boolean,
    flapSpeed: flap.flapSpeed,
    flapBoost: flap.flapBoost,
    idleAmplitude: flap.idleAmplitude,
    stagger: flap.stagger,
    columnWave: flap.columnWave,
    rowWave: flap.rowWave,
    settle: flap.settle,
  };

  const n = images.length;
  const gridRef = useRef<HTMLDivElement>(null);
  const cellsRef = useRef<(CellHandle | null)[]>([]);
  const centersRef = useRef<Point[]>([]);
  const pointerRef = usePointer();
  const smoothPos = useRef<Point>({ x: -99999, y: -99999 });
  // Shared wingbeat clock so a stagger of 0 yields a perfectly synced flock.
  const basePhaseRef = useRef<number>(0);
  // Per-bird extra phase accumulated only from cursor energy (persists after).
  const boostDevRef = useRef<number[]>([]);
  const lastTimeRef = useRef<number>(0);

  // Cache each cell's viewport-space center; cheap to read in the loop.
  const measure = () => {
    const cells = cellsRef.current;
    const centers: Point[] = [];
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i]?.getElement();
      if (!el) {
        centers[i] = { x: -99999, y: -99999 };
        continue;
      }
      const r = el.getBoundingClientRect();
      centers[i] = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    centersRef.current = centers;
  };

  // Re-measure after layout-affecting changes settle.
  useEffect(() => {
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  }, [columns, rows, gap, count]);

  useEffect(() => {
    const onChange = () => measure();
    window.addEventListener('scroll', onChange, { passive: true });
    return () => window.removeEventListener('scroll', onChange);
  }, []);

  // Single animation loop drives every cell imperatively.
  useEffect(() => {
    let raf = 0;
    const tick = (now: number) => {
      const cfg = configRef.current;
      const pointer = pointerRef.current;
      const sp = smoothPos.current;
      const dev = boostDevRef.current;

      // Delta time in seconds, clamped so tab-switches don't fast-forward.
      const last = lastTimeRef.current || now;
      const dt = Math.min((now - last) / 1000, 0.05);
      lastTimeRef.current = now;

      // Advance the shared wingbeat clock once for the whole flock.
      basePhaseRef.current += cfg.flapSpeed * dt;
      const basePhase = basePhaseRef.current;

      const follow = 1 - cfg.smoothing;
      sp.x += (pointer.target.x - sp.x) * follow;
      sp.y += (pointer.target.y - sp.y) * follow;

      const centers = centersRef.current;
      const cells = cellsRef.current;
      const framePhase = 1 / (2 * Math.max(n - 1, 1));
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        const c = centers[i];
        if (!cell || !c || n === 0) continue;

        // Cursor energy for this bird (0 = far/idle, 1 = right on it).
        const dist = pointer.active
          ? Math.hypot(sp.x - c.x, sp.y - c.y)
          : Number.POSITIVE_INFINITY;
        const energy = intensity(dist, cfg.radius, cfg.easing, cfg.invert);

        // Stagger fans the flock out: a per-bird speed multiplier + random
        // phase offset, both scaling to 0 so stagger 0 collapses to unison.
        const speedMul = 1 + (hash01(i) - 0.5) * 0.6 * cfg.stagger;

        // Column + row wave: shift each column/row by columnWave/rowWave frames
        // so the wingbeat travels diagonally.
        const col = cfg.columns > 0 ? i % cfg.columns : 0;
        const row = cfg.columns > 0 ? Math.floor(i / cfg.columns) : 0;
        const phaseOffset =
          (col * cfg.columnWave + row * cfg.rowWave) * framePhase +
          hash01(i + 101) * cfg.stagger;

        // Cursor energy adds extra phase (faster beat); once it fades, relax
        // the lead toward the nearest whole cycle so the bird eases back into
        // step with the flock (= unison when stagger is 0).
        let d = (dev[i] ?? 0) + cfg.flapSpeed * speedMul * cfg.flapBoost * energy * dt;
        const calm = 1 - energy;
        d += (Math.round(d) - d) * clamp01(cfg.settle * dt) * calm;
        dev[i] = d;

        // Cursor opens the wings wider (idle = small flutter, near = full beat).
        const amplitude = clamp01(cfg.idleAmplitude + (1 - cfg.idleAmplitude) * energy);
        const beat = triangle01(basePhase * speedMul + phaseOffset + d) * amplitude;
        cell.apply(beat * (n - 1), cfg.mode);
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, pointerRef]);

  return (
    <div
      ref={gridRef}
      className="attractor-grid"
      style={{
        gridTemplateColumns: `repeat(${columns}, 1fr)`,
        gridTemplateRows: `repeat(${rows}, 1fr)`,
        gap: `${gap}px`,
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <AttractorCell
          key={i}
          images={images}
          ref={(handle) => {
            cellsRef.current[i] = handle;
          }}
        />
      ))}
    </div>
  );
}
