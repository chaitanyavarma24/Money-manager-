import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react';
import { DockedSheet, IconCircle, Row } from '../../design';
import { useNavigation } from '../../app/sheets';
import { useStore } from '../../app/store';
import { computeMonthlyAnalytics, formatINR, formatMonthLabel } from '../../utils/financeIntelligence';
import {
  formatClockTime,
  getShortCategoryName,
  mapCategoryToIcon,
  mapIntentToDotTone,
} from '../../utils/financeHelpers';
import { getMonthKey } from '../../utils/financeIntelligence';
import { buildArcs, toSlices } from './donut';
import { CatEmptyState } from '../ScreenFrame';

const EASE = [0.32, 0.72, 0, 1] as const;
const SIZE = 300;
const C = SIZE / 2;
const R = 112;

interface Props {
  monthKey: string;
  months: string[]; // newest first
  onMonthChange: (key: string) => void;
  onClose: () => void;
}

/** Full-screen, tappable version of the Insights donut. Swipe the donut to change month. */
export function CategoryBreakdown({ monthKey, months, onMonthChange, onClose }: Props) {
  const { push } = useNavigation();
  const { state } = useStore();
  const reduced = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [direction, setDirection] = useState(0);

  const analytics = useMemo(
    () =>
      state
        ? computeMonthlyAnalytics(state.transactions, state.categories, state.accounts, state.budgets, monthKey)
        : null,
    [state, monthKey]
  );
  const catMap = useMemo(() => new Map((state?.categories ?? []).map((c) => [c.id, c])), [state?.categories]);

  const slices = useMemo(
    () =>
      toSlices(analytics?.categoryBreakdown ?? [], (id) => getShortCategoryName(catMap.get(id)), 7),
    [analytics, catMap]
  );
  const arcs = useMemo(() => buildArcs(slices, C, R, 4), [slices]);
  const selected = arcs.find((a) => a.id === selectedId) ?? null;
  const total = analytics?.expenses ?? 0;

  const headIds = new Set(slices.filter((s) => s.id !== 'other').map((s) => s.id));
  const txs = useMemo(() => {
    if (!state) return [];
    return state.transactions
      .filter((t) => t.type === 'expense' && t.status !== 'pending_payment' && getMonthKey(t.date) === monthKey)
      .filter((t) =>
        !selectedId ? true : selectedId === 'other' ? !headIds.has(t.categoryId) : t.categoryId === selectedId
      )
      .sort((a, b) => b.amount - a.amount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, monthKey, selectedId, slices]);

  const idx = months.indexOf(monthKey);
  const older = idx >= 0 && idx < months.length - 1 ? months[idx + 1] : null;
  const newer = idx > 0 ? months[idx - 1] : null;

  const go = (key: string | null, dir: number) => {
    if (!key) return;
    setDirection(dir);
    setSelectedId(null);
    onMonthChange(key);
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 70 || info.velocity.x > 500) go(older, -1);
    else if (info.offset.x < -70 || info.velocity.x < -500) go(newer, 1);
  };

  const monthName = (k: string | null) => (k ? formatMonthLabel(k).split(' ')[0].slice(0, 3) : '');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.12 : 0.25 }}
      className="absolute inset-0 z-[70] bg-[var(--bg)] text-[var(--white)] overflow-hidden"
    >
      <header
        style={{ paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' }}
        className="flex items-center justify-between px-[24px]"
      >
        <IconCircle icon="close" size={42} iconSize={20} tone="dark" onClick={onClose} ariaLabel="Close breakdown" />
        <div className="text-center">
          <div className="text-[20px] font-semibold tracking-[-0.3px]">{formatMonthLabel(monthKey)}</div>
          <div className="text-[13px] text-[var(--grey)] mt-[1px]">Where it went</div>
        </div>
        <span className="w-[42px]" />
      </header>

      <div className="relative flex items-center justify-center mt-[6px]" style={{ height: SIZE }}>
        <button
          type="button"
          onClick={() => go(older, -1)}
          disabled={!older}
          className="absolute left-[14px] top-1/2 -translate-y-1/2 text-[13px] font-semibold text-[var(--grey)] bg-transparent border-0 cursor-pointer disabled:opacity-0"
        >
          ‹ {monthName(older)}
        </button>
        <button
          type="button"
          onClick={() => go(newer, 1)}
          disabled={!newer}
          className="absolute right-[14px] top-1/2 -translate-y-1/2 text-[13px] font-semibold text-[var(--grey)] bg-transparent border-0 cursor-pointer disabled:opacity-0"
        >
          {monthName(newer)} ›
        </button>

        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={monthKey}
            layoutId="insights-donut"
            custom={direction}
            initial={{ opacity: 0, x: direction * 80, rotate: direction * 30 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: direction * -80, rotate: direction * -30 }}
            transition={{ duration: reduced ? 0.15 : 0.5, ease: EASE }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.35}
            onDragEnd={onDragEnd}
            className="touch-pan-y"
            style={{ width: SIZE, height: SIZE }}
          >
            <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
              {arcs.length === 0 && (
                <circle cx={C} cy={C} r={R} stroke="var(--card-2)" strokeWidth="34" fill="none" />
              )}
              {arcs.map((a, i) => {
                const isSel = a.id === selectedId;
                const push = isSel ? 10 : 0;
                return (
                  <motion.path
                    key={a.id}
                    d={a.d}
                    fill="none"
                    strokeLinecap="round"
                    initial={reduced ? false : { pathLength: 0 }}
                    animate={{
                      pathLength: 1,
                      strokeWidth: isSel ? 42 : 34,
                      stroke: selectedId && !isSel ? 'var(--card-2)' : a.color,
                      x: Math.cos(a.mid) * push,
                      y: Math.sin(a.mid) * push,
                    }}
                    transition={{
                      pathLength: { duration: reduced ? 0 : 0.7, delay: reduced ? 0 : 0.08 * i, ease: EASE },
                      default: { duration: 0.35, ease: EASE },
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(isSel ? null : a.id);
                    }}
                    style={{ cursor: 'pointer' }}
                  />
                );
              })}
            </svg>
            <div
              className="absolute inset-0 grid place-items-center pointer-events-none text-center"
              onClick={() => setSelectedId(null)}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={selected?.id ?? 'all'}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="text-[14px] font-medium text-[var(--grey)]">
                    {selected ? selected.label : 'Spent'}
                  </div>
                  <div className="text-[34px] font-semibold tracking-[-1px] leading-tight tabular-nums mt-[2px]">
                    {formatINR(selected ? selected.amount : total)}
                  </div>
                  <div className="text-[13.5px] font-semibold mt-[2px]" style={{ color: selected ? selected.color : 'var(--grey)' }}>
                    {selected
                      ? `${selected.pct}% of the month`
                      : `${analytics?.categoryBreakdown.length ?? 0} groups · tap a slice`}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex gap-[6px] px-[16px] pt-[16px] overflow-x-auto no-scrollbar">
        {arcs.map((a) => {
          const isSel = a.id === selectedId;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedId(isSel ? null : a.id)}
              className={`intent-press h-[36px] rounded-full text-[14px] font-semibold px-[13px] inline-flex items-center gap-[7px] border-0 cursor-pointer whitespace-nowrap shrink-0 ${
                isSel ? 'bg-[var(--white)] text-[var(--ink)]' : 'bg-[var(--card)] text-[var(--white)]'
              }`}
            >
              <span className="w-[9px] h-[9px] rounded-full" style={{ backgroundColor: a.color }} />
              {a.label} {a.pct}%
            </button>
          );
        })}
      </div>

      <DockedSheet top="clamp(470px, 60dvh, 520px)">
        <div className="flex items-center justify-between px-[20px] pt-[14px] pb-[6px]">
          <span className="intent-section-title">{selected ? selected.label : 'Biggest spends'}</span>
          <span className="text-[13.5px] font-medium text-[var(--grey-2)]">
            {txs.length} {txs.length === 1 ? 'payment' : 'payments'}
          </span>
        </div>
        <div className="pb-[60px]">
          {txs.length === 0 && <CatEmptyState message="Nothing spent this month" className="pt-[16px]" />}
          {txs.map((t, i) => {
            const cat = catMap.get(t.categoryId);
            return (
              <Row
                key={t.id}
                index={i}
                icon={mapCategoryToIcon(cat)}
                iconTone="soft"
                intentDot={mapIntentToDotTone(t.intent)}
                title={t.title}
                subtitle={`${new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${formatClockTime(t.date)} · ${getShortCategoryName(cat)}`}
                amount={`−${formatINR(t.amount)}`}
                onClick={() => push('transaction-detail', { transactionId: t.id })}
              />
            );
          })}
        </div>
      </DockedSheet>
    </motion.div>
  );
}
