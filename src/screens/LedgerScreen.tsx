import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { INTENT_META, INTENT_ORDER } from '../data/defaults';
import { Chip, DockedSheet, Icon, Pill, Row } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import type { IntentType, PaymentKind, TransactionType } from '../types/finance';
import {
  buildTransactionsCsv,
  calculateAvoidableAmount,
  formatINR,
  formatMonthLabel,
  getAvailableMonths,
  getMonthKey,
} from '../utils/financeIntelligence';
import {
  filterLedgerTransactions,
  formatClockTime,
  getTransactionSourceLabel,
  groupTransactionsByDay,
  mapCategoryToIcon,
  mapIntentToDotTone,
} from '../utils/financeHelpers';
import { CatEmptyState, DarkHeader } from './ScreenFrame';

const MODE_CHIPS: Array<{ kind: PaymentKind; label: string }> = [
  { kind: 'upi', label: 'UPI' },
  { kind: 'bank', label: 'Bank' },
  { kind: 'card', label: 'Card' },
  { kind: 'cash', label: 'Cash' },
];

export function LedgerScreen() {
  const { pop, push, openSheet, showToast } = useNavigation();
  const { state, loading } = useStore();
  const reduced = useReducedMotion();

  const currentMonthKey = useMemo(() => getMonthKey(new Date()), []);
  const [monthKey, setMonthKey] = useState<string | 'all'>(currentMonthKey);
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');
  const [paymentKind, setPaymentKind] = useState<PaymentKind | 'all'>('all');
  const [intentFilter, setIntentFilter] = useState<IntentType | 'all'>('all');
  const [avoidableOnly, setAvoidableOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [openDrawer, setOpenDrawer] = useState<'month' | 'intent' | null>(null);

  const availableMonths = useMemo(
    () => (state ? getAvailableMonths(state.transactions) : [currentMonthKey]),
    [state, currentMonthKey]
  );

  const categoryMap = useMemo(
    () => new Map((state?.categories ?? []).map((c) => [c.id, c])),
    [state?.categories]
  );

  const accountMap = useMemo(
    () => new Map((state?.accounts ?? []).map((a) => [a.id, a])),
    [state?.accounts]
  );

  const filtered = useMemo(() => {
    if (!state) return [];
    const base = filterLedgerTransactions(state.transactions, state.categories, state.accounts, {
      monthKey,
      type: typeFilter,
      paymentKind,
      avoidableOnly,
      query,
    });
    if (intentFilter === 'all') return base;
    return base.filter((tx) => tx.intent === intentFilter);
  }, [state, monthKey, typeFilter, paymentKind, avoidableOnly, query, intentFilter]);

  const summary = useMemo(() => {
    let outTotal = 0;
    let inTotal = 0;
    let avoidableTotal = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') {
        inTotal += tx.amount;
      } else {
        outTotal += tx.amount;
        avoidableTotal += calculateAvoidableAmount(tx);
      }
    }
    return {
      entries: filtered.length,
      outTotal,
      inTotal,
      avoidableTotal,
    };
  }, [filtered]);

  const dayGroups = useMemo(() => groupTransactionsByDay(filtered), [filtered]);

  const hasActiveFilters =
    monthKey !== currentMonthKey ||
    typeFilter !== 'all' ||
    paymentKind !== 'all' ||
    intentFilter !== 'all' ||
    avoidableOnly ||
    query.trim().length > 0;

  const resetFilters = () => {
    setMonthKey(currentMonthKey);
    setTypeFilter('all');
    setPaymentKind('all');
    setIntentFilter('all');
    setAvoidableOnly(false);
    setQuery('');
    setOpenDrawer(null);
  };

  const handleExportCsv = () => {
    if (!state || filtered.length === 0) {
      showToast('No transactions to export');
      return;
    }
    const csv = buildTransactionsCsv(filtered, state.categories, state.accounts);
    const label = monthKey === 'all' ? 'all' : monthKey;
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `intent-transactions-${label}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Fallback safely on restricted WebViews
    }
    showToast(`Exported ${filtered.length} ${filtered.length === 1 ? 'entry' : 'entries'} to CSV`);
  };

  const monthChipLabel =
    monthKey === 'all'
      ? 'All months'
      : formatMonthLabel(monthKey, false).replace(/ \d{4}$/, '');

  const sheetTop = openDrawer ? 356 : 306;
  let runningRowIdx = 0;

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title="Transactions"
        onBack={pop}
        rightSlot={
          <Pill
            variant="header"
            className="!h-[42px] !rounded-[21px]"
            onClick={handleExportCsv}
          >
            CSV
          </Pill>
        }
      />

      {/* Search field */}
      <div className="mx-[16px] mt-[16px] h-[48px] rounded-[24px] bg-[var(--card)] flex items-center gap-[10px] px-[16px] text-[var(--grey)]">
        <Icon name="search" size={19} className="shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Swiggy, food, impulsive…"
          aria-label="Search transactions"
          className="flex-1 min-w-0 h-full bg-transparent border-0 outline-none text-[16px] text-[var(--white)] placeholder:text-[var(--grey)]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="intent-press w-[28px] h-[28px] rounded-full bg-[var(--card-2)] text-[var(--white)] grid place-items-center border-0 cursor-pointer shrink-0"
          >
            <Icon name="close" size={14} />
          </button>
        )}
      </div>

      {/* Filter chips */}
      <div className="flex gap-[8px] px-[16px] pt-[12px] overflow-x-auto no-scrollbar">
        <Chip
          tone="dark"
          active={monthKey !== 'all'}
          onClick={() => setOpenDrawer((prev) => (prev === 'month' ? null : 'month'))}
        >
          {monthChipLabel} ⌄
        </Chip>

        <Chip
          tone="dark"
          active={typeFilter === 'expense'}
          onClick={() => setTypeFilter((prev) => (prev === 'expense' ? 'all' : 'expense'))}
        >
          Expense
        </Chip>

        <Chip
          tone="dark"
          active={typeFilter === 'income'}
          onClick={() => setTypeFilter((prev) => (prev === 'income' ? 'all' : 'income'))}
        >
          Income
        </Chip>

        {MODE_CHIPS.map((mode) => (
          <Chip
            key={mode.kind}
            tone="dark"
            active={paymentKind === mode.kind}
            onClick={() =>
              setPaymentKind((prev) => (prev === mode.kind ? 'all' : mode.kind))
            }
          >
            {mode.label}
          </Chip>
        ))}

        <Chip
          tone="dark"
          dot="yellow"
          active={avoidableOnly}
          onClick={() => setAvoidableOnly((prev) => !prev)}
        >
          Avoidable
        </Chip>

        <Chip
          tone="dark"
          dot={intentFilter !== 'all' ? mapIntentToDotTone(intentFilter) : undefined}
          active={intentFilter !== 'all'}
          onClick={() => setOpenDrawer((prev) => (prev === 'intent' ? null : 'intent'))}
        >
          {intentFilter === 'all' ? 'Intent ⌄' : `${INTENT_META[intentFilter].shortLabel} ⌄`}
        </Chip>
      </div>

      {/* Optional inline picker drawer for Month or Intent */}
      {openDrawer === 'month' && (
        <div className="flex gap-[8px] px-[16px] pt-[10px] overflow-x-auto no-scrollbar">
          <Chip
            tone="dark"
            active={monthKey === 'all'}
            onClick={() => {
              setMonthKey('all');
              setOpenDrawer(null);
            }}
          >
            All months
          </Chip>
          {availableMonths.map((m) => (
            <Chip
              key={m}
              tone="dark"
              active={monthKey === m}
              onClick={() => {
                setMonthKey(m);
                setOpenDrawer(null);
              }}
            >
              {formatMonthLabel(m, true)}
            </Chip>
          ))}
        </div>
      )}

      {openDrawer === 'intent' && (
        <div className="flex gap-[8px] px-[16px] pt-[10px] overflow-x-auto no-scrollbar">
          <Chip
            tone="dark"
            active={intentFilter === 'all'}
            onClick={() => {
              setIntentFilter('all');
              setOpenDrawer(null);
            }}
          >
            All intents
          </Chip>
          {INTENT_ORDER.map((intent) => (
            <Chip
              key={intent}
              tone="dark"
              dot={mapIntentToDotTone(intent)}
              active={intentFilter === intent}
              onClick={() => {
                setIntentFilter(intent);
                setOpenDrawer(null);
              }}
            >
              {INTENT_META[intent].shortLabel}
            </Chip>
          ))}
        </div>
      )}

      {/* Summary strip */}
      <div className="flex justify-between mx-[16px] mt-[14px] px-[18px] py-[14px] rounded-[24px] bg-[var(--card)] tabular-nums">
        <div>
          <div className="text-[13px] text-[var(--grey)]">Entries</div>
          <div className="text-[20px] font-semibold mt-[2px]">{summary.entries}</div>
        </div>
        <div>
          <div className="text-[13px] text-[var(--grey)]">Out</div>
          <div className="text-[20px] font-semibold mt-[2px]">{formatINR(summary.outTotal)}</div>
        </div>
        <div>
          <div className="text-[13px] text-[var(--grey)]">In</div>
          <div className="text-[20px] font-semibold mt-[2px] text-[var(--mint)]">
            {formatINR(summary.inTotal)}
          </div>
        </div>
        <div>
          <div className="text-[13px] text-[var(--grey)]">Avoidable</div>
          <div className="text-[20px] font-semibold mt-[2px] text-[var(--yellow)]">
            {formatINR(summary.avoidableTotal)}
          </div>
        </div>
      </div>

      <DockedSheet top={sheetTop} hasFade={false}>
        <div className="pb-[56px]">
          {dayGroups.length > 0 ? (
            <AnimatePresence initial={false}>
              {dayGroups.map((group) => {
                const netLabel =
                  group.net >= 0
                    ? `+${formatINR(group.net)}`
                    : `−${formatINR(Math.abs(group.net))}`;

                return (
                  <div key={group.ymd}>
                    <div className="flex justify-between px-[20px] pt-[14px] pb-[2px] text-[14px] font-semibold text-[var(--grey-2)] tabular-nums">
                      <span>{group.heading}</span>
                      <span>{netLabel}</span>
                    </div>

                    {group.items.map((tx) => {
                      const idx = runningRowIdx++;
                      const cat = categoryMap.get(tx.categoryId);
                      const acc = accountMap.get(tx.accountId);
                      const intentLabel = INTENT_META[tx.intent]?.shortLabel ?? tx.intent;
                      const subtitleParts = [
                        formatClockTime(tx.date),
                        acc?.name ?? getTransactionSourceLabel(tx),
                        intentLabel,
                      ].filter(Boolean);

                      const signedAmt =
                        tx.type === 'income'
                          ? `+${formatINR(tx.amount)}`
                          : `−${formatINR(tx.amount)}`;

                      return (
                        <motion.div
                          key={tx.id}
                          layout={!reduced}
                          exit={
                            reduced
                              ? { opacity: 0 }
                              : { opacity: 0, height: 0, overflow: 'hidden' }
                          }
                          transition={{
                            duration: reduced ? 0.15 : 0.28,
                            ease: [0.32, 0.72, 0, 1],
                          }}
                        >
                          <Row
                            index={idx}
                            title={tx.title}
                            tag={tx.type === 'expense' && !tx.isPlanned ? 'Unplanned' : undefined}
                            subtitle={subtitleParts.join(' · ')}
                            amount={signedAmt}
                            amountTone={tx.type === 'income' ? 'positive' : 'default'}
                            icon={mapCategoryToIcon(cat)}
                            iconTone={idx === 0 ? 'ink' : 'soft'}
                            intentDot={mapIntentToDotTone(tx.intent)}
                            onClick={() => push('transaction-detail', { transactionId: tx.id })}
                          />
                        </motion.div>
                      );
                    })}
                  </div>
                );
              })}
            </AnimatePresence>
          ) : !loading ? (
            <CatEmptyState
              message={hasActiveFilters ? 'No matching transactions' : 'No payments yet'}
              actionLabel={hasActiveFilters ? 'Reset filters' : 'Log payment'}
              onAction={hasActiveFilters ? resetFilters : () => openSheet('log')}
              className="pt-[36px]"
            />
          ) : null}
        </div>
      </DockedSheet>
    </div>
  );
}
