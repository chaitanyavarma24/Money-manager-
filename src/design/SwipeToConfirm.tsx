import { useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValue, useTransform, animate, useReducedMotion } from 'motion/react';
import { hapticLight, hapticMedium } from '../services/haptics';
import { Icon } from './Icon';

interface SheetSwipeAreaProps {
  label: string;
  children: (props: {
    amountX: ReturnType<typeof useMotionValue<number>>;
    pastThreshold: boolean;
  }) => ReactNode;
  onConfirm: (origin: { clientX: number; clientY: number }) => void;
  canConfirm?: boolean;
  onBlockedConfirm?: () => void;
  threshold?: number;
  className?: string;
}

/**
 * Upper-sheet horizontal swipe gesture (Log & Pay).
 * - Only a horizontal drag on the upper sheet past `threshold` (110px) confirms.
 * - Hero amount follows at 55% of finger travel and turns ink black past 110px when valid.
 * - Amount 0 cannot confirm: springs back and fires `onBlockedConfirm` (shake).
 * - Tapping the hint only nudges it 14px right and never confirms.
 */
export function SheetSwipeConfirm({
  label,
  children,
  onConfirm,
  canConfirm = true,
  onBlockedConfirm,
  threshold = 110,
  className = '',
}: SheetSwipeAreaProps) {
  const reduced = useReducedMotion();
  const dragDistance = useMotionValue(0);
  const amountX = useTransform(dragDistance, (d) => d * 0.55);
  const hintOpacity = useTransform(dragDistance, [0, threshold], [1, 0]);
  const nudgeX = useMotionValue(0);

  const [pastThreshold, setPastThreshold] = useState(false);
  const [dragging, setDragging] = useState(false);

  const startRef = useRef<{ x: number; y: number; active: boolean } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('button, input, [data-swipe-ignore]') &&
      !target.closest('[data-swipe-hint]')
    ) {
      return;
    }
    startRef.current = { x: e.clientX, y: e.clientY, active: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = startRef.current;
    if (!st) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    if (!st.active) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        st.active = true;
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        return;
      }
    }
    const clamped = Math.max(0, dx);
    dragDistance.set(clamped);
    setPastThreshold(canConfirm && clamped > threshold);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const st = startRef.current;
    if (!st) return;
    const dx = e.clientX - st.x;
    const wasActive = st.active;
    const tappedHint = Boolean((e.target as HTMLElement).closest('[data-swipe-hint]'));
    startRef.current = null;
    setDragging(false);

    if (!cancelled && wasActive && dx > threshold) {
      if (!canConfirm) {
        setPastThreshold(false);
        animate(dragDistance, 0, {
          duration: reduced ? 0.15 : 0.42,
          ease: [0.32, 0.72, 0, 1],
        });
        onBlockedConfirm?.();
        return;
      }
      hapticMedium();
      onConfirm({ clientX: e.clientX, clientY: e.clientY });
      window.setTimeout(() => {
        dragDistance.set(0);
        setPastThreshold(false);
      }, 350);
    } else {
      setPastThreshold(false);
      animate(dragDistance, 0, {
        duration: reduced ? 0.15 : 0.42,
        ease: [0.32, 0.72, 0, 1],
      });
      if (!wasActive && tappedHint) {
        hapticLight();
        animate(nudgeX, [0, 14, 0], {
          duration: reduced ? 0.15 : 0.42,
          ease: [0.32, 0.72, 0, 1],
        });
      }
    }
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      className={`touch-pan-y select-none ${className}`}
    >
      {children({ amountX, pastThreshold })}

      <motion.div
        data-swipe-hint
        style={{ opacity: hintOpacity, x: nudgeX }}
        className={`intent-swipe-hint text-center my-[14px] text-[16px] font-medium text-[var(--grey-hint)] cursor-grab active:cursor-grabbing ${
          dragging ? '' : 'intent-hint-pulse'
        }`}
      >
        {label}
      </motion.div>
    </div>
  );
}

interface PillSliderConfirmProps {
  label: string;
  onConfirm: () => void;
  className?: string;
}

/**
 * Pill track swipe slider (Add split: "Swipe to save split").
 * - Release past 75% of track snaps to end (250ms) and saves.
 * - Release below 75% springs back; tap nudges knob 18px and never confirms.
 */
export function SwipeToConfirm({ label, onConfirm, className = '' }: PillSliderConfirmProps) {
  const reduced = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const knobX = useMotionValue(0);
  const maxTravelRef = useRef(260);
  const labelOpacity = useTransform(knobX, (x) => Math.max(0, 1 - x / Math.max(1, maxTravelRef.current)));

  const dragStartRef = useRef<number | null>(null);

  const computeMaxTravel = () => {
    const width = trackRef.current?.clientWidth ?? 340;
    const knobSize = 50;
    const padding = 14;
    const max = Math.max(80, width - knobSize - padding);
    maxTravelRef.current = max;
    return max;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    computeMaxTravel();
    dragStartRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current === null) return;
    const max = maxTravelRef.current;
    const dx = Math.max(0, Math.min(max, e.clientX - dragStartRef.current));
    knobX.set(dx);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (dragStartRef.current === null) return;
    const max = computeMaxTravel();
    const dx = e.clientX - dragStartRef.current;
    dragStartRef.current = null;

    if (!cancelled && dx > max * 0.75) {
      animate(knobX, max, {
        duration: reduced ? 0.15 : 0.25,
        ease: [0.32, 0.72, 0, 1],
      }).then(() => {
        onConfirm();
        window.setTimeout(() => knobX.set(0), 320);
      });
    } else {
      animate(knobX, 0, {
        duration: reduced ? 0.15 : 0.42,
        ease: [0.32, 0.72, 0, 1],
      });
      if (!cancelled && Math.abs(dx) < 6) {
        animate(knobX, [0, 18, 0], {
          duration: reduced ? 0.15 : 0.45,
          ease: [0.32, 0.72, 0, 1],
        });
      }
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => handlePointerUp(e, false)}
      onPointerCancel={(e) => handlePointerUp(e, true)}
      className={`relative h-[62px] rounded-[31px] bg-[var(--ink)] flex items-center px-[7px] text-[var(--white)] touch-none select-none cursor-grab active:cursor-grabbing ${className}`}
    >
      <motion.span
        style={{ x: knobX }}
        className="w-[50px] h-[50px] rounded-full bg-[var(--yellow)] text-[var(--ink)] grid place-items-center shrink-0 z-10"
      >
        <Icon name="arrowRight" size={22} />
      </motion.span>
      <motion.span
        style={{ opacity: labelOpacity }}
        className="flex-1 text-center font-semibold text-[16.5px] pr-[50px] pointer-events-none"
      >
        {label}
      </motion.span>
    </div>
  );
}
