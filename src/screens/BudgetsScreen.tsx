import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DockedSheet, GlossyCard, ModalSheet, Pill } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import type { BudgetRule } from '../types/finance';
import { computeMonthlyAnalytics, formatINR, getMonthKey } from '../utils/financeIntelligence';
import { getShortCategoryName, leftThisMonth } from '../utils/financeHelpers';
import { CatEmptyState, DarkHeader, useHeroRoll } from './ScreenFrame';
import { SHEET_DOT_COLORS } from './insights/donut';

const WARN_OPTIONS = [70, 80, 90] as const;

export function BudgetsScreen() {
  const { pop, showToast } = useNavigation();
  const { state, upsertBudgetRule, deleteBudgetRule } = useStore();
  const reduced = useReducedMotion();

  const currentMonthKey = useMemo(() => getMonthKey(new Date()), []);

  const summary = useMemo(() => {
    if (!state) {
      return { left: 0, spent: 0, income: 0, overallCap: 0, hasCap: false, daysLeft: 1 };
    }
    return leftThisMonth(state.transactions, state.budgets, currentMonthKey);
  }, [state, currentMonthKey]);

  const analytics = useMemo(() => {
    if (!state) return null;
    return computeMonthlyAnalytics(
      state.transactions,
      state.categories,
      state.accounts,
      state.budgets,
      currentMonthKey
    );
  }, [state, currentMonthKey]);

  const safeToSpend = Math.round(Math.max(0, summary.left) / Math.max(1, summary.daysLeft));
  const rolledSafe = useHeroRoll(safeToSpend);

  const categoryCaps = useMemo(
    () => (analytics?.budgetProgress ?? []).filter((item) => item.rule.categoryId !== 'overall'),
    [analytics?.budgetProgress]
  );

  // Categories you spent on this month that have no cap yet: one tap to cap them
  const uncapped = useMemo(
    () =>
      (analytics?.categoryBreakdown ?? [])
        .filter((c) => c.amount > 0 && !state?.budgets.some((b) => b.categoryId === c.categoryId))
        .slice(0, 6),
    [analytics?.categoryBreakdown, state?.budgets]
  );

  const categoryMap = useMemo(
    () => new Map((state?.categories ?? []).map((c) => [c.id, c])),
    [state?.categories]
  );

  const expenseCategories = useMemo(
    () => (state?.categories ?? []).filter((c) => c.type === 'expense'),
    [state?.categories]
  );

  // Add / Edit cap sheet state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<BudgetRule | null>(null);
  const [draftCategoryId, setDraftCategoryId] = useState<string>('cat-dining');
  const [draftCapText, setDraftCapText] = useState<string>('12000');
  const [draftWarnPercent, setDraftWarnPercent] = useState<number>(80);

  const openEditorForRule = (rule?: BudgetRule, preferredCatId?: string, suggestedCap?: number) => {
    if (rule) {
      setEditingRule(rule);
      setDraftCategoryId(rule.categoryId);
      setDraftCapText(String(rule.monthlyCap));
      setDraftWarnPercent(rule.warningPercent || 80);
    } else {
      setEditingRule(null);
      const uncappedCat =
        preferredCatId ??
        expenseCategories.find((c) => !state?.budgets.some((b) => b.categoryId === c.id))?.id ??
        'overall';
      setDraftCategoryId(uncappedCat);
      setDraftCapText(String(suggestedCap ?? (uncappedCat === 'overall' ? 80000 : 10000)));
      setDraftWarnPercent(80);
    }
    setEditorOpen(true);
  };

  const handleSaveCap = () => {
    const parsedCap = Number(draftCapText);
    if (!Number.isFinite(parsedCap) || parsedCap <= 0) {
      showToast('Enter a valid monthly cap');
      return;
    }
    upsertBudgetRule({
      id: editingRule?.id,
      categoryId: draftCategoryId,
      monthlyCap: parsedCap,
      warningPercent: draftWarnPercent,
    });
    const label =
      draftCategoryId === 'overall'
        ? 'Overall'
        : getShortCategoryName(categoryMap.get(draftCategoryId));
    showToast(`${label} cap saved (${formatINR(parsedCap)})`);
    setEditorOpen(false);
  };

  const handleDeleteCap = () => {
    if (!editingRule) return;
    deleteBudgetRule(editingRule.id);
    const label =
      editingRule.categoryId === 'overall'
        ? 'Overall'
        : getShortCategoryName(categoryMap.get(editingRule.categoryId));
    showToast(`${label} cap removed`);
    setEditorOpen(false);
  };

  const overallRule = state?.budgets.find((b) => b.categoryId === 'overall');
  const capPresets =
    draftCategoryId === 'overall' ? [40000, 60000, 80000, 100000] : [5000, 10000, 15000, 25000];

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title="Budgets"
        onBack={pop}
        rightSlot={
          <Pill variant="header" onClick={() => openEditorForRule(undefined)}>
            Add
          </Pill>
        }
      />

      <div className="mx-[16px] mt-[22px]">
        <GlossyCard
          color="yellow"
          height={178}
          radius={28}
          onClick={() => openEditorForRule(overallRule, 'overall')}
        >
          <div className="p-[18px_20px]">
            <div className="flex justify-between text-[16px] font-semibold">
              <span>Safe to spend today</span>
              <span className="opacity-55">
                {`${summary.daysLeft} ${summary.daysLeft === 1 ? 'day' : 'days'} left`}
              </span>
            </div>
            <div className="text-[52px] font-bold tracking-[-2px] mt-[10px] leading-none tabular-nums">
              {formatINR(Math.round(rolledSafe))}
            </div>
            <div className="text-[14.5px] opacity-60 mt-[6px] truncate">
              {summary.hasCap
                ? summary.left < 0
                  ? `Over by ${formatINR(Math.abs(Math.round(summary.left)))} above ${formatINR(summary.overallCap)} overall`
                  : `${formatINR(Math.round(summary.left))} left of ${formatINR(summary.overallCap)} overall`
                : 'No overall cap set · tap to set'}
            </div>
          </div>
        </GlossyCard>
      </div>

      <DockedSheet top="clamp(296px, 41dvh, 346px)" hasFade={false}>
        {categoryCaps.length === 0 && uncapped.length === 0 ? (
          <div className="pt-[12px] pb-[40px]">
            <CatEmptyState
              surface="light"
              icon="goal"
              hint="Cap a category and we'll tell you before you cross it."
              message="No caps yet"
              actionLabel="Add cap"
              onAction={() => openEditorForRule(undefined)}
            />
          </div>
        ) : (
          <div className="pb-[40px]">
            {categoryCaps.map((item, i) => {
              const cat = categoryMap.get(item.rule.categoryId);
              const shortName = getShortCategoryName(cat);
              const isOver = item.remaining < 0 || item.percentUsed >= 100;
              const barPct = Math.max(0, Math.min(100, item.percentUsed));
              const note =
                item.remaining < 0
                  ? `Over by ${formatINR(Math.abs(Math.round(item.remaining)))} · warned at ${item.rule.warningPercent}%`
                  : item.status === 'warning'
                    ? `${formatINR(Math.round(item.remaining))} left · warned at ${item.rule.warningPercent}%`
                    : `${formatINR(Math.round(item.remaining))} left · ${formatINR(item.dailySafeAllowance)}/day`;

              return (
                <button
                  key={item.rule.id}
                  type="button"
                  onClick={() => openEditorForRule(item.rule)}
                  className="intent-press w-full text-left px-[20px] py-[12px] bg-transparent border-0 cursor-pointer block"
                >
                  <div className="flex justify-between items-baseline">
                    <span className="text-[17px] font-semibold text-[var(--ink-3)]">
                      {shortName}
                    </span>
                    <span className="text-[15px] text-[var(--grey-icon)] tabular-nums">
                      <b className="text-[var(--ink-3)]">{formatINR(item.spent)}</b> /{' '}
                      {formatINR(item.rule.monthlyCap)}
                    </span>
                  </div>
                  <div className="h-[10px] rounded-[5px] bg-[var(--soft)] mt-[10px] overflow-hidden">
                    <motion.div
                      initial={reduced ? { width: `${barPct}%` } : { width: '0%' }}
                      animate={{ width: `${barPct}%` }}
                      transition={{
                        duration: reduced ? 0.15 : 0.8,
                        delay: 0.15 + i * 0.07,
                        ease: [0.32, 0.72, 0, 1],
                      }}
                      style={{
                        backgroundColor: isOver ? 'var(--danger)' : 'var(--ink)',
                      }}
                      className="h-full rounded-[5px]"
                    />
                  </div>
                  <div
                    className="text-[13.5px] mt-[7px]"
                    style={{ color: isOver ? 'var(--danger)' : 'var(--grey-2)' }}
                  >
                    {note}
                  </div>
                </button>
              );
            })}
            {uncapped.length > 0 && (
              <div className={categoryCaps.length ? 'pt-[18px]' : 'pt-[6px]'}>
                <div className="flex items-baseline justify-between px-[20px] pb-[6px]">
                  <span className="text-[17px] font-semibold text-[var(--ink)]">
                    {categoryCaps.length ? 'No cap yet' : 'Cap where it goes'}
                  </span>
                  <span className="text-[13px] text-[var(--grey-2)]">spent this month</span>
                </div>
                {uncapped.map((c, rank) => {
                  // suggest the next round ₹500 above this month's spend
                  const suggest = Math.max(500, Math.ceil((c.amount * 1.1) / 500) * 500);
                  return (
                    <button
                      key={c.categoryId}
                      type="button"
                      onClick={() => openEditorForRule(undefined, c.categoryId, suggest)}
                      className="intent-press w-full flex items-center gap-[12px] px-[20px] min-h-[56px] bg-transparent border-0 cursor-pointer text-left"
                    >
                      <span className="w-[10px] h-[10px] rounded-full shrink-0" style={{ backgroundColor: SHEET_DOT_COLORS[rank % SHEET_DOT_COLORS.length] }} />
                      <span className="flex-1 min-w-0 truncate text-[16px] font-medium text-[var(--ink-3)]">
                        {getShortCategoryName(categoryMap.get(c.categoryId)) || c.name}
                      </span>
                      <span className="text-[15px] font-semibold text-[var(--ink-3)] tabular-nums">{formatINR(Math.round(c.amount))}</span>
                      <span className="h-[32px] px-[12px] rounded-full bg-[var(--soft)] text-[var(--ink-2)] text-[13px] font-semibold grid place-items-center shrink-0">
                        Set cap
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </DockedSheet>

      {/* Add / Edit Budget Cap Sheet */}
      <AnimatePresence>
        {editorOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.12 : 0.24 }}
            className="absolute inset-0 z-40 bg-[rgba(0,0,0,0.45)]"
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { y: '100%' }}
              animate={reduced ? { opacity: 1 } : { y: 0 }}
              exit={reduced ? { opacity: 0 } : { y: '100%' }}
              transition={{ duration: reduced ? 0.15 : 0.42, ease: [0.32, 0.72, 0, 1] }}
              className="absolute inset-0"
            >
              <ModalSheet
                onClose={() => setEditorOpen(false)}
                showPeekCard={false}
                topOffset={170}
              >
                <div className="px-[22px] pt-[6px] pb-[28px] flex flex-col gap-[18px]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[22px] font-semibold tracking-[-0.4px] text-[var(--ink)]">
                      {editingRule ? 'Edit budget cap' : 'Add budget cap'}
                    </h2>
                    {editingRule && (
                      <button
                        type="button"
                        onClick={handleDeleteCap}
                        className="intent-press h-[36px] px-[14px] rounded-full bg-[var(--soft)] text-[var(--danger)] text-[14px] font-semibold border-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {/* Category */}
                  <div>
                    <div className="text-[13.5px] font-medium text-[var(--ink-chip)] mb-[8px]">
                      Category
                    </div>
                    <div className="flex flex-wrap gap-[7px]">
                      <button
                        type="button"
                        disabled={Boolean(editingRule)}
                        onClick={() => setDraftCategoryId('overall')}
                        className={`intent-press h-[36px] px-[14px] rounded-full text-[14px] font-semibold border-0 cursor-pointer ${
                          draftCategoryId === 'overall'
                            ? 'bg-[var(--ink)] text-[var(--white)]'
                            : 'bg-[var(--soft)] text-[var(--ink-2)]'
                        } ${editingRule && draftCategoryId !== 'overall' ? 'opacity-40 cursor-default' : ''}`}
                      >
                        Overall
                      </button>
                      {expenseCategories.map((cat) => {
                        const selected = draftCategoryId === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            disabled={Boolean(editingRule)}
                            onClick={() => setDraftCategoryId(cat.id)}
                            className={`intent-press h-[36px] px-[14px] rounded-full text-[14px] font-semibold border-0 cursor-pointer ${
                              selected
                                ? 'bg-[var(--ink)] text-[var(--white)]'
                                : 'bg-[var(--soft)] text-[var(--ink-2)]'
                            } ${editingRule && !selected ? 'opacity-40 cursor-default' : ''}`}
                          >
                            {getShortCategoryName(cat)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Monthly cap amount */}
                  <div>
                    <div className="text-[13.5px] font-medium text-[var(--ink-chip)] mb-[8px]">
                      Monthly cap
                    </div>
                    <div className="flex items-center h-[54px] rounded-[18px] bg-[var(--soft)] px-[16px]">
                      <span className="text-[22px] font-semibold text-[var(--ink-chip)] mr-[6px]">
                        ₹
                      </span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={draftCapText}
                        onChange={(e) => setDraftCapText(e.target.value)}
                        placeholder="10000"
                        className="flex-1 bg-transparent border-0 outline-none text-[24px] font-semibold tracking-[-0.6px] text-[var(--ink)] tabular-nums"
                      />
                    </div>
                    <div className="flex gap-[7px] mt-[8px] flex-wrap">
                      {capPresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setDraftCapText(String(preset))}
                          className="intent-press h-[32px] px-[12px] rounded-full bg-[var(--soft-2)] text-[var(--ink-2)] text-[13px] font-semibold border-0 cursor-pointer tabular-nums"
                        >
                          {formatINR(preset, { compact: true })}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Warning threshold */}
                  <div>
                    <div className="text-[13.5px] font-medium text-[var(--ink-chip)] mb-[8px]">
                      Warn at
                    </div>
                    <div className="flex gap-[8px]">
                      {WARN_OPTIONS.map((pct) => {
                        const selected = draftWarnPercent === pct;
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setDraftWarnPercent(pct)}
                            className={`intent-press flex-1 h-[40px] rounded-full text-[14.5px] font-semibold border-0 cursor-pointer ${
                              selected
                                ? 'bg-[var(--ink)] text-[var(--white)]'
                                : 'bg-[var(--soft)] text-[var(--ink-2)]'
                            }`}
                          >
                            {`${pct}%`}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveCap}
                    className="intent-press mt-[4px] w-full h-[54px] rounded-[27px] bg-[var(--ink)] text-[var(--white)] text-[16px] font-semibold border-0 cursor-pointer"
                  >
                    Save budget cap
                  </button>
                </div>
              </ModalSheet>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
