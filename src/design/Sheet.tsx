import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  motion,
  useMotionValue,
  useDragControls,
  animate,
  useReducedMotion,
  type PanInfo,
} from 'motion/react';

interface DockedSheetProps {
  children: ReactNode;
  top: number | string;
  hasFade?: boolean;
  onDragUpTrigger?: () => void;
  className?: string;
}

/**
 * Lowest point of the content drawn above a docked sheet (its earlier siblings that are in the
 * normal flow), plus a small gap. Phones with a tall status bar or a bigger system font push that
 * content down, so the sheet starts below it instead of covering it.
 */
function useContentFloor(sheetRef: React.RefObject<HTMLDivElement | null>, gap = 12) {
  const [floor, setFloor] = useState(0);
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const parent = sheet?.parentElement;
    if (!sheet || !parent) return;
    const above = () => {
      const out: HTMLElement[] = [];
      for (let el = sheet.previousElementSibling; el; el = el.previousElementSibling) {
        const pos = getComputedStyle(el).position;
        if (el instanceof HTMLElement && pos !== 'absolute' && pos !== 'fixed') out.push(el);
      }
      return out;
    };
    const measure = () => {
      // offsets, not getBoundingClientRect: a screen scaled behind an open sheet must not skew this
      let bottom = 0;
      for (const el of above()) {
        const top = el.offsetParent === parent ? el.offsetTop : el.getBoundingClientRect().top - parent.getBoundingClientRect().top;
        bottom = Math.max(bottom, top + el.offsetHeight);
      }
      setFloor(bottom > 0 ? Math.ceil(bottom + gap) : 0);
    };
    let frame = 0;
    const ro = new ResizeObserver(() => schedule());
    // content above can be swapped in after loading, or move without resizing: watch it all
    const mo = new MutationObserver(() => schedule());
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        above().forEach((el) => ro.observe(el));
        measure();
      });
    }
    measure();
    ro.observe(parent);
    above().forEach((el) => ro.observe(el));
    mo.observe(parent, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [sheetRef, gap]);
  return floor;
}

/**
 * White bottom sheet docked onto a dark screen (Home, Ledger, Insights, People, Detail, Budgets, Profile).
 * Supports optional drag-up gesture (past 60px) to promote to Ledger.
 */
export function DockedSheet({
  children,
  top,
  hasFade = true,
  onDragUpTrigger,
  className = '',
}: DockedSheetProps) {
  const dragY = useMotionValue(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const floor = useContentFloor(sheetRef);
  const topCss = typeof top === 'number' ? `${top}px` : top;
  const startYRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onDragUpTrigger) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [data-no-sheet-drag]')) return;
    startYRef.current = e.clientY;
    triggeredRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startYRef.current === null || !onDragUpTrigger) return;
    const rawDy = e.clientY - startYRef.current;
    const dy = Math.min(0, rawDy * 0.5);
    dragY.set(dy);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startYRef.current === null || !onDragUpTrigger) return;
    const rawDy = e.clientY - startYRef.current;
    startYRef.current = null;
    animate(dragY, 0, { type: 'spring', stiffness: 380, damping: 38 });
    if (rawDy < -60 && !triggeredRef.current) {
      triggeredRef.current = true;
      onDragUpTrigger();
    }
  };

  return (
    <motion.div
      ref={sheetRef}
      style={{ top: floor ? `max(${topCss}, ${floor}px)` : topCss, y: dragY }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`absolute left-[8px] right-[8px] bottom-0 bg-[var(--sheet)] text-[var(--ink)] rounded-t-[var(--r-sheet-top)] rounded-b-[var(--r-sheet-bottom)] flex flex-col overflow-hidden ${
        hasFade ? 'intent-sheet-fade' : ''
      } ${className}`}
    >
      <div className="w-[38px] h-[5px] rounded-[3px] bg-[var(--handle)] mx-auto mt-[8px] shrink-0" />
      <div className="flex-1 overflow-y-auto no-scrollbar">{children}</div>
    </motion.div>
  );
}

interface ModalSheetProps {
  children: ReactNode;
  onClose: () => void;
  showPeekCard?: boolean;
  hasFade?: boolean;
  topOffset?: number;
  className?: string;
}

/**
 * Full-height slide-up sheet (Log, Pay, Split) with optional dark peek card above
 * and handle drag-down (>25% height or flick) to close with spring release.
 */
export function ModalSheet({
  children,
  onClose,
  showPeekCard = true,
  hasFade = false,
  topOffset = 72,
  className = '',
}: ModalSheetProps) {
  const reduced = useReducedMotion();
  const sheetRef = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const dragControls = useDragControls();
  const draggedRef = useRef(false);

  const handleDragStart = () => {
    draggedRef.current = true;
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const height = sheetRef.current?.offsetHeight ?? 700;
    if (info.offset.y > height * 0.25 || info.velocity.y > 500) {
      onClose();
    } else {
      animate(y, 0, { type: 'spring', stiffness: 380, damping: 38 });
    }
    window.setTimeout(() => {
      draggedRef.current = false;
    }, 80);
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      {showPeekCard && (
        <div
          aria-hidden="true"
          style={{ ['--sheet-top' as string]: `${topOffset}px` }}
          className="intent-modal-peek absolute left-[22px] right-[22px] h-[40px] rounded-t-[30px] bg-[var(--card)]"
        />
      )}

      <motion.div
        ref={sheetRef}
        style={{ ['--sheet-top' as string]: `${topOffset}px`, y }}
        drag={reduced ? false : 'y'}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 900 }}
        dragElastic={{ top: 0.04, bottom: 0.35 }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        className={`intent-modal-sheet absolute left-0 right-0 bottom-0 bg-[var(--sheet)] text-[var(--ink)] rounded-t-[36px] flex flex-col overflow-hidden ${
          hasFade ? 'intent-sheet-fade' : ''
        } ${className}`}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            draggedRef.current = false;
            if (!reduced) dragControls.start(e);
          }}
          onClick={() => {
            if (!draggedRef.current) onClose();
          }}
          aria-label="Close sheet"
          className="w-full pt-[12px] pb-[14px] min-h-[34px] bg-transparent border-0 cursor-grab active:cursor-grabbing shrink-0 touch-none"
        >
          <span className="block w-[38px] h-[5px] rounded-[3px] bg-[var(--handle)] mx-auto" />
        </button>

        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto no-scrollbar">{children}</div>
      </motion.div>
    </div>
  );
}

export { DockedSheet as Sheet };
