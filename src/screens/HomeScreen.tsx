import { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { INTENT_META } from '../data/defaults';
import { Avatar, DockedSheet, Icon, IconCircle, Pill, Row } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { computeMonthlyAnalytics, formatINR, getMonthKey } from '../utils/financeIntelligence';
import {
  findUpcomingBillWithinDays,
  formatClockTime,
  formatCompactCap,
  getTransactionSourceLabel,
  leftThisMonth,
  mapCategoryToIcon,
  mapIntentToDotTone,
} from '../utils/financeHelpers';
import { CatEmptyState, formatRupeesParts, useHeroRoll } from './ScreenFrame';

const BUBBLE_COLORS = [
  { bg: 'var(--yellow)', fg: 'var(--ink)', size: 44, pos: 'left-[8px] top-[16px]', iconSize: 20 },
  { bg: 'var(--mint)', fg: 'var(--ink)', size: 38, pos: 'left-[46px] top-[-2px]', iconSize: 17 },
  { bg: 'var(--blue)', fg: 'var(--white)', size: 36, pos: 'left-[66px] top-[30px]', iconSize: 16 },
] as const;

export function HomeScreen() {
  const { push, openSheet, showToast, resetToTab, setWalletSegment } = useNavigation();
  const { state, loading, pendingSmsCount, clearSampleData } = useStore();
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

  // No budget and no income yet: "left" would just be minus what you spent, which reads like debt.
  const showSpentHero = !summary.hasCap && summary.income <= 0;
  const heroLabel = summary.hasCap ? 'Left this month' : showSpentHero ? 'Spent this month' : 'Left from income';
  const rolled = useHeroRoll(showSpentHero ? summary.spent : summary.left);
  const { whole, decimals } = formatRupeesParts(rolled);
  const isNegativeLeft = rolled < -0.005;

  const categoryMap = useMemo(
    () => new Map((state?.categories ?? []).map((c) => [c.id, c])),
    [state?.categories]
  );

  const monthTransactions = useMemo(() => {
    if (!state) return [];
    return state.transactions
      .filter((tx) => getMonthKey(tx.date) === currentMonthKey)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [state, currentMonthKey]);

  const upcomingBill = useMemo(
    () => (state ? findUpcomingBillWithinDays(state.recurring, 3) : null),
    [state]
  );

  const topCategories = analytics?.categoryBreakdown.slice(0, 3) ?? [];
  const extraCategoriesCount = Math.max(0, (analytics?.categoryBreakdown.length ?? 0) - 3);
  const isSampleData = Boolean(state?.preferences.isSampleData);

  const handleBellTap = () => {
    const parts: string[] = [];
    if (pendingSmsCount > 0) parts.push(`${pendingSmsCount} SMS pending`);
    if (upcomingBill) parts.push(`${upcomingBill.bill.title} ${upcomingBill.dueLabel.toLowerCase()}`);
    showToast(parts.length > 0 ? parts.join(' · ') : 'No upcoming bills or SMS alerts');
  };

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      {/* Top avatar & bell */}
      <div
        style={{ paddingTop: 'calc(14px + env(safe-area-inset-top, 0px))' }}
        className="flex items-center justify-between px-[24px]"
      >
        <Avatar
          seed={0}
          size={48}
          onClick={() => push('profile')}
          ariaLabel="Open Profile"
        />

        <div className="flex items-center gap-[8px]">
          {isSampleData && (
            <button
              type="button"
              onClick={() => {
                void clearSampleData();
                showToast('Sample data cleared');
              }}
              className="intent-press h-[30px] px-[12px] rounded-full bg-[var(--card)] text-[12.5px] font-medium text-[var(--grey)] inline-flex items-center gap-[6px] border-0 cursor-pointer"
            >
              <span>Sample data</span>
              <span className="text-[var(--yellow)] font-semibold">· Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleBellTap}
            aria-label="Notifications"
            className="intent-press w-[44px] h-[44px] -mr-[10px] rounded-full grid place-items-center bg-transparent border-0 text-[var(--bell)] cursor-pointer"
          >
            <Icon name="bell" size={22} />
          </button>
        </div>
      </div>

      {/* Left this month */}
      <div className="px-[24px] pt-[28px]">
        <div className="text-[17px] font-medium text-[var(--grey)]">{heroLabel}</div>
        <div className="intent-hero mt-[10px]">
          {isNegativeLeft ? '−' : ''}₹{whole}
          <small className="intent-hero-decimals">.{decimals}</small>
        </div>

        {/* Launcher pills */}
        <div className="flex items-center gap-[8px] mt-[22px]">
          <Pill variant="light" leadingIcon="plus" onClick={() => openSheet('log')}>
            Log
          </Pill>
          <Pill variant="dark" leadingIcon="qr" onClick={() => openSheet('scan-pay')}>
            Scan &amp; Pay
          </Pill>
          {pendingSmsCount > 0 && (
            <Pill variant="dark" badge={pendingSmsCount} onClick={() => openSheet('sms-review')}>
              SMS
            </Pill>
          )}
        </div>
      </div>

      {/* Spent capsule -> Budgets */}
      <button
        type="button"
        onClick={() => push('budgets')}
        className="intent-press w-[calc(100%-32px)] mx-[16px] mt-[26px] h-[92px] rounded-[30px] bg-[var(--card)] flex items-center justify-between pl-[22px] pr-[20px] border-0 cursor-pointer text-left"
      >
        <div className="min-w-0 pr-2">
          <div className="text-[16px] font-medium text-[var(--grey)]">
            Spent · {summary.daysLeft} {summary.daysLeft === 1 ? 'day' : 'days'} left
          </div>
          <div className="text-[24px] font-semibold tracking-[-0.4px] text-[var(--white)] mt-[4px] tabular-nums truncate">
            {summary.hasCap || !showSpentHero ? formatINR(summary.spent) : 'Set a budget'}{' '}
            {summary.hasCap ? (
              <span className="text-[16px] font-medium text-[var(--grey-dark)]">
                of {formatCompactCap(summary.overallCap)}
              </span>
            ) : (
              <span className="text-[16px] font-medium text-[var(--grey-dark)]">{showSpentHero ? '' : '· no budget'}</span>
            )}
          </div>
        </div>

        {/* Live top category bubble cluster */}
        <div className="relative w-[132px] h-[70px] shrink-0" aria-hidden="true">
          {topCategories.map((catItem, i) => {
            const bubble = BUBBLE_COLORS[i];
            const cat = categoryMap.get(catItem.categoryId);
            const iconName = mapCategoryToIcon(cat);
            return (
              <span
                key={catItem.categoryId}
                className={`absolute ${bubble.pos} rounded-full grid place-items-center`}
                style={{
                  width: bubble.size,
                  height: bubble.size,
                  backgroundColor: bubble.bg,
                  color: bubble.fg,
                  boxShadow: '0 0 0 3px var(--card)',
                }}
              >
                <Icon name={iconName} size={bubble.iconSize} />
              </span>
            );
          })}
          {extraCategoriesCount > 0 && (
            <span
              className="absolute right-0 top-[12px] w-[40px] h-[40px] rounded-full bg-[var(--light-pill)] text-[var(--ink)] grid place-items-center text-[13px] font-bold"
              style={{ boxShadow: '0 0 0 3px var(--card)' }}
            >
              +{extraCategoriesCount}
            </span>
          )}
        </div>
      </button>

      {/* Docked White Sheet: Transactions (drag up past 60px -> Ledger) */}
      <DockedSheet top="clamp(368px, 47.4dvh, 400px)" onDragUpTrigger={() => openSheet('ledger')}>
        <div className="flex items-center justify-between px-[18px] pt-[12px] pb-[6px]">
          <IconCircle
            icon="filter"
            size={38}
            iconSize={18}
            tone="soft"
            className="!text-[var(--grey-icon)]"
            onClick={() => openSheet('ledger')}
            ariaLabel="Filter transactions"
          />
          <button
            type="button"
            onClick={() => openSheet('ledger')}
            className="intent-press text-[19px] font-semibold text-[var(--ink-2)] bg-transparent border-0 cursor-pointer"
          >
            Transactions
          </button>
          <IconCircle
            icon="search"
            size={38}
            iconSize={18}
            tone="soft"
            className="!text-[var(--grey-icon)]"
            onClick={() => openSheet('ledger')}
            ariaLabel="Search transactions"
          />
        </div>

        <div className="pb-[120px]">
          {upcomingBill && (
            <Row
              index={0}
              title={upcomingBill.bill.title}
              subtitle={`${upcomingBill.dueLabel} · Recurring`}
              amount={formatINR(upcomingBill.bill.amount)}
              amountTone="muted"
              icon={mapCategoryToIcon(categoryMap.get(upcomingBill.bill.categoryId))}
              iconTone="soft"
              intentDot={mapIntentToDotTone(upcomingBill.bill.intent)}
              onClick={() => {
                resetToTab('wallet');
                setWalletSegment('bills');
              }}
            />
          )}

          {monthTransactions.length > 0 ? (
            <AnimatePresence initial={false}>
              {monthTransactions.map((tx, idx) => {
                const cat = categoryMap.get(tx.categoryId);
                const intentLabel = INTENT_META[tx.intent]?.shortLabel ?? tx.intent;
                const timeStr = formatClockTime(tx.date);
                const sourceStr = getTransactionSourceLabel(tx);
                const subtitle = [timeStr, sourceStr, intentLabel].filter(Boolean).join(' · ');
                const signedAmt =
                  tx.type === 'income' ? `+${formatINR(tx.amount)}` : `−${formatINR(tx.amount)}`;

                return (
                  <motion.div
                    key={tx.id}
                    layout={!reduced}
                    exit={
                      reduced
                        ? { opacity: 0 }
                        : { opacity: 0, height: 0, overflow: 'hidden' }
                    }
                    transition={{ duration: reduced ? 0.15 : 0.28, ease: [0.32, 0.72, 0, 1] }}
                  >
                    <Row
                      index={idx + (upcomingBill ? 1 : 0)}
                      title={tx.title}
                      subtitle={subtitle}
                      amount={signedAmt}
                      amountTone={tx.type === 'income' ? 'positive' : 'default'}
                      icon={mapCategoryToIcon(cat)}
                      iconTone={idx === 0 && !upcomingBill ? 'ink' : 'soft'}
                      intentDot={mapIntentToDotTone(tx.intent)}
                      onClick={() => push('transaction-detail', { transactionId: tx.id })}
                    />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          ) : !loading && !upcomingBill ? (
            <CatEmptyState
              message="No payments yet"
              actionLabel="Log payment"
              onAction={() => openSheet('log')}
              className="pt-[24px]"
            />
          ) : null}
        </div>
      </DockedSheet>
    </div>
  );
}
