import { useState } from 'react';
import type { CategoryBreakdownItem, MonthlyTrendPoint } from '../utils/financeIntelligence';
import { formatINR } from '../utils/financeIntelligence';

export function CategoryDonutChart({
  items,
  totalExpenses,
}: {
  items: CategoryBreakdownItem[];
  totalExpenses: number;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const topItems = items.slice(0, 6);

  if (topItems.length === 0 || totalExpenses === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          No expense distribution for this month yet.
        </p>
      </div>
    );
  }

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const activeItem = topItems.find((i) => i.categoryId === activeId) ?? null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 148 148" className="w-full h-full -rotate-90" aria-label="Category spending distribution">
          <circle
            cx="74"
            cy="74"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="16"
            className="text-slate-100 dark:text-slate-800"
          />
          {topItems.map((item) => {
            const fraction = item.amount / totalExpenses;
            const dashLength = Math.max(2, fraction * circumference - 2);
            const dashOffset = -cumulativePercent * circumference;
            cumulativePercent += fraction;
            const isSelected = activeId === item.categoryId;

            return (
              <circle
                key={item.categoryId}
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke={item.colorHex}
                strokeWidth={isSelected ? 19 : 16}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                className="cursor-pointer transition-all duration-150"
                style={{ opacity: activeId && !isSelected ? 0.35 : 1 }}
                onClick={() =>
                  setActiveId((prev) => (prev === item.categoryId ? null : item.categoryId))
                }
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[92px]">
            {activeItem ? activeItem.name : 'Total Spend'}
          </span>
          <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatINR(activeItem ? activeItem.amount : totalExpenses, { compact: true })}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {topItems.map((item) => {
          const isSelected = activeId === item.categoryId;
          return (
            <button
              key={item.categoryId}
              type="button"
              onClick={() =>
                setActiveId((prev) => (prev === item.categoryId ? null : item.categoryId))
              }
              className={`w-full flex items-center justify-between gap-3 py-1.5 px-2.5 rounded-lg text-left transition-colors ${
                isSelected
                  ? 'bg-slate-100 dark:bg-slate-800/90'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: item.colorHex }}
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                  {item.name}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-xs">
                <span className="text-slate-500 dark:text-slate-400">{item.sharePercent}%</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatINR(item.amount)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MonthlyCashflowChart({ points }: { points: MonthlyTrendPoint[] }) {
  const maxVal = Math.max(
    1000,
    ...points.flatMap((p) => [p.income, p.expense])
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-4 text-xs text-slate-600 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 dark:bg-teal-500" />
          Income
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 dark:bg-slate-600" />
          Total Spend
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
          Avoidable
        </span>
      </div>

      <div className="grid grid-cols-4 gap-3 sm:gap-5 items-end h-44 pt-4 border-b border-slate-200 dark:border-slate-800 pb-2">
        {points.map((point) => {
          const incPct = Math.round((point.income / maxVal) * 100);
          const expPct = Math.round((point.expense / maxVal) * 100);
          const avoidPct =
            point.expense > 0 ? Math.round((point.avoidable / point.expense) * 100) : 0;

          return (
            <div key={point.monthKey} className="flex flex-col items-center h-full justify-end gap-2">
              <div className="w-full flex items-end justify-center gap-1.5 h-32">
                <div
                  className="w-4 sm:w-5 rounded-t-md bg-teal-600 dark:bg-teal-500 transition-all duration-200"
                  style={{ height: `${Math.max(point.income > 0 ? 6 : 0, incPct)}%` }}
                  title={`Income: ${formatINR(point.income)}`}
                />
                <div
                  className="w-4 sm:w-5 rounded-t-md bg-slate-300 dark:bg-slate-700 relative overflow-hidden transition-all duration-200"
                  style={{ height: `${Math.max(point.expense > 0 ? 6 : 0, expPct)}%` }}
                  title={`Spend: ${formatINR(point.expense)} (Avoidable: ${formatINR(point.avoidable)})`}
                >
                  {avoidPct > 0 && (
                    <div
                      className="absolute bottom-0 left-0 right-0 bg-rose-500"
                      style={{ height: `${Math.min(100, avoidPct)}%` }}
                    />
                  )}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {point.label}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatINR(point.expense, { compact: true })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
