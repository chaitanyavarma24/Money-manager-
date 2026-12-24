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
  getShortCategoryName,
  getTransactionSourceLabel,
  leftThisMonth,
  mapCategoryToIcon,
  mapIntentToDotTone,
} from '../utils/financeHelpers';
import { CatEmptyState, formatRupeesParts, useHeroRoll } from './ScreenFrame';


export function HomeScreen() {
  const { push, openSheet, showToast, resetToTab, setWalletSegment } = useNavigation();
  const { state, loading, pendingSmsCount } = useStore();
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

  const topCategories = analytics?.categoryBreakdown.slice(0, 1) ?? [];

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
          name={state?.preferences.userName?.trim() || 'Me'}
          seed={0}
          size={48}
          onClick={() => push('profile')}
          ariaLabel="Open Profile"
        />

        <div className="flex items-center gap-[8px]">
          {pendingSmsCount > 0 && (
            <button
              type="button"
              onClick={() => openSheet('sms-review')}
              aria-label={`${pendingSmsCount} new payments from SMS`}
              className="intent-press h-[38px] pl-[12px] pr-[14px] rounded-full bg-[var(--card)] border-0 text-[var(--white)] text-[14px] font-semibold inline-flex items-center gap-[8px] cursor-pointer"
            >
              <span className="w-[20px] h-[20px] rounded-full bg-[var(--yellow)] text-[var(--ink)] text-[12px] font-bold grid place-items-center tabular-nums">
                {pendingSmsCount > 9 ? '9+' : pendingSmsCount}
              </span>
              new from SMS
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
        </div>
      </div>

      {/* Spent capsule -> Budgets */}
      <button
        type="button"
        onClick={() => push('budgets')}
        className="intent-press w-[calc(100%-32px)] mx-[16px] mt-[26px] h-[92px] rounded-[30px] bg-[var(--card)] flex items-center justify-between pl-[22px] pr-[20px] border-0 cursor-pointer text-left"
      >
        <div className="min-w-0 pr-2">
          <div className="text-[15px] font-medium text-[var(--grey)]">
            Spent · {summary.daysLeft} {summary.daysLeft === 1 ? 'day' : 'days'} left
          </div>
          <div className="text-[clamp(20px,6.2vw,24px)] font-semibold tracking-[-0.4px] text-[var(--white)] mt-[2px] tabular-nums truncate">
            {summary.hasCap || !showSpentHero ? formatINR(summary.spent) : 'Set a budget'}{' '}
            {summary.hasCap ? (
              <span className="text-[16px] font-medium text-[var(--grey-dark)]">
                of {formatCompactCap(summary.overallCap)}
              </span>
            ) : (
              <span className="text-[16px] font-medium text-[var(--grey-dark)]">{showSpentHero ? '' : '· no budget'}</span>
            )}
          </div>
          {summary.hasCap && (
            <div className="mt-[8px] h-[5px] w-full max-w-[170px] rounded-full bg-[var(--card-2)] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${Math.min(100, Math.round((summary.spent / Math.max(1, summary.overallCap)) * 100))}%`,
                  backgroundColor: summary.spent > summary.overallCap ? 'var(--coral)' : 'var(--yellow)',
                }}
              />
            </div>
          )}
        </div>

        {/* Where most of it went: one calm line instead of a bubble cluster */}
        {topCategories[0] && summary.spent > 0 && (
          <div className="shrink-0 text-right max-w-[120px]" aria-hidden="true">
            <div className="text-[12.5px] text-[var(--grey-dark)]">Most on</div>
            <div className="text-[16px] font-semibold text-[var(--white)] truncate">
              {getShortCategoryName(categoryMap.get(topCategories[0].categoryId)) || topCategories[0].name}
            </div>
            <div className="text-[12.5px] text-[var(--grey-2)] tabular-nums">
              {Math.round((topCategories[0].amount / Math.max(1, summary.spent)) * 100)}% of spend
            </div>
          </div>
        )}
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
            className="intent-press min-h-[38px] px-[6px] text-[19px] font-semibold text-[var(--ink-2)] bg-transparent border-0 cursor-pointer"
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
