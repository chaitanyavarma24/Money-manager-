import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DockedSheet, Pill } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import type { IntentType } from '../types/finance';
import {
  computeMonthlyAnalytics,
  formatINR,
  formatMonthLabel,
  generateSevenDiagnosticAnswers,
  getAvailableMonths,
  getMonthKey,
  getPreviousMonthKey,
} from '../utils/financeIntelligence';
import {
  buildMonthlyCompareSeries,
  computeBriefHabitScore,
  getShortCategoryName,
  getWorthItQueue,
} from '../utils/financeHelpers';
import { CatEmptyState } from './ScreenFrame';
import { CategoryBreakdown } from './insights/CategoryBreakdown';

const DONUT_COLORS = ['var(--yellow)', 'var(--mint)', 'var(--blue)', 'var(--light-pill)'] as const;

function getIntentBarColor(intent: IntentType): string {
  switch (intent) {
    case 'necessity':
      return 'var(--ink)';
    case 'planned':
      return 'var(--ink-muted)';
    case 'convenience':
      return 'var(--yellow)';
    case 'optional':
      return 'var(--grey-bar)';
    case 'social':
      return 'var(--blue)';
    case 'impulsive':
    case 'regrettable':
      return 'var(--coral)';
  }
}

export function InsightsScreen() {
  const { push, openSheet } = useNavigation();
  const { state } = useStore();
  const reduced = useReducedMotion();

  const availableMonths = useMemo(
    () => (state ? getAvailableMonths(state.transactions) : [getMonthKey(new Date())]),
    [state]
  );

  const defaultMonthKey = useMemo(() => {
    if (!state) return getMonthKey(new Date());
    const withData = availableMonths.find((m) =>
      state.transactions.some((t) => t.type === 'expense' && getMonthKey(t.date) === m)
    );
    return withData ?? availableMonths[0];
  }, [state, availableMonths]);

  const [manualMonthKey, setManualMonthKey] = useState<string | null>(null);
  const selectedMonthKey =
    manualMonthKey && availableMonths.includes(manualMonthKey) ? manualMonthKey : defaultMonthKey;

  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const barsRef = useRef<HTMLDivElement | null>(null);

  const analytics = useMemo(() => {
    if (!state) return null;
    return computeMonthlyAnalytics(
      state.transactions,
      state.categories,
      state.accounts,
      state.budgets,
      selectedMonthKey
    );
  }, [state, selectedMonthKey]);

  const habit = useMemo(() => {
    if (!state) return { score: 100, prevScore: 100, delta: 0, hasPriorMonth: false };
    return computeBriefHabitScore(state.transactions, state.budgets, selectedMonthKey);
  }, [state, selectedMonthKey]);

  const worthItQueue = useMemo(
    () => (state ? getWorthItQueue(state.transactions, new Date(), 5) : []),
    [state]
  );

  const compareSeries = useMemo(
    () =>
      state
        ? buildMonthlyCompareSeries(state.transactions, getMonthKey(new Date()), 12).map((b) => ({
            ...b,
            label: new Date(Number(b.monthKey.slice(0, 4)), Number(b.monthKey.slice(5, 7)) - 1, 1).toLocaleDateString(
              'en-IN',
              { month: 'short' }
            ),
            active: b.monthKey === selectedMonthKey,
          }))
        : [],
    [state, selectedMonthKey]
  );

  const diagnosticCards = useMemo(() => {
    if (!analytics || !state) return [];
    return generateSevenDiagnosticAnswers(analytics, state.recurring).slice(0, 3);
  }, [analytics, state]);

  const categoryMap = useMemo(
    () => new Map((state?.categories ?? []).map((c) => [c.id, c])),
    [state?.categories]
  );

  // Build top 4 category donut slices (+ "Other" if > 4)
  const donutSegments = useMemo(() => {
    if (!analytics || analytics.expenses <= 0 || analytics.categoryBreakdown.length === 0) {
      return [];
    }
    const items = analytics.categoryBreakdown;
    const topFour = items.slice(0, 4);
    const restAmount = items.slice(4).reduce((sum, i) => sum + i.amount, 0);

    const rawSlices = topFour.map((item, idx) => {
      const cat = categoryMap.get(item.categoryId);
      return {
        id: item.categoryId,
        shortName: getShortCategoryName(cat),
        amount: item.amount,
        pct: item.sharePercent,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      };
    });

    if (restAmount > 0 && rawSlices.length === 4) {
      const last = rawSlices[3];
      rawSlices[3] = {
        id: 'other',
        shortName: 'Other',
        amount: last.amount + restAmount,
        pct: Math.round(((last.amount + restAmount) / analytics.expenses) * 100),
        color: DONUT_COLORS[3],
      };
    }

    return rawSlices;
  }, [analytics, categoryMap]);

  const arcs = useMemo(() => {
    if (!analytics || analytics.expenses <= 0 || donutSegments.length === 0) return [];
    const radius = 58;
    const center = 75;
    const gap = donutSegments.length > 1 ? 5 : 0;
    const totalAmount = donutSegments.reduce((s, x) => s + x.amount, 0) || 1;

    let angle = -90;
    return donutSegments.map((seg) => {
      const fullDeg = (seg.amount / totalAmount) * 360;
      const sweep = Math.max(8, fullDeg - gap);
      const s = (angle * Math.PI) / 180;
      const e = ((angle + sweep) * Math.PI) / 180;
      const large = sweep > 180 ? 1 : 0;
      const d = `M${center + radius * Math.cos(s)} ${center + radius * Math.sin(s)} A${radius} ${radius} 0 ${large} 1 ${center + radius * Math.cos(e)} ${center + radius * Math.sin(e)}`;
      angle += fullDeg;
      return {
        ...seg,
        d,
        pillLabel: `${seg.shortName} ${seg.pct}%`,
      };
    });
  }, [analytics, donutSegments]);

  const [yStr, mStr] = selectedMonthKey.split('-');
  const selectedDateObj = new Date(Number(yStr), Number(mStr) - 1, 1);
  const currentYear = new Date().getFullYear();
  const monthPillLabel =
    selectedDateObj.getFullYear() === currentYear
      ? selectedDateObj.toLocaleDateString('en-IN', { month: 'long' })
      : formatMonthLabel(selectedMonthKey, true);
  const centerMonthShort = selectedDateObj.toLocaleDateString('en-IN', { month: 'short' });
  const prevMonthShort = (() => {
    const prevKey = getPreviousMonthKey(selectedMonthKey);
    const [py, pm] = prevKey.split('-');
    return new Date(Number(py), Number(pm) - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
  })();

  const groupCount = analytics?.categoryBreakdown.length ?? 0;
  const maxBarValue = useMemo(
    () =>
      Math.max(
        1,
        ...compareSeries.map((b) => b.expense),
        state?.budgets.find((b) => b.categoryId === 'overall')?.monthlyCap ?? 0
      ),
    [compareSeries]
  );

  // Bottom legend labels for "Why you spent"
  const barLegendLabels = useMemo(() => {
    if (!analytics || analytics.intentBreakdown.length === 0) {
      return ['Planned', 'Convenience', 'Impulsive'];
    }
    const labels: string[] = [];
    const hasPlannedGroup = analytics.intentBreakdown.some(
      (i) => i.intent === 'necessity' || i.intent === 'planned'
    );
    if (hasPlannedGroup) labels.push('Necessity · Planned');
    if (analytics.intentBreakdown.some((i) => i.intent === 'convenience' || i.intent === 'optional')) {
      labels.push('Convenience');
    }
    if (analytics.intentBreakdown.some((i) => i.intent === 'impulsive' || i.intent === 'regrettable')) {
      labels.push('Impulsive');
    } else if (analytics.intentBreakdown.some((i) => i.intent === 'social')) {
      labels.push('Social');
    }
    return labels.length > 0 ? labels.slice(0, 3) : analytics.intentBreakdown.slice(0, 3).map((i) => i.shortLabel);
  }, [analytics]);

  const hasExpenses = (analytics?.expenses ?? 0) > 0;
  const overallCap = state?.budgets.find((b) => b.categoryId === 'overall')?.monthlyCap ?? 0;

  // Keep the selected month's bar in view.
  useEffect(() => {
    const el = barsRef.current?.querySelector<HTMLElement>('[data-active]');
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }, [selectedMonthKey, hasExpenses, reduced]);

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      {/* Header */}
      <div
        style={{ paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' }}
        className="flex items-center justify-between px-[24px] relative z-20"
      >
        <h1 className="intent-screen-title">Insights</h1>
        <Pill variant="header" onClick={() => setMonthPickerOpen((v) => !v)}>
          {`${monthPillLabel} ⌄`}
        </Pill>
      </div>

      {/* Inline month picker */}
      <AnimatePresence>
        {monthPickerOpen && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={() => setMonthPickerOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: reduced ? 0.12 : 0.2, ease: [0.32, 0.72, 0, 1] }}
              style={{ top: 'calc(66px + env(safe-area-inset-top, 0px))' }}
              className="absolute right-[24px] z-30 min-w-[184px] max-h-[240px] overflow-y-auto rounded-[22px] bg-[var(--card)] p-[6px] shadow-[var(--shadow-nav)]"
            >
              {availableMonths.map((m) => {
                const active = m === selectedMonthKey;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setManualMonthKey(m);
                      setMonthPickerOpen(false);
                    }}
                    className={`w-full text-left px-[14px] py-[10px] rounded-[16px] text-[14.5px] font-semibold border-0 cursor-pointer flex items-center justify-between ${
                      active
                        ? 'bg-[var(--white)] text-[var(--ink)]'
                        : 'bg-transparent text-[var(--white)]'
                    }`}
                  >
                    <span>{formatMonthLabel(m)}</span>
                    {active && <span className="text-[12px]">●</span>}
                  </button>
                );
              })}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Donut & Spent */}
      <div className="flex items-center gap-[22px] px-[24px] pt-[12px]">
        <motion.button
          type="button"
          layoutId="insights-donut"
          onClick={() => hasExpenses && setBreakdownOpen(true)}
          aria-label="Open spending breakdown"
          className="intent-press shrink-0 bg-transparent border-0 p-0 cursor-pointer"
          style={{ width: 150, height: 150 }}
        >
        <motion.svg
          key={selectedMonthKey}
          width="150"
          height="150"
          viewBox="0 0 150 150"
          initial={reduced ? { opacity: 0 } : { rotate: -90, scale: 0.8, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ duration: reduced ? 0.15 : 0.7, ease: [0.32, 0.72, 0, 1] }}
          className="shrink-0"
        >
          {arcs.length > 0 ? (
            arcs.map((a) => (
              <path
                key={a.id}
                d={a.d}
                stroke={a.color}
                strokeWidth="20"
                fill="none"
                strokeLinecap="round"
              />
            ))
          ) : (
            <circle
              cx="75"
              cy="75"
              r="58"
              stroke="var(--card-2)"
              strokeWidth="20"
              fill="none"
            />
          )}
          <text
            x="75"
            y="72"
            textAnchor="middle"
            fill="var(--white)"
            fontSize="15"
            fontWeight="600"
          >
            {centerMonthShort}
          </text>
          <text x="75" y="91" textAnchor="middle" fill="var(--grey)" fontSize="12">
            {`${groupCount} ${groupCount === 1 ? 'group' : 'groups'}`}
          </text>
        </motion.svg>
        </motion.button>

        <div className="flex-1 min-w-0">
          <div className="text-[15px] text-[var(--grey)] font-medium">Spent</div>
          <div className="text-[34px] font-semibold tracking-[-1px] leading-tight tabular-nums">
            {formatINR(analytics?.expenses ?? 0)}
          </div>
          {analytics && analytics.expenseDeltaPercent !== null ? (
            <div
              className="inline-flex mt-[8px] h-[28px] rounded-[14px] bg-[var(--card)] px-[11px] items-center text-[13.5px] font-semibold"
              style={{
                color: analytics.expenseDeltaPercent <= 0 ? 'var(--mint)' : 'var(--coral)',
              }}
            >
              {analytics.expenseDeltaPercent <= 0
                ? `↓ ${Math.abs(analytics.expenseDeltaPercent)}% vs ${prevMonthShort}`
                : `↑ ${analytics.expenseDeltaPercent}% vs ${prevMonthShort}`}
            </div>
          ) : (
            <div className="inline-flex mt-[8px] h-[28px] rounded-[14px] bg-[var(--card)] px-[11px] items-center text-[13.5px] font-medium text-[var(--grey)]">
              {hasExpenses ? 'First tracked month' : 'No expenses yet'}
            </div>
          )}
        </div>
      </div>

      {/* Category share pills */}
      <div className="flex gap-[6px] px-[16px] pt-[14px] flex-wrap min-h-[56px]">
        {arcs.map((seg) => (
          <button
            key={seg.id}
            type="button"
            onClick={() => setBreakdownOpen(true)}
            className="intent-press h-[36px] rounded-full bg-[var(--card)] text-[var(--white)] text-[14px] font-semibold px-[13px] inline-flex items-center gap-[7px] border-0 cursor-pointer whitespace-nowrap"
          >
            <span
              className="w-[9px] h-[9px] rounded-full"
              style={{ backgroundColor: seg.color }}
            />
            <span>{seg.pillLabel}</span>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {breakdownOpen && (
          <CategoryBreakdown
            monthKey={selectedMonthKey}
            months={availableMonths}
            onMonthChange={setManualMonthKey}
            onClose={() => setBreakdownOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* White sheet */}
      <DockedSheet top="clamp(346px, 43.8dvh, 370px)">
        {!hasExpenses ? (
          <div className="pt-[12px] pb-[120px]">
            <CatEmptyState
              surface="light"
              message="No spending this month"
              actionLabel="Log payment"
              onAction={() => openSheet('log')}
            />
          </div>
        ) : (
          <div className="px-[20px] pb-[120px]">
            <div className="flex justify-between items-center mt-[16px]">
              <span className="intent-section-title">Why you spent</span>
              <span className="text-[15px] font-semibold text-[var(--ink-2)] tabular-nums inline-flex items-baseline gap-[6px]">
                {habit.hasPriorMonth && habit.delta !== 0 && (
                  <span
                    className="text-[12.5px] font-semibold"
                    style={{
                      color: habit.delta > 0 ? 'var(--positive)' : 'var(--danger)',
                    }}
                  >
                    {habit.delta > 0 ? `+${habit.delta}` : habit.delta}
                  </span>
                )}
                <span>
                  Habit <span className="text-[22px]">{habit.score}</span>
                  <span className="text-[13.5px] text-[var(--grey-2)]">/100</span>
                </span>
              </span>
            </div>

            <div className="flex h-[14px] rounded-[7px] overflow-hidden gap-[3px] mt-[14px]">
              {(analytics?.intentBreakdown ?? []).map((item) => (
                <span
                  key={item.intent}
                  style={{
                    flex: Math.max(4, item.sharePercent),
                    backgroundColor: getIntentBarColor(item.intent),
                  }}
                />
              ))}
            </div>

            <div className="flex justify-between mt-[9px] text-[13.5px] text-[var(--grey-2)]">
              {barLegendLabels.map((lbl) => (
                <span key={lbl}>{lbl}</span>
              ))}
            </div>

            {/* Could have saved -> Worth it */}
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
                <span>
                  {worthItQueue.length > 0 ? `Rate ${worthItQueue.length}` : 'Worth it'}
                </span>
                <span className="w-[22px] h-[22px] rounded-full bg-[var(--yellow)] text-[var(--ink)] grid place-items-center text-[12px] font-bold">
                  →
                </span>
              </div>
            </button>

            {/* All months, side by side. Tap one to look at it. */}
            <div className="flex justify-between items-center mt-[18px]">
              <span className="intent-section-title">Every month</span>
              <span className="text-[13px] font-medium text-[var(--grey-2)]">
                {overallCap ? 'dotted line = budget' : 'tap a month'}
              </span>
            </div>

            <div ref={barsRef} className="mt-[14px] -mx-[20px] px-[20px] overflow-x-auto no-scrollbar">
              <div className="relative flex items-end gap-[8px] h-[160px]" style={{ width: 'max-content' }}>
                {overallCap > 0 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-0 right-0 border-t-2 border-dashed border-[var(--grey-bar)] pointer-events-none"
                    style={{ bottom: 29 + (overallCap / maxBarValue) * 100 }}
                  />
                )}
                {compareSeries.map((b, i) => {
                  const spH = b.expense > 0 ? Math.max(6, (b.expense / maxBarValue) * 100) : 4;
                  const over = overallCap > 0 && b.expense > overallCap;
                  return (
                    <button
                      key={b.monthKey}
                      type="button"
                      data-active={b.active || undefined}
                      onClick={() => setManualMonthKey(b.monthKey)}
                      className="intent-press flex flex-col items-center justify-end h-full w-[40px] bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <span
                        className={`relative z-10 mb-[4px] px-[3px] rounded-[5px] bg-[var(--sheet)] text-[11.5px] font-semibold tabular-nums whitespace-nowrap ${
                          b.active ? 'text-[var(--ink)]' : 'text-[var(--grey-2)]'
                        }`}
                      >
                        {b.expense > 0 ? formatINR(b.expense, { compact: true }) : '–'}
                      </span>
                      <motion.span
                        initial={reduced ? undefined : { scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: reduced ? 0.15 : 0.6, delay: 0.1 + i * 0.03, ease: [0.32, 0.72, 0, 1] }}
                        style={{
                          height: spH,
                          transformOrigin: 'bottom',
                          backgroundColor: b.active
                            ? 'var(--ink)'
                            : over
                              ? 'var(--coral)'
                              : b.expense > 0
                                ? 'var(--grey-bar)'
                                : 'var(--soft)',
                        }}
                        className="block w-[26px] rounded-[8px]"
                      />
                      <span
                        className={`mt-[8px] text-[13px] ${
                          b.active ? 'text-[var(--ink)] font-semibold' : 'text-[var(--grey-2)]'
                        }`}
                      >
                        {b.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex gap-[14px] mt-[8px] text-[12.5px] text-[var(--grey-2)]">
              <span className="inline-flex items-center gap-[6px]">
                <span className="w-[9px] h-[9px] rounded-[3px] bg-[var(--ink)]" /> Selected
              </span>
              {overallCap > 0 && (
                <span className="inline-flex items-center gap-[6px]">
                  <span className="w-[9px] h-[9px] rounded-[3px] bg-[var(--coral)]" /> Over budget
                </span>
              )}
            </div>

            {/* Three diagnostic question cards */}
            {diagnosticCards.length > 0 && (
              <div className="mt-[22px] space-y-[10px]">
                {diagnosticCards.map((card) => (
                  <div
                    key={card.id}
                    className="rounded-[20px] bg-[var(--soft-2)] p-[14px_16px]"
                  >
                    <div className="flex items-baseline justify-between gap-[12px]">
                      <span className="text-[13.5px] font-medium text-[var(--ink-chip)]">
                        {card.question}
                      </span>
                      <span
                        className="text-[14.5px] font-semibold tabular-nums shrink-0"
                        style={{
                          color:
                            card.tone === 'positive'
                              ? 'var(--positive)'
                              : card.tone === 'danger'
                                ? 'var(--danger)'
                                : 'var(--ink)',
                        }}
                      >
                        {card.headlineMetric}
                      </span>
                    </div>
                    <p className="mt-[5px] text-[13.5px] leading-[1.4] text-[var(--grey-dark)]">
                      {card.answer}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </DockedSheet>
    </div>
  );
}
