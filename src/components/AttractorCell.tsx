import { forwardRef, useImperativeHandle, useRef } from 'react';
import type { RenderMode } from '../types';
import { applyFrames } from '../lib/mapping';

export interface CellHandle {
  /** Root element, used by the field to measure the cell center. */
  getElement: () => HTMLDivElement | null;
  /** Imperatively render the given progress for this cell. */
  apply: (p: number, mode: RenderMode) => void;
}

interface AttractorCellProps {
  images: string[];
}

export const AttractorCell = forwardRef<CellHandle, AttractorCellProps>(
  function AttractorCell({ images }, ref) {
    const rootRef = useRef<HTMLDivElement>(null);
    const frameRefs = useRef<HTMLImageElement[]>([]);

    useImperativeHandle(ref, () => ({
      getElement: () => rootRef.current,
      apply: (p, mode) => applyFrames(frameRefs.current, p, mode),
    }));

    return (
      <div ref={rootRef} className="cell">
        {images.map((src, i) => (
          <img
            key={src + i}
            src={src}
            alt=""
            draggable={false}
            className="cell-frame"
            ref={(el) => {
              if (el) frameRefs.current[i] = el;
            }}
            // first frame visible by default; the rAF loop takes over immediately
            style={{ opacity: i === 0 ? 1 : 0 }}
          />
        ))}
      </div>
    );
  },
);
