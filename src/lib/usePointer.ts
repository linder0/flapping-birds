import { useEffect, useRef } from 'react';
import type { Point } from '../types';

export interface PointerState {
  /** Raw target position the cursor is currently at (client coords). */
  target: Point;
  /** Whether the pointer is currently over the document. */
  active: boolean;
}

/**
 * Tracks the cursor position in a ref (no re-renders). Smoothing toward the
 * target is intentionally left to the consumer's animation loop so the
 * smoothing factor can be tuned live.
 */
export function usePointer(): React.MutableRefObject<PointerState> {
  const ref = useRef<PointerState>({
    target: { x: -99999, y: -99999 },
    active: false,
  });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      ref.current.target.x = e.clientX;
      ref.current.target.y = e.clientY;
      ref.current.active = true;
    };
    const onLeave = () => {
      ref.current.active = false;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, []);

  return ref;
}
