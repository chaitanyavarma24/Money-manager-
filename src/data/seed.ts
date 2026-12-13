import type { IntentSpendStoreState } from '../types/finance';
import { DEFAULT_CATEGORIES, DEFAULT_PREFERENCES } from './defaults';

export function createEmptyState(): IntentSpendStoreState {
  return {
    transactions: [],
    // A fresh install starts with only cash. Bank and UPI accounts are added by the
    // user or created from SMS, so we never show banks they don't use.
    accounts: [{ id: 'acc-cash', name: 'Cash', kind: 'cash', openingBalance: 0 }],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    budgets: [],
    recurring: [],
    debts: [],
    goals: [],
    preferences: { ...DEFAULT_PREFERENCES },
  };
}
