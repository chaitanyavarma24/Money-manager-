import { useEffect } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'motion/react';
import { formatINR } from '../../utils/financeIntelligence';
import { DIM_COLOR, type DonutSlice } from './donut';

const EASE = [0.32, 0.72, 0, 1] as const;
const SPRING = { type: 'spring', stiffness: 170, damping: 24, mass: 0.9 } as const;


/** Ring segment with softly rounded corners. Angles in degrees, 0 = 12 o'clock, clockwise. */
function sectorPath(c: number, startDeg: number, spanDeg: number, ri: number, ro: number, corner: number): string {
  if (spanDeg <= 0.05) return '';
  const toXY = (deg: number, rad: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(c + rad * Math.cos(a)).toFixed(2)} ${(c + rad * Math.sin(a)).toFixed(2)}`;
  };
  const a0 = startDeg;
  const a1 = startDeg + Math.min(spanDeg, 359.9);
  // Corner can't be wider than half the ring or half the segment's inner arc.
  const maxByArc = ((Math.PI * ri * spanDeg) / 180) / 2;
  const cr = Math.max(0, Math.min(corner, (ro - ri) / 2, maxByArc));
  const co = (cr / ro) * (180 / Math.PI);
  const ci = (cr / ri) * (180 / Math.PI);
  const largeO = a1 - co - (a0 + co) > 180 ? 1 : 0;
  const largeI = a1 - ci - (a0 + ci) > 180 ? 1 : 0;
  return [
    `M ${toXY(a0 + co, ro)}`,
    `A ${ro} ${ro} 0 ${largeO} 1 ${toXY(a1 - co, ro)}`,
    `Q ${toXY(a1, ro)} ${toXY(a1, ro - cr)}`,
    `L ${toXY(a1, ri + cr)}`,
    `Q ${toXY(a1, ri)} ${toXY(a1 - ci, ri)}`,
    `A ${ri} ${ri} 0 ${largeI} 0 ${toXY(a0 + ci, ri)}`,
    `Q ${toXY(a0, ri)} ${toXY(a0, ri + cr)}`,
    `L ${toXY(a0, ro - cr)}`,
    `Q ${toXY(a0, ro)} ${toXY(a0 + co, ro)}`,
    'Z',
  ].join(' ');
}

interface SegmentProps {
  c: number;
  start: number; // degrees
  span: number; // degrees
  ri: number;
  ro: number;
  color: string;
  delay: number;
  reduced: boolean;
  onTap: () => void;
}

/** One category. Its angles tween, so month changes and selection morph instead of jump. */
function Segment({ c, start, span, ri, ro, color, delay, reduced, onTap }: SegmentProps) {
  const s0 = useMotionValue(start);
  const sp = useMotionValue(reduced ? span : 0);
  const rin = useMotionValue(ri);
  const rout = useMotionValue(ro);
  useEffect(() => {
    const t = reduced ? { duration: 0 } : { duration: 0.6, ease: EASE, delay };
    const tr = reduced ? { duration: 0 } : { duration: 0.3, ease: EASE };
    const anims = [animate(s0, start, t), animate(sp, span, t), animate(rin, ri, tr), animate(rout, ro, tr)];
    return () => anims.forEach((a) => a.stop());
  }, [start, span, ri, ro, delay, reduced, s0, sp, rin, rout]);
  const d = useTransform([s0, sp, rin, rout], ([a, b, i, o]) =>
    sectorPath(c, a as number, b as number, i as number, o as number, 7)
  );
  return (
    <motion.path
      d={d}
      initial={{ fill: color }}
      animate={{ fill: color }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onTap={onTap}
      style={{ cursor: 'pointer' }}
    />
  );
}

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
  // Fixed 5px gap between rounded blocks, so nothing ever overlaps.
  const circumference = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 5 / circumference : 0;
  const ri = r - stroke / 2;
  const ro = r + stroke / 2;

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
                <Segment
                  key={s.id}
                  c={c}
                  start={s.start * 360}
                  span={s.len * 360}
                  ri={isSel ? ri - 4 : ri}
                  ro={isSel ? ro + 6 : ro}
                  color={dim ? DIM_COLOR : s.color}
                  delay={reduced ? 0 : i * 0.03}
                  reduced={Boolean(reduced)}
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
