import { useMemo } from 'react';
import { Chip, Pill } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { formatINR, getMonthKey } from '../utils/financeIntelligence';
import {
  analyzeWorthItSummary,
  getShortCategoryName,
  type WorthItSessionItem,
} from '../utils/financeHelpers';
import { CatEmptyState, DarkHeader, formatRupeesParts } from './ScreenFrame';

interface WorthItSummaryScreenProps {
  session?: WorthItSessionItem[];
}

export function WorthItSummaryScreen({ session }: WorthItSummaryScreenProps) {
  const { pop, resetToTab, push, showToast } = useNavigation();
  const { state, upsertBudgetRule } = useStore();

  const items = session ?? [];

  const summary = useMemo(
    () => analyzeWorthItSummary(items, state?.categories ?? []),
    [items, state?.categories]
  );

  const { whole, decimals } = formatRupeesParts(summary.skipTotal);

  const handleAction = () => {
    if (summary.actionCategoryId && state) {
      const catId = summary.actionCategoryId;
      const monthKey = getMonthKey(new Date());
      const monthCatSpend = state.transactions
        .filter(
          (t) => t.type === 'expense' && t.categoryId === catId && getMonthKey(t.date) === monthKey
        )
        .reduce((sum, t) => sum + t.amount, 0);

      const existingRule = state.budgets.find((b) => b.categoryId === catId);
      const targetCap = existingRule
        ? Math.max(500, Math.round((existingRule.monthlyCap * 0.85) / 500) * 500)
        : Math.max(
            1000,
            Math.ceil(Math.max(monthCatSpend * 0.85, summary.skipTotal * 3) / 500) * 500
          );

      upsertBudgetRule({
        id: existingRule?.id,
        categoryId: catId,
        monthlyCap: targetCap,
        warningPercent: existingRule?.warningPercent ?? 80,
      });

      const cat = state.categories.find((c) => c.id === catId);
      showToast(`${getShortCategoryName(cat)} cap set at ${formatINR(targetCap)}`);
    }

    resetToTab('insights');
    window.setTimeout(() => push('budgets'), 50);
  };

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] flex flex-col overflow-hidden">
      <DarkHeader
        title="Worth it?"
        onBack={pop}
        rightSlot={
          items.length > 0 ? (
            <Chip tone="dark">{`${items.length} of ${items.length}`}</Chip>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <CatEmptyState
          surface="dark"
          message="Rate this week's spends to see your summary"
          actionLabel="Done"
          onAction={() => resetToTab('insights')}
          className="flex-1"
        />
      ) : (
        <>
          <div className="px-[24px] pt-[30px] shrink-0">
            <div className="text-[16px] font-medium text-[var(--grey)]">
              This week, next time you&apos;d skip
            </div>
            <div className="intent-hero mt-[10px]">
              ₹{whole}
              <small className="intent-hero-decimals">.{decimals}</small>
            </div>
            <div className="text-[15.5px] text-[var(--grey)] mt-[12px] leading-[1.45]">
              {summary.headlineSentence}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-[16px] pt-[24px] pb-[112px]">
            <div className="flex flex-col gap-[8px]">
              {items.map((item) => {
                const isWorth = item.verdict === 'worth';
                const isNot = item.verdict === 'not';
                const dayShort = new Date(item.date).toLocaleDateString('en-IN', {
                  weekday: 'short',
                });
                const label = dayShort ? `${item.title} · ${dayShort}` : item.title;

                return (
                  <div
                    key={item.id}
                    style={{
                      boxShadow: isWorth
                        ? 'inset 5px 0 0 var(--yellow)'
                        : isNot
                          ? 'inset 5px 0 0 var(--ink-muted)'
                          : undefined,
                      color: isWorth
                        ? 'var(--white)'
                        : isNot
                          ? 'var(--grey-dark)'
                          : 'var(--grey)',
                      textDecoration: isNot ? 'line-through' : 'none',
                    }}
                    className="flex items-center gap-[12px] h-[58px] rounded-[22px] bg-[var(--card)] px-[18px] text-[16.5px] font-semibold shrink-0"
                  >
                    <span className="flex-1 truncate">{label}</span>
                    <span className="tabular-nums">{formatINR(item.amount)}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-[12px] px-[8px] mt-[12px] text-[13.5px] text-[var(--grey)]">
              <span>
                ■ <span className="text-[var(--yellow)]">Worth it</span>
              </span>
              <span>■ Not worth it</span>
              <span>■ Neutral</span>
            </div>
          </div>

          <div className="absolute left-[16px] right-[16px] bottom-[34px] flex gap-[8px]">
            <Pill
              variant="light"
              className="flex-1 !h-[58px] !rounded-[29px] !px-[14px] !text-[16.5px]"
              onClick={handleAction}
            >
              {summary.actionButtonLabel}
            </Pill>
            <Pill
              variant="dark"
              className="!h-[58px] !rounded-[29px] !text-[16.5px]"
              onClick={() => resetToTab('insights')}
            >
              Done
            </Pill>
          </div>
        </>
      )}
    </div>
  );
}
