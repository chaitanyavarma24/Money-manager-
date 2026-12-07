import { Download, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { INTENT_META } from '../data/defaults';
import type { Category, PaymentAccount, PaymentKind, Transaction } from '../types/finance';
import {
  buildTransactionsCsv,
  calculateAvoidableAmount,
  formatINR,
  getMonthKey,
} from '../utils/financeIntelligence';
import { CategoryIcon } from './Icons';

type IntentFilter = 'all' | 'avoidable' | 'impulsive_regret' | 'unplanned' | 'worth_no';

export function LedgerView({
  transactions,
  categories,
  accounts,
  selectedMonth,
  onEditTransaction,
  onOpenAdd,
  onNotify,
}: {
  transactions: Transaction[];
  categories: Category[];
  accounts: PaymentAccount[];
  selectedMonth: string;
  onEditTransaction: (tx: Transaction) => void;
  onOpenAdd: () => void;
  onNotify: (msg: string) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentKind>('all');
  const [intentFilter, setIntentFilter] = useState<IntentFilter>('all');
  const [scopeMonth, setScopeMonth] = useState<'month' | 'all_time'>('month');

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (scopeMonth === 'month' && getMonthKey(tx.date) !== selectedMonth) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        const acc = accountMap.get(tx.accountId);
        if (paymentFilter !== 'all' && acc?.kind !== paymentFilter) return false;

        if (intentFilter === 'avoidable' && calculateAvoidableAmount(tx) <= 0) return false;
        if (
          intentFilter === 'impulsive_regret' &&
          tx.intent !== 'impulsive' &&
          tx.intent !== 'regrettable'
        ) {
          return false;
        }
        if (intentFilter === 'unplanned' && (tx.type !== 'expense' || tx.isPlanned)) return false;
        if (intentFilter === 'worth_no' && tx.worthIt !== 'no') return false;

        if (q) {
          const catName = categoryMap.get(tx.categoryId)?.name.toLowerCase() ?? '';
          const accName = acc?.name.toLowerCase() ?? '';
          const intentLabel = INTENT_META[tx.intent]?.label.toLowerCase() ?? '';
          const hit =
            tx.title.toLowerCase().includes(q) ||
            tx.notes.toLowerCase().includes(q) ||
            catName.includes(q) ||
            accName.includes(q) ||
            intentLabel.includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    transactions,
    scopeMonth,
    selectedMonth,
    typeFilter,
    paymentFilter,
    intentFilter,
    searchQuery,
    accountMap,
    categoryMap,
  ]);

  const filteredTotals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    let avoidable = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') inflow += tx.amount;
      else {
        outflow += tx.amount;
        avoidable += calculateAvoidableAmount(tx);
      }
    }
    return { inflow, outflow, avoidable };
  }, [filtered]);

  const handleExportCsv = () => {
    const csv = buildTransactionsCsv(filtered, categories, accounts);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intentspend-ledger-${scopeMonth === 'month' ? selectedMonth : 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filtered.length} transactions to CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* Search & Controls */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder="Search merchant, UPI account, category, or note..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setScopeMonth('month')}
                className={`px-3 h-9 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  scopeMonth === 'month'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Selected Month
              </button>
              <button
                type="button"
                onClick={() => setScopeMonth('all_time')}
                className={`px-3 h-9 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  scopeMonth === 'all_time'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All History
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Filter Bars */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(['all', 'expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize whitespace-nowrap cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(['all', 'upi', 'bank', 'card', 'cash'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPaymentFilter(p)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium uppercase whitespace-nowrap cursor-pointer ${
                  paymentFilter === p
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {p === 'all' ? 'All Modes' : p}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by spending intent"
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value as IntentFilter)}
            className="h-9 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
          >
            <option value="all">Intent: All Entries</option>
            <option value="avoidable">Avoidable Spend Only</option>
            <option value="impulsive_regret">Impulsive & Regrettable</option>
            <option value="unplanned">Unplanned Purchases</option>
            <option value="worth_no">Marked Not Worth It</option>
          </select>
        </div>

        {/* Filtered Summary Line */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-900 dark:text-slate-100">{filtered.length}</strong> entries
          </span>
          <span>
            Outflow:{' '}
            <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(filteredTotals.outflow)}
            </strong>
          </span>
          <span>
            Inflow:{' '}
            <strong className="font-mono tabular-nums text-teal-700 dark:text-teal-300">
              {formatINR(filteredTotals.inflow)}
            </strong>
          </span>
          <span>
            Avoidable:{' '}
            <strong className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
              {formatINR(filteredTotals.avoidable)}
            </strong>
          </span>
        </div>
      </section>

      {/* Chronological Ledger List */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-3">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              No transactions match your current filters.
            </p>
            <button
              type="button"
              onClick={onOpenAdd}
              className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
            >
              Log New Transaction
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              const acc = accountMap.get(tx.accountId);
              const intentMeta = INTENT_META[tx.intent];
              const avoidable = calculateAvoidableAmount(tx);
              const dateStr = new Date(tx.date).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full px-4 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: cat?.colorHex ?? '#475569' }}
                    >
                      <CategoryIcon iconKey={cat?.iconKey ?? 'wallet'} className="w-4 h-4" />
                    </span>

                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{cat?.name ?? 'Other'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{acc?.name ?? 'Account'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{dateStr}</span>
                        {tx.type === 'expense' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                intentMeta.tone === 'danger'
                                  ? 'text-rose-600 dark:text-rose-400 font-medium'
                                  : intentMeta.tone === 'caution'
                                    ? 'text-amber-600 dark:text-amber-400 font-medium'
                                    : ''
                              }
                            >
                              {intentMeta.label}
                            </span>
                            {!tx.isPlanned && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-600 dark:text-amber-400">Unplanned</span>
                              </>
                            )}
                          </>
                        )}
                      </div>
                      {tx.notes && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-lg">
                          {tx.notes}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <div
                      className={`font-mono tabular-nums text-sm sm:text-base font-bold ${
                        tx.type === 'income'
                          ? 'text-teal-700 dark:text-teal-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </div>
                    {avoidable > 0 && (
                      <div className="font-mono tabular-nums text-[11px] text-rose-600 dark:text-rose-400">
                        {formatINR(avoidable)} avoidable
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
