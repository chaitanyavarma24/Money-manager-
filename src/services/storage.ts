import { openDB, type IDBPDatabase } from 'idb';
import { createEmptyState } from '../data/seed';
import type {
  AppPreferences,
  BudgetRule,
  Category,
  DebtEntry,
  IntentSpendStoreState,
  PaymentAccount,
  RecurringExpense,
  SavingsGoal,
  Transaction,
} from '../types/finance';

const DB_NAME = 'intentspend-local-db';
const DB_VERSION = 2;
const LS_FALLBACK_KEY = 'intentspend_state_v1';

interface IntentSpendDBSchema {
  transactions: { key: string; value: Transaction };
  accounts: { key: string; value: PaymentAccount };
  categories: { key: string; value: Category };
  budgets: { key: string; value: BudgetRule };
  recurring: { key: string; value: RecurringExpense };
  debts: { key: string; value: DebtEntry };
  goals: { key: string; value: SavingsGoal };
  meta: { key: string; value: { id: string; value: AppPreferences } };
}

let dbPromise: Promise<IDBPDatabase<IntentSpendDBSchema>> | null = null;

async function getDB(): Promise<IDBPDatabase<IntentSpendDBSchema> | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return null;
  }
  try {
    if (!dbPromise) {
      dbPromise = openDB<IntentSpendDBSchema>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('transactions')) {
            db.createObjectStore('transactions', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('accounts')) {
            db.createObjectStore('accounts', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('categories')) {
            db.createObjectStore('categories', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('budgets')) {
            db.createObjectStore('budgets', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('recurring')) {
            db.createObjectStore('recurring', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('debts')) {
            db.createObjectStore('debts', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('goals')) {
            db.createObjectStore('goals', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('meta')) {
            db.createObjectStore('meta', { keyPath: 'id' });
          }
        },
      });
    }
    return await dbPromise;
  } catch {
    return null;
  }
}

function readLocalFallback(): IntentSpendStoreState | null {
  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IntentSpendStoreState>;
    if (!parsed || !Array.isArray(parsed.transactions)) return null;
    return {
      transactions: parsed.transactions,
      accounts: parsed.accounts ?? [],
      categories: parsed.categories ?? [],
      budgets: parsed.budgets ?? [],
      recurring: parsed.recurring ?? [],
      debts: parsed.debts ?? [],
      goals: parsed.goals ?? [],
      preferences: parsed.preferences!,
    };
  } catch {
    return null;
  }
}

function writeLocalFallback(state: IntentSpendStoreState): void {
  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota exceptions silently
  }
}

export async function writeEntireState(state: IntentSpendStoreState): Promise<void> {
  writeLocalFallback(state);
  const db = await getDB();
  if (!db) return;

  const tx = db.transaction(
    ['transactions', 'accounts', 'categories', 'budgets', 'recurring', 'debts', 'goals', 'meta'],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore('transactions').clear(),
    tx.objectStore('accounts').clear(),
    tx.objectStore('categories').clear(),
    tx.objectStore('budgets').clear(),
    tx.objectStore('recurring').clear(),
    tx.objectStore('debts').clear(),
    tx.objectStore('goals').clear(),
    tx.objectStore('meta').clear(),
  ]);

  for (const item of state.transactions) await tx.objectStore('transactions').put(item);
  for (const item of state.accounts) await tx.objectStore('accounts').put(item);
  for (const item of state.categories) await tx.objectStore('categories').put(item);
  for (const item of state.budgets) await tx.objectStore('budgets').put(item);
  for (const item of state.recurring) await tx.objectStore('recurring').put(item);
  for (const item of state.debts) await tx.objectStore('debts').put(item);
  for (const item of state.goals) await tx.objectStore('goals').put(item);
  await tx.objectStore('meta').put({ id: 'preferences', value: state.preferences });
  await tx.done;
}

/** Records the old in-app sample dataset created. Removed on load so no install keeps fake data. */
const OLD_SAMPLE_IDS = new Set(
  (
    'tx-cur-sal tx-cur-rent tx-cur-groc-1 tx-cur-swiggy tx-cur-zepto tx-cur-social tx-cur-elec tx-cur-shop ' +
    'tx-cur-metro tx-cur-ott tx-cur-freelance tx-cur-med tx-prev-sal tx-prev-rent tx-prev-groc tx-prev-dining ' +
    'tx-prev-impulse tx-prev-social tx-prev-util tx-two-sal tx-two-rent tx-two-groc tx-two-regret tx-two-dining ' +
    'rec-rent rec-fiber rec-card-bill rec-streaming debt-rahul-split debt-ankit-cab debt-priya-tickets ' +
    'goal-ipo goal-buy-monitor goal-emergency'
  ).split(' ')
);
const OLD_SAMPLE_BUDGETS: Record<string, number> = {
  'bud-overall': 45000,
  'bud-dining': 6500,
  'bud-shopping': 5000,
  'bud-social': 4500,
  'bud-groceries': 8000,
};
const OLD_SAMPLE_ACCOUNTS = new Set(['acc-hdfc-bank', 'acc-gpay-upi', 'acc-phonepe-upi', 'acc-icici-card']);

function stripOldSampleData(raw: Partial<IntentSpendStoreState>): Partial<IntentSpendStoreState> {
  const flagged = Boolean((raw.preferences as { isSampleData?: boolean } | undefined)?.isSampleData);
  const keep = <T extends { id: string }>(list?: T[]) => (list ?? []).filter((x) => !OLD_SAMPLE_IDS.has(x.id));
  const transactions = keep(raw.transactions);
  const used = new Set(transactions.map((t) => t.accountId));
  return {
    ...raw,
    transactions,
    recurring: keep(raw.recurring),
    debts: keep(raw.debts),
    goals: keep(raw.goals),
    accounts: (raw.accounts ?? []).filter((a) => !OLD_SAMPLE_ACCOUNTS.has(a.id) || used.has(a.id)),
    // Only drop a budget if it is still exactly the old sample value; anything the user changed stays.
    budgets: flagged ? (raw.budgets ?? []).filter((b) => OLD_SAMPLE_BUDGETS[b.id] !== b.monthlyCap) : raw.budgets,
  };
}

/** Brings any saved or backed-up state (old app versions included) to the current shape. */
export function normalizeState(input: Partial<IntentSpendStoreState>): IntentSpendStoreState {
  return migrateLoadedState(input);
}

function migrateLoadedState(input: Partial<IntentSpendStoreState>): IntentSpendStoreState {
  const raw = stripOldSampleData(input);
  const baseline = createEmptyState();
  const { isSampleData: _drop, ...prefs } = (raw.preferences ?? baseline.preferences) as IntentSpendStoreState['preferences'] & {
    isSampleData?: boolean;
  };
  void _drop;

  return {
    transactions: Array.isArray(raw.transactions)
      ? raw.transactions.map((tx) => ({
          ...tx,
          worthIt: tx.worthIt ?? 'unset',
          notes: tx.notes ?? '',
          isPlanned:
            typeof tx.isPlanned === 'boolean'
              ? tx.isPlanned
              : tx.intent === 'necessity' || tx.intent === 'planned',
        }))
      : [],
    accounts:
      Array.isArray(raw.accounts) && raw.accounts.length > 0 ? raw.accounts : baseline.accounts,
    categories:
      Array.isArray(raw.categories) && raw.categories.length > 0
        ? raw.categories
        : baseline.categories,
    budgets: Array.isArray(raw.budgets) ? raw.budgets : baseline.budgets,
    recurring: Array.isArray(raw.recurring) ? raw.recurring : [],
    debts: Array.isArray(raw.debts) ? raw.debts : [],
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    preferences: {
      ...baseline.preferences,
      ...prefs,
    },
  };
}

export async function loadInitialState(): Promise<IntentSpendStoreState> {
  const db = await getDB();
  if (db) {
    try {
      const [transactions, accounts, categories, budgets, recurring, debts, goals, metaPref] =
        await Promise.all([
          db.getAll('transactions'),
          db.getAll('accounts'),
          db.getAll('categories'),
          db.getAll('budgets'),
          db.getAll('recurring'),
          db.getAll('debts'),
          db.getAll('goals'),
          db.get('meta', 'preferences'),
        ]);

      if (metaPref?.value && categories.length > 0 && accounts.length > 0) {
        const state = migrateLoadedState({
          transactions,
          accounts,
          categories,
          budgets,
          recurring,
          debts,
          goals,
          preferences: metaPref.value,
        });
        writeLocalFallback(state);
        return state;
      }
    } catch {
      // Fallback below
    }
  }

  const fallback = readLocalFallback();
  if (fallback && fallback.categories?.length > 0) {
    const migrated = migrateLoadedState(fallback);
    await writeEntireState(migrated);
    return migrated;
  }

  const freshEmpty = createEmptyState();
  await writeEntireState(freshEmpty);
  return freshEmpty;
}

export async function resetToEmptyState(): Promise<IntentSpendStoreState> {
  const fresh = createEmptyState();
  await writeEntireState(fresh);
  return fresh;
}


export function validateBackupPayload(rawText: string): IntentSpendStoreState {
  const parsed = JSON.parse(rawText) as Partial<IntentSpendStoreState>;
  if (
    !parsed ||
    !Array.isArray(parsed.transactions) ||
    !Array.isArray(parsed.accounts) ||
    !Array.isArray(parsed.categories) ||
    !Array.isArray(parsed.budgets) ||
    !Array.isArray(parsed.recurring) ||
    !parsed.preferences
  ) {
    throw new Error('Invalid IntentSpend backup file format.');
  }
  return {
    transactions: parsed.transactions,
    accounts: parsed.accounts,
    categories: parsed.categories,
    budgets: parsed.budgets,
    recurring: parsed.recurring,
    debts: Array.isArray(parsed.debts) ? parsed.debts : [],
    goals: Array.isArray(parsed.goals) ? parsed.goals : [],
    preferences: parsed.preferences,
  };
}
