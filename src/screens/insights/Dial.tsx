import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react';
import { formatINR } from '../../utils/financeIntelligence';
import { DIM_COLOR, type DonutSlice } from './donut';

const EASE = [0.32, 0.72, 0, 1] as const;
const SPRING = { type: 'spring', stiffness: 170, damping: 24, mass: 0.9 } as const;

interface DialProps {
  slices: DonutSlice[];
  total: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onSwipe: (dir: -1 | 1) => void;
  caption: React.ReactNode;
  size?: number;
}

/**
 * Spending dial. Each category is a ring segment that keeps its identity across
 * months, so switching month grows and shrinks segments instead of redrawing.
 * Tapping a segment turns the whole dial until that segment sits at the top.
 */
export function Dial({ slices, total, selectedId, onSelect, onSwipe, caption, size = 236 }: DialProps) {
  const reduced = useReducedMotion();
  const c = size / 2;
  const stroke = Math.round(size * 0.13);
  const r = c - stroke / 2 - 8;
  const sum = slices.reduce((s, x) => s + x.amount, 0) || 1;
  // Flat ends with a fixed 4px gap: round caps poke past their segment and overlap neighbours.
  const circumference = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 4 / circumference : 0;

  let cursor = 0;
  const segs = slices.map((s) => {
    const frac = s.amount / sum;
    const seg = { ...s, start: cursor + gap / 2, len: Math.max(0.003, frac - gap) };
    cursor += frac;
    return seg;
  });
  const sel = segs.find((s) => s.id === selectedId);
  // Rotate so the selected segment's middle lands at 12 o'clock.
  const dialRotation = sel ? -((sel.start + sel.len / 2) * 360) : 0;

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 60 || info.velocity.x > 450) onSwipe(-1);
    else if (info.offset.x < -60 || info.velocity.x < -450) onSwipe(1);
  };

  return (
    <motion.div
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.25}
      onDragEnd={onDragEnd}
      className="relative touch-pan-y select-none"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--card)" strokeWidth={stroke} />
        <motion.g
          animate={{ rotate: dialRotation }}
          transition={reduced ? { duration: 0 } : SPRING}
          style={{ originX: '50%', originY: '50%' }}
        >
          {/* full transparent ring keeps the group's box centred so it rotates around the middle */}
          <circle cx={c} cy={c} r={r} fill="none" stroke="transparent" strokeWidth={stroke} />
          <AnimatePresence initial={false}>
            {/* selected segment drawn last so neighbouring caps never cover it */}
            {[...segs.filter((x) => x.id !== selectedId), ...segs.filter((x) => x.id === selectedId)].map((s, i) => {
              const isSel = s.id === selectedId;
              const dim = selectedId !== null && !isSel;
              return (
                <motion.circle
                  key={s.id}
                  cx={c}
                  cy={c}
                  r={r}
                  fill="none"
                  strokeLinecap="butt"
                  initial={reduced ? false : { pathLength: 0, rotate: s.start * 360 - 90, opacity: 0 }}
                  animate={{
                    pathLength: s.len,
                    rotate: s.start * 360 - 90,
                    opacity: 1,
                    stroke: dim ? DIM_COLOR : s.color,
                    strokeWidth: isSel ? stroke + 8 : stroke,
                  }}
                  exit={{ pathLength: 0, opacity: 0 }}
                  transition={{
                    duration: reduced ? 0 : 0.7,
                    ease: EASE,
                    delay: reduced ? 0 : i * 0.04,
                    opacity: { duration: 0.25 },
                    stroke: { duration: 0.3 },
                    strokeWidth: { duration: 0.3, ease: EASE },
                  }}
                  style={{ originX: '50%', originY: '50%', cursor: 'pointer' }}
                  onTap={() => onSelect(isSel ? null : s.id)}
                />
              );
            })}
          </AnimatePresence>
        </motion.g>
      </svg>

      <button
        type="button"
        onClick={() => onSelect(null)}
        aria-label={sel ? 'Show all categories' : 'Spending this month'}
        className="absolute rounded-full bg-transparent border-0 p-0 cursor-pointer grid place-items-center text-center"
        style={{ inset: stroke + 14 }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={sel?.id ?? 'all'}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.18, ease: EASE }}
          >
            <div className="text-[13.5px] font-medium" style={{ color: sel ? sel.color : 'var(--grey)' }}>
              {sel ? sel.label : 'Spent'}
            </div>
            <div className="text-[30px] font-semibold tracking-[-1px] leading-tight tabular-nums text-[var(--white)]">
              {formatINR(sel ? sel.amount : total)}
            </div>
            <div className="mt-[4px]">{sel ? <span className="text-[13px] text-[var(--grey)]">{sel.pct}% of the month</span> : caption}</div>
          </motion.div>
        </AnimatePresence>
      </button>
    </motion.div>
  );
}
