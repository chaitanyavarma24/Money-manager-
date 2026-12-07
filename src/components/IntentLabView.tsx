import { CheckCircle2, HelpCircle, ThumbsDown, ThumbsUp } from 'lucide-react';
import { PAYMENT_KIND_LABELS } from '../data/defaults';
import type { Category, RecurringExpense, Transaction, WorthItRating } from '../types/finance';
import type { MonthlyAnalytics } from '../utils/financeIntelligence';
import {
  formatINR,
  formatMonthLabel,
  generateSevenDiagnosticAnswers,
  getMonthKey,
} from '../utils/financeIntelligence';
import { PaymentKindIcon } from './Icons';

export function IntentLabView({
  analytics,
  transactions,
  categories,
  recurring,
  onUpdateWorthIt,
  onEditTransaction,
}: {
  analytics: MonthlyAnalytics;
  transactions: Transaction[];
  categories: Category[];
  recurring: RecurringExpense[];
  onUpdateWorthIt: (txId: string, rating: WorthItRating) => void;
  onEditTransaction: (tx: Transaction) => void;
}) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const diagnosticAnswers = generateSevenDiagnosticAnswers(analytics, recurring);

  const reflectionQueue = transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        getMonthKey(t.date) === analytics.monthKey &&
        (t.worthIt === 'unset' || t.intent === 'impulsive' || t.intent === 'convenience')
    )
    .sort((a, b) => (a.worthIt === 'unset' ? -1 : 1) - (b.worthIt === 'unset' ? -1 : 1) || b.date.localeCompare(a.date))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Behavioral Headline Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Habit Discipline Score · {formatMonthLabel(analytics.monthKey, true)}
          </p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-slate-100">
              {analytics.disciplineScore}/100
            </span>
            {analytics.prevMonthExpenses > 0 && (
              <span
                className={`text-xs font-semibold ${
                  analytics.disciplineDelta >= 0
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {analytics.disciplineDelta >= 0 ? '+' : ''}
                {analytics.disciplineDelta} vs last mo
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Weighted by intentional necessity, planned ratio, and monthly savings rate.
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Planned vs. Unplanned Split
          </p>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {100 - analytics.unplannedPercent}% Planned
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-amber-100 dark:bg-amber-950/50 overflow-hidden">
            <div
              className="h-full bg-teal-600 dark:bg-teal-500"
              style={{ width: `${100 - analytics.unplannedPercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Unplanned outflow: <span className="font-mono tabular-nums">{formatINR(analytics.unplannedSpend)}</span>
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Could Have Saved This Month
          </p>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-teal-700 dark:text-teal-300">
            {formatINR(analytics.potentialSavings)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Includes <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">{formatINR(analytics.avoidableSpend)}</span> in avoidable convenience, impulsive, or regrettable spend.
          </p>
        </div>
      </section>

      {/* Spending Intent Breakdown & Payment Modes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            Why You Spent This Month
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Behavioral distribution across all 7 spending intent drivers
          </p>

          {analytics.intentBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              Log expenses to analyze your behavioral spending drivers.
            </p>
          ) : (
            <div className="space-y-4">
              {analytics.intentBreakdown.map((item) => (
                <div key={item.intent} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.badgeColor }}
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {item.label}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        ({item.count})
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                      <span className="text-slate-500 dark:text-slate-400">{item.sharePercent}%</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(item.amount)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(3, item.sharePercent)}%`,
                        backgroundColor: item.badgeColor,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            Payment Instrument Mix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Where your UPI, Bank, Card, and Cash outflows originate
          </p>

          {analytics.paymentBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              No payment instrument data for this month yet.
            </p>
          ) : (
            <div className="space-y-3.5">
              {analytics.paymentBreakdown.map((p) => (
                <div
                  key={p.kind}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300">
                      <PaymentKindIcon kind={p.kind} className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {PAYMENT_KIND_LABELS[p.kind]}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {p.count} transactions · {p.sharePercent}%
                      </div>
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatINR(p.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 7 Essential Money Questions */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            7 Questions About Your Money
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Diagnostic answers calculated directly from your local transaction ledger
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {diagnosticAnswers.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>{item.question}</span>
                </h3>
                <span
                  className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                    item.tone === 'positive'
                      ? 'text-teal-700 dark:text-teal-300'
                      : item.tone === 'danger'
                        ? 'text-rose-600 dark:text-rose-400'
                        : item.tone === 'caution'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {item.headlineMetric}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.answer}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Post-Purchase "Worth It?" Reflection Queue */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Worth-It Reflection Check-In
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Looking back, did these discretionary or unrated purchases feel worth the money?
            </p>
          </div>
        </div>

        {reflectionQueue.length === 0 ? (
          <div className="py-6 flex items-center gap-2.5 text-sm text-teal-700 dark:text-teal-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>All recent expenses have been reflected on.</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {reflectionQueue.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              return (
                <div
                  key={tx.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {tx.title}{' '}
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        · {formatINR(tx.amount)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {cat?.name ?? 'Expense'} · {new Date(tx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateWorthIt(tx.id, 'yes')}
                      className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                        tx.worthIt === 'yes'
                          ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-600 text-teal-700 dark:text-teal-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>Worth It</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateWorthIt(tx.id, 'neutral')}
                      className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                        tx.worthIt === 'neutral'
                          ? 'bg-slate-200 dark:bg-slate-700 border-slate-400 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Neutral
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateWorthIt(tx.id, 'no')}
                      className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                        tx.worthIt === 'no'
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-600 text-rose-700 dark:text-rose-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                      <span>Not Worth It</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
