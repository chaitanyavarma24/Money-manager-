import type { IntentSpendStoreState } from '../types/finance';
import { getMonthKey } from '../utils/financeIntelligence';
import { computeBriefHabitScore, toLocalYmd } from '../utils/financeHelpers';
import { accountBalance } from './domain';

export interface ProfileStats {
  tracked: number;
  habit: number | null;
  streak: number;
  since?: string;
  monthSpent: number;
  monthIncome: number;
  knownBalance: number;
  unknownBalances: number;
}

/** Days in a row (ending today or yesterday) with at least one payment logged or rated. */
function streakDays(state: IntentSpendStoreState, now = new Date()): number {
  const days = new Set<string>();
  for (const t of state.transactions) {
    days.add(toLocalYmd(t.date));
    days.add(toLocalYmd(t.createdAt));
  }
  const d = new Date(now);
  if (!days.has(toLocalYmd(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(toLocalYmd(d))) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function profileStats(state: IntentSpendStoreState, now = new Date()): ProfileStats {
  const key = getMonthKey(now);
  let tracked = 0;
  let monthSpent = 0;
  let monthIncome = 0;
  let first: string | undefined;
  for (const t of state.transactions) {
    if (t.status === 'pending_payment') continue;
    if (!first || t.date < first) first = t.date;
    if (t.type === 'expense') tracked += t.amount;
    if (getMonthKey(t.date) === key) {
      if (t.type === 'expense') monthSpent += t.amount;
      else monthIncome += t.amount;
    }
  }
  let knownBalance = 0;
  let unknownBalances = 0;
  for (const a of state.accounts) {
    if (a.kind === 'card') continue;
    const b = accountBalance(state, a.id);
    if (b === null) unknownBalances += 1;
    else knownBalance += b;
  }
  const hasMonth = state.transactions.some((t) => t.type === 'expense' && getMonthKey(t.date) === key);
  return {
    tracked,
    habit: hasMonth ? computeBriefHabitScore(state.transactions, state.budgets, key).score : null,
    streak: streakDays(state, now),
    since: first,
    monthSpent,
    monthIncome,
    knownBalance,
    unknownBalances,
  };
}
