import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  MessageSquareText,
  PiggyBank,
  QrCode,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import { INTENT_META } from '../data/defaults';
import type {
  AppTab,
  Category,
  DebtEntry,
  PaymentAccount,
  RecurringExpense,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import type { MonthlyAnalytics } from '../utils/financeIntelligence';
import { formatINR, formatMonthLabel, getMonthKey } from '../utils/financeIntelligence';
import { CategoryDonutChart, MonthlyCashflowChart } from './Charts';
import { CategoryIcon } from './Icons';

export function DashboardView({
  totalBalance,
  accountBalances,
  analytics,
  transactions,
  categories,
  accounts,
  recurring,
  debts,
  goals,
  isSampleData,
  onNavigate,
  onEditTransaction,
  onOpenAdd,
  onOpenQrPay,
  onOpenSmsImport,
  onPayRecurring,
}: {
  totalBalance: number;
  accountBalances: Array<PaymentAccount & { currentBalance: number }>;
  analytics: MonthlyAnalytics;
  transactions: Transaction[];
  categories: Category[];
  accounts: PaymentAccount[];
  recurring: RecurringExpense[];
  debts: DebtEntry[];
  goals: SavingsGoal[];
  isSampleData: boolean;
  onNavigate: (tab: AppTab) => void;
  onEditTransaction: (tx: Transaction) => void;
  onOpenAdd: () => void;
  onOpenQrPay: () => void;
  onOpenSmsImport: () => void;
  onPayRecurring: (rule: RecurringExpense) => void;
}) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const recentTxs = [...transactions]
    .filter((t) => getMonthKey(t.date) === analytics.monthKey)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  const upcomingDues = [...recurring]
    .filter((r) => r.isActive && r.type === 'expense')
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
    .slice(0, 3);

  const unratedCount = analytics.worthItCounts.unset;

  const openOwedToMe = debts
    .filter((d) => d.status === 'open' && d.direction === 'owed_to_me')
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const openIOwe = debts
    .filter((d) => d.status === 'open' && d.direction === 'i_owe')
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const totalGoalSaved = goals.reduce((sum, g) => sum + g.savedAmount, 0);
  const activeGoalCount = goals.filter((g) => g.status === 'active').length;

  return (
    <div className="space-y-6">
      {isSampleData && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300">
          <span>
            Viewing preloaded sample INR data to preview IntentSpend insights. You can reset to a blank ledger anytime in Settings.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="font-semibold text-teal-700 dark:text-teal-300 hover:underline whitespace-nowrap shrink-0 text-left cursor-pointer"
          >
            Manage Data
          </button>
        </div>
      )}

      {/* Primary Focal Financial Summary */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Combined Net Balance · {accountBalances.length} Accounts
            </p>
            <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {formatINR(totalBalance)}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatMonthLabel(analytics.monthKey)} snapshot · Habit Score{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {analytics.disciplineScore}/100
              </span>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 w-full lg:w-auto">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ArrowDownLeft className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Income</span>
              </div>
              <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                {formatINR(analytics.income)}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                <span>Expenses</span>
              </div>
              <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                {formatINR(analytics.expenses)}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <TrendingUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Net Savings</span>
              </div>
              <div
                className={`font-mono tabular-nums text-base sm:text-lg font-bold mt-1 ${
                  analytics.netSavings >= 0
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatINR(analytics.netSavings)}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30">
              <div className="flex items-center gap-1.5 text-xs text-rose-700 dark:text-rose-300">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Avoidable</span>
              </div>
              <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-rose-700 dark:text-rose-300 mt-1">
                {formatINR(analytics.avoidableSpend)}
              </div>
            </div>
          </div>
        </div>

        {/* Could Have Saved Intelligence Strip */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-slate-700 dark:text-slate-300">
            {analytics.avoidableSpend > 0 ? (
              <>
                You could have saved{' '}
                <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                  {formatINR(analytics.potentialSavings)}
                </span>{' '}
                this month ({analytics.unplannedPercent}% of spend was unplanned).
              </>
            ) : (
              <>
                100% intentional spending this month — keep logging expenses with intent tags.
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('insights')}
            className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>
              {unratedCount > 0 ? `Review ${unratedCount} unrated spend` : 'Open Intent Lab'}
            </span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Quick Actions: Scan UPI QR Pay, Parse SMS, Splits & IPO/Savings Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenQrPay}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 text-left flex items-center gap-3 transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                Scan & Pay QR
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Intent check first
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSmsImport}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 text-left flex items-center gap-3 transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <MessageSquareText className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                Parse Bank SMS
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Auto-log alerts
              </div>
            </div>
          </button>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Friend Splits & Debts
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  Owed {formatINR(openOwedToMe)} · Owe {formatINR(openIOwe)}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                <PiggyBank className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  IPO & Savings Vaults ({activeGoalCount})
                </div>
                <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {formatINR(totalGoalSaved)} reserved
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </div>

      {/* Analytical Grid: Category Breakdown + 4-Month Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Category Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap any slice or category to isolate spend
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap cursor-pointer"
            >
              Details
            </button>
          </div>
          <CategoryDonutChart
            items={analytics.categoryBreakdown}
            totalExpenses={analytics.expenses}
          />
        </section>

        <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Monthly Cashflow & Avoidable Share
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Last 4 months · Income vs. Spend with avoidable highlight
              </p>
            </div>
          </div>
          <MonthlyCashflowChart points={analytics.monthlyTrend} />
        </section>
      </div>

      {/* Budgets & Upcoming Recurring Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Budget Watchlist
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline whitespace-nowrap cursor-pointer"
            >
              Manage Budgets
            </button>
          </div>

          {analytics.budgetProgress.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No monthly budgets set yet.
            </p>
          ) : (
            <div className="space-y-4">
              {analytics.budgetProgress.slice(0, 4).map((b) => (
                <div key={b.rule.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {b.label}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 shrink-0">
                      {formatINR(b.spent)} / {formatINR(b.rule.monthlyCap)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        b.status === 'exceeded'
                          ? 'bg-rose-600'
                          : b.status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-teal-600 dark:bg-teal-500'
                      }`}
                      style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {b.status === 'exceeded'
                        ? `Over budget by ${formatINR(Math.abs(b.remaining))}`
                        : b.status === 'warning'
                          ? `Approaching limit (${b.percentUsed}%)`
                          : `${formatINR(b.remaining)} left`}
                    </span>
                    <span className="font-mono tabular-nums">{b.percentUsed}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Upcoming Bills & Recurring
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline whitespace-nowrap cursor-pointer"
            >
              View All
            </button>
          </div>

          {upcomingDues.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No upcoming recurring bills scheduled.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingDues.map((rule) => {
                const cat = categoryMap.get(rule.categoryId);
                return (
                  <div
                    key={rule.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: cat?.colorHex ?? '#0D9488' }}
                      >
                        <CategoryIcon iconKey={cat?.iconKey ?? 'repeat'} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {rule.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          Due {rule.nextDueDate} · {rule.cadence}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(rule.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onPayRecurring(rule)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-900/40 text-xs font-semibold text-teal-700 dark:text-teal-300 whitespace-nowrap cursor-pointer"
                      >
                        Log Paid
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Chronological Transactions Timeline */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Recent Transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap any entry to edit category, payment mode, or spending intent
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline whitespace-nowrap cursor-pointer"
          >
            Full Ledger
          </button>
        </div>

        {recentTxs.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No transactions logged for {formatMonthLabel(analytics.monthKey)} yet.
            </p>
            <button
              type="button"
              onClick={onOpenAdd}
              className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
            >
              Log First Transaction
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTxs.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              const acc = accountMap.get(tx.accountId);
              const intentMeta = INTENT_META[tx.intent];
              const dateLabel = new Date(tx.date).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              });

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: cat?.colorHex ?? '#475569' }}
                    >
                      <CategoryIcon iconKey={cat?.iconKey ?? 'wallet'} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        <span>{cat?.name ?? 'Other'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{acc?.name ?? 'UPI'}</span>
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
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{dateLabel}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono tabular-nums text-sm font-bold ${
                        tx.type === 'income'
                          ? 'text-teal-700 dark:text-teal-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </div>
                    {tx.type === 'expense' && !tx.isPlanned && (
                      <div className="text-[11px] text-amber-600 dark:text-amber-400">
                        Unplanned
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
