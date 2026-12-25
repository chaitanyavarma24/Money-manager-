import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DockedSheet, Icon, Row, simpleTagOf } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import type { IntentType } from '../types/finance';
import {
  computeMonthlyAnalytics,
  formatINR,
  formatMonthLabel,
  generateSevenDiagnosticAnswers,
  getMonthKey,
  getPreviousMonthKey,
} from '../utils/financeIntelligence';
import {
  buildMonthlyCompareSeries,
  computeBriefHabitScore,
  formatClockTime,
  getShortCategoryName,
  getWorthItQueue,
  mapCategoryToIcon,
  mapIntentToDotTone,
} from '../utils/financeHelpers';
import { CatEmptyState } from './ScreenFrame';
import { Dial } from './insights/Dial';
import { SLICE_COLORS, toSlices } from './insights/donut';

const EASE = [0.32, 0.72, 0, 1] as const;

function shortMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
}

export function InsightsScreen() {
  const { push, openSheet } = useNavigation();
  const { state } = useStore();
  const reduced = useReducedMotion();

  const nowKey = getMonthKey(new Date());
  // Last 12 months, oldest first, always ending this month.
  const series = useMemo(
    () => (state ? buildMonthlyCompareSeries(state.transactions.filter((t) => t.status !== 'pending_payment'), nowKey, 12) : []),
    [state, nowKey]
  );
  const months = useMemo(() => series.map((b) => b.monthKey), [series]);

  const [monthKey, setMonthKey] = useState(nowKey);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const barsRef = useRef<HTMLDivElement | null>(null);

  const analytics = useMemo(
    () =>
      state ? computeMonthlyAnalytics(state.transactions, state.categories, state.accounts, state.budgets, monthKey) : null,
    [state, monthKey]
  );
  const habit = useMemo(
    () => (state ? computeBriefHabitScore(state.transactions, state.budgets, monthKey) : null),
    [state, monthKey]
  );
  const worthItQueue = useMemo(() => (state ? getWorthItQueue(state.transactions, new Date(), 5) : []), [state]);
  const diagnostics = useMemo(
    () => (analytics && state ? generateSevenDiagnosticAnswers(analytics, state.recurring).slice(0, 3) : []),
    [analytics, state]
  );
  const catMap = useMemo(() => new Map((state?.categories ?? []).map((c) => [c.id, c])), [state?.categories]);

  const slices = useMemo(
    () => {
      const expenseCats = (state?.categories ?? []).filter((c) => c.type === 'expense').map((c) => c.id);
      const colorOf = (id: string) => {
        const i = expenseCats.indexOf(id);
        return SLICE_COLORS[(i < 0 ? 0 : i) % SLICE_COLORS.length];
      };
      return toSlices(analytics?.categoryBreakdown ?? [], (id) => getShortCategoryName(catMap.get(id)), 6, colorOf);
    },
    [analytics, catMap, state?.categories]
  );
  // Three plain answers: Need, Want, Impulse (older finer tags fold into the nearest one)
  const whyGroups = useMemo(() => {
    const sums = { need: 0, want: 0, impulse: 0 } as Record<'need' | 'want' | 'impulse', number>;
    for (const item of analytics?.intentBreakdown ?? []) {
      const tag = simpleTagOf(item.intent);
      sums[tag === 'other' ? 'want' : tag] += item.sharePercent;
    }
    return [
      { id: 'need', label: 'Need', share: Math.round(sums.need), color: 'var(--ink)' },
      { id: 'want', label: 'Want', share: Math.round(sums.want), color: 'var(--yellow)' },
      { id: 'impulse', label: 'Impulse', share: Math.round(sums.impulse), color: 'var(--coral)' },
    ].filter((g) => g.share > 0);
  }, [analytics?.intentBreakdown]);
  const total = analytics?.expenses ?? 0;
  const hasExpenses = total > 0;
  const selected = slices.find((s) => s.id === selectedId) ?? null;

  // Selection belongs to a month; clear it when the slice is gone.
  useEffect(() => {
    if (selectedId && !slices.some((s) => s.id === selectedId)) setSelectedId(null);
  }, [slices, selectedId]);

  const overallCap = state?.budgets.find((b) => b.categoryId === 'overall')?.monthlyCap ?? 0;
  const maxBar = Math.max(1, overallCap, ...series.map((b) => b.expense));

  const changeMonth = (key: string) => {
    setMonthKey(key);
    setPickerOpen(false);
  };
  const step = (dir: -1 | 1) => {
    const i = months.indexOf(monthKey);
    const next = months[i + dir];
    if (next) setMonthKey(next);
  };

  useEffect(() => {
    if (!pickerOpen) return;
    const el = barsRef.current?.querySelector<HTMLElement>('[data-active]');
    el?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pickerOpen]);

  const headIds = new Set(slices.filter((s) => s.id !== 'other').map((s) => s.id));
  const selectedTxs = useMemo(() => {
    if (!state || !selectedId) return [];
    return state.transactions
      .filter((t) => t.type === 'expense' && t.status !== 'pending_payment' && getMonthKey(t.date) === monthKey)
      .filter((t) => (selectedId === 'other' ? !headIds.has(t.categoryId) : t.categoryId === selectedId))
      .sort((a, b) => b.amount - a.amount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, selectedId, monthKey, slices]);

  const prevShort = shortMonth(getPreviousMonthKey(monthKey));
  const delta = analytics?.expenseDeltaPercent ?? null;
  const caption =
    delta === null ? (
      <span className="text-[13px] text-[var(--grey)]">{hasExpenses ? 'first month tracked' : 'nothing yet'}</span>
    ) : (
      <span className="text-[13px] font-semibold" style={{ color: delta <= 0 ? 'var(--mint)' : 'var(--coral)' }}>
        {delta <= 0 ? '↓' : '↑'} {Math.abs(delta)}% vs {prevShort}
      </span>
    );

  const idx = months.indexOf(monthKey);

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      {/* Top-centre month switcher */}
      <div
        style={{ paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' }}
        className="relative z-30 flex items-center justify-between px-[16px]"
      >
        <button
          type="button"
          aria-label="Previous month"
          disabled={idx <= 0}
          onClick={() => step(-1)}
          className="intent-press w-[42px] h-[42px] rounded-full grid place-items-center bg-[var(--card)] border-0 text-[var(--white)] cursor-pointer disabled:opacity-30"
        >
          <Icon name="back" size={18} />
        </button>
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          aria-expanded={pickerOpen}
          className="intent-press h-[42px] px-[18px] rounded-full bg-[var(--light-pill)] text-[var(--ink)] text-[16px] font-semibold border-0 cursor-pointer inline-flex items-center gap-[8px]"
        >
          {monthKey === nowKey ? 'This month' : formatMonthLabel(monthKey)}
          <motion.span animate={{ rotate: pickerOpen ? 180 : 0 }} transition={{ duration: 0.25, ease: EASE }} className="inline-flex">
            <Icon name="chevronDown" size={16} />
          </motion.span>
        </button>
        <button
          type="button"
          aria-label="Next month"
          disabled={idx >= months.length - 1}
          onClick={() => step(1)}
          className="intent-press w-[42px] h-[42px] rounded-full grid place-items-center bg-[var(--card)] border-0 text-[var(--white)] cursor-pointer disabled:opacity-30"
        >
          <Icon name="chevronRight" size={18} />
        </button>
      </div>

      {/* Month dropdown: every month side by side */}
      <AnimatePresence>
        {pickerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 bg-[rgba(0,0,0,0.5)]"
              onClick={() => setPickerOpen(false)}
            />
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.97 }}
              transition={{ duration: 0.3, ease: EASE }}
              style={{ top: 'calc(68px + env(safe-area-inset-top, 0px))', transformOrigin: '50% 0%' }}
              className="absolute left-[12px] right-[12px] z-30 rounded-[28px] bg-[var(--card)] pt-[16px] pb-[14px] shadow-[var(--shadow-nav)]"
            >
              <div className="flex items-baseline justify-between px-[18px]">
                <span className="text-[16px] font-semibold">Every month</span>
                <span className="text-[12.5px] text-[var(--grey)]">
                  {overallCap ? `line = ${formatINR(overallCap, { compact: true })} budget` : 'tap to open'}
                </span>
              </div>
              <div ref={barsRef} className="mt-[12px] px-[14px] overflow-x-auto no-scrollbar">
                <div className="relative flex items-end gap-[6px] h-[150px]" style={{ width: 'max-content' }}>
                  {overallCap > 0 && (
                    <div
                      aria-hidden="true"
                      className="absolute left-0 right-0 border-t border-dashed border-[var(--grey)] opacity-60 pointer-events-none"
                      style={{ bottom: 26 + (overallCap / maxBar) * 96 }}
                    />
                  )}
                  {series.map((b, i) => {
                    const active = b.monthKey === monthKey;
                    const h = b.expense > 0 ? Math.max(6, (b.expense / maxBar) * 96) : 3;
                    const over = overallCap > 0 && b.expense > overallCap;
                    return (
                      <button
                        key={b.monthKey}
                        type="button"
                        data-active={active || undefined}
                        onClick={() => changeMonth(b.monthKey)}
                        className={`intent-press relative flex flex-col items-center justify-end h-full w-[44px] rounded-[16px] border-0 p-0 pb-[6px] cursor-pointer ${
                          active ? 'bg-[var(--card-2)]' : 'bg-transparent'
                        }`}
                      >
                        <span className={`mb-[5px] text-[11px] font-semibold tabular-nums ${active ? 'text-[var(--white)]' : 'text-[var(--grey)]'}`}>
                          {b.expense > 0 ? formatINR(b.expense, { compact: true }) : ''}
                        </span>
                        <motion.span
                          initial={reduced ? undefined : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ duration: 0.5, delay: 0.05 + i * 0.025, ease: EASE }}
                          className="block w-[24px] rounded-[7px]"
                          style={{
                            height: h,
                            transformOrigin: 'bottom',
                            backgroundColor: active ? 'var(--yellow)' : over ? 'var(--coral)' : b.expense > 0 ? 'var(--grey-dark)' : 'var(--card-2)',
                          }}
                        />
                        <span className={`mt-[6px] text-[12.5px] ${active ? 'text-[var(--white)] font-semibold' : 'text-[var(--grey)]'}`}>
                          {shortMonth(b.monthKey)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Dial */}
      <div className="flex justify-center pt-[14px]" inert={pickerOpen}>
        <Dial
          slices={slices}
          total={total}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onSwipe={step}
          caption={caption}
        />
      </div>

      {/* Category chips */}
      <div className="flex gap-[6px] px-[16px] pt-[14px] overflow-x-auto no-scrollbar min-h-[50px]">
        {slices.map((s) => {
          const isSel = s.id === selectedId;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(isSel ? null : s.id)}
              className={`intent-press h-[36px] rounded-full text-[14px] font-semibold px-[13px] inline-flex items-center gap-[7px] border-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                isSel ? 'bg-[var(--white)] text-[var(--ink)]' : 'bg-[var(--card)] text-[var(--white)]'
              }`}
            >
              <span className="w-[9px] h-[9px] rounded-full" style={{ backgroundColor: s.color }} />
              {s.label} {s.pct}%
            </button>
          );
        })}
      </div>

      <DockedSheet top="clamp(372px, 47dvh, 400px)">
        {!hasExpenses ? (
          <div className="pt-[12px] pb-[120px]">
            <CatEmptyState
              icon="insights"
              hint={monthKey === nowKey ? 'Log a payment or scan your bank SMS and the split shows up here.' : 'Pick another month from the top.'}
              message={monthKey === nowKey ? 'Nothing spent this month yet' : `Nothing logged in ${formatMonthLabel(monthKey)}`}
              actionLabel={monthKey === nowKey ? 'Log payment' : undefined}
              onAction={monthKey === nowKey ? () => openSheet('log') : undefined}
            />
          </div>
        ) : selected ? (
          <div className="pb-[120px]">
            <div className="flex items-center justify-between px-[20px] pt-[16px] pb-[6px]">
              <span className="intent-section-title inline-flex items-center gap-[8px]">
                <span className="w-[10px] h-[10px] rounded-full" style={{ backgroundColor: selected.color }} />
                {selected.label}
              </span>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="intent-press text-[14px] font-semibold text-[var(--grey-2)] bg-transparent border-0 cursor-pointer"
              >
                All categories
              </button>
            </div>
            {selectedTxs.map((t, i) => {
              const cat = catMap.get(t.categoryId);
              return (
                <Row
                  key={t.id}
                  index={i}
                  icon={mapCategoryToIcon(cat)}
                  iconTone="soft"
                  intentDot={mapIntentToDotTone(t.intent)}
                  title={t.title}
                  subtitle={`${new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${formatClockTime(t.date)}`}
                  amount={`−${formatINR(t.amount)}`}
                  onClick={() => push('transaction-detail', { transactionId: t.id })}
                />
              );
            })}
          </div>
        ) : (
          <motion.div
            key={monthKey}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="px-[20px] pb-[120px]"
          >
            <div className="flex justify-between items-center mt-[16px]">
              <span className="intent-section-title">Why you spent</span>
              {habit && (
                <span className="text-[15px] font-semibold text-[var(--ink-2)] tabular-nums inline-flex items-baseline gap-[6px]">
                  {habit.hasPriorMonth && habit.delta !== 0 && (
                    <span className="text-[12.5px]" style={{ color: habit.delta > 0 ? 'var(--positive)' : 'var(--danger)' }}>
                      {habit.delta > 0 ? `+${habit.delta}` : habit.delta}
                    </span>
                  )}
                  <span>
                    Habit <span className="text-[22px]">{habit.score}</span>
                    <span className="text-[13.5px] text-[var(--grey-2)]">/100</span>
                  </span>
                </span>
              )}
            </div>

            <div className="flex h-[14px] rounded-[7px] overflow-hidden gap-[3px] mt-[14px]">
              {whyGroups.map((g) => (
                <motion.span
                  key={g.id}
                  layout
                  transition={{ duration: 0.5, ease: EASE }}
                  style={{ flex: Math.max(3, g.share), backgroundColor: g.color }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-[16px] gap-y-[4px] mt-[10px] text-[13.5px] text-[var(--grey-2)]">
              {whyGroups.map((g) => (
                <span key={g.id} className="inline-flex items-center gap-[6px]">
                  <span className="w-[8px] h-[8px] rounded-full" style={{ backgroundColor: g.color }} />
                  {g.label} {g.share}%
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => push('worth-it')}
              className="intent-press w-full mt-[18px] rounded-[24px] bg-[var(--soft-2)] p-[16px_18px] flex items-center gap-[14px] border-0 cursor-pointer text-left"
            >
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] text-[var(--grey-2)]">Could have saved</div>
                <div className="text-[26px] font-semibold tracking-[-0.6px] mt-[2px] text-[var(--ink)] tabular-nums">
                  {formatINR(analytics?.avoidableSpend ?? 0)}
                </div>
              </div>
              <div className="h-[40px] rounded-[20px] bg-[var(--ink)] text-[var(--white)] font-semibold text-[15px] px-[16px] flex items-center gap-[8px] shrink-0">
                <span>{worthItQueue.length > 0 ? `Rate ${worthItQueue.length}` : 'Worth it'}</span>
                <span className="w-[22px] h-[22px] rounded-full bg-[var(--yellow)] text-[var(--ink)] grid place-items-center">
                  <Icon name="arrowRight" size={13} />
                </span>
              </div>
            </button>

            {diagnostics.length > 0 && (
              <div className="mt-[14px] space-y-[10px]">
                {diagnostics.map((card) => (
                  <div key={card.id} className="rounded-[20px] bg-[var(--soft-2)] p-[14px_16px]">
                    <div className="flex items-baseline justify-between gap-[12px]">
                      <span className="text-[13.5px] font-medium text-[var(--ink-chip)]">{card.question}</span>
                      <span
                        className="text-[14.5px] font-semibold tabular-nums shrink-0"
                        style={{
                          color: card.tone === 'positive' ? 'var(--positive)' : card.tone === 'danger' ? 'var(--danger)' : 'var(--ink)',
                        }}
                      >
                        {card.headlineMetric}
                      </span>
                    </div>
                    <p className="mt-[5px] text-[13.5px] leading-[1.4] text-[var(--grey-dark)]">{card.answer}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </DockedSheet>
    </div>
  );
}
