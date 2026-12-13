import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loadInitialState,
  resetToEmptyState,
  resetToSampleState,
  writeEntireState,
} from '../services/storage';
import type {
  BudgetRule,
  IntentSpendStoreState,
  Transaction,
} from '../types/finance';

import { calculateAvoidableAmount } from '../utils/financeIntelligence';

export interface DeletedTransactionSnapshot {
  tx: Transaction;
  index: number;
}

export interface NewTransactionInput {
  type: Transaction['type'];
  amount: number;
  title: string;
  categoryId: string;
  accountId: string;
  date?: string;
  intent: Transaction['intent'];
  worthIt?: Transaction['worthIt'];
  notes?: string;
  source?: Transaction['source'];
  upiVpa?: string;
  status?: Transaction['status'];
}

interface StoreContextValue {
  state: IntentSpendStoreState | null;
  loading: boolean;
  pendingSmsCount: number;
  reloadStore: () => Promise<void>;
  addTransaction: (
    input: NewTransactionInput,
    onWriteError?: (errMessage: string) => void
  ) => Transaction | null;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => DeletedTransactionSnapshot | null;
  restoreTransaction: (snapshot: DeletedTransactionSnapshot) => void;
  upsertBudgetRule: (input: {
    id?: string;
    categoryId: string;
    monthlyCap: number;
    warningPercent: number;
  }) => void;
  deleteBudgetRule: (id: string) => void;
  clearSampleData: () => Promise<void>;
  loadSampleData: () => Promise<void>;
  /** Generic optimistic write for accounts, goals, bills, debts, preferences. */
  mutate: (updater: (prev: IntentSpendStoreState) => IntentSpendStoreState) => void;
}

export function newId(prefix: string): string {
  const core =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${core}`;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<IntentSpendStoreState | null>(null);
  const [loading, setLoading] = useState(true);

  const reloadStore = useCallback(async () => {
    const loaded = await loadInitialState();
    setState(loaded);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    loadInitialState().then((initial) => {
      if (active) {
        setState(initial);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Re-sync if another tab or external helper modifies local fallback storage
  useEffect(() => {
    const onStorage = () => {
      void reloadStore();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [reloadStore]);

  const commit = useCallback(
    (
      updater: (prev: IntentSpendStoreState) => IntentSpendStoreState,
      onWriteError?: (msg: string) => void
    ) => {
      let prevSnapshot: IntentSpendStoreState | null = null;
      setState((prev) => {
        if (!prev) return prev;
        prevSnapshot = prev;
        const next = updater(prev);
        void writeEntireState(next).catch(() => {
          if (prevSnapshot) {
            setState(prevSnapshot);
          }
          onWriteError?.('Could not save change — rolled back');
        });
        return next;
      });
    },
    []
  );

  const addTransaction = useCallback(
    (
      input: NewTransactionInput,
      onWriteError?: (errMessage: string) => void
    ): Transaction | null => {
      const nowIso = new Date().toISOString();
      const isPlanned =
        input.intent === 'necessity' || input.intent === 'planned';
      const draft: Transaction = {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? `tx-${crypto.randomUUID()}`
            : `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: input.type,
        amount: Math.round(input.amount * 100) / 100,
        title: input.title.trim() || (input.type === 'income' ? 'Income' : 'Payment'),
        categoryId: input.categoryId,
        accountId: input.accountId,
        date: input.date ?? nowIso,
        intent: input.intent,
        isPlanned,
        worthIt: input.worthIt ?? 'unset',
        notes: input.notes ?? '',
        source: input.source ?? 'manual',
        upiVpa: input.upiVpa,
        status: input.status,
        createdAt: nowIso,
      };
      draft.avoidableAmount =
        draft.type === 'expense'
          ? calculateAvoidableAmount({ ...draft, avoidableAmount: undefined })
          : 0;

      commit((prev) => ({
        ...prev,
        transactions: [draft, ...prev.transactions],
      }), onWriteError);

      return draft;
    },
    [commit]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      commit((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) => {
          if (tx.id !== id) return tx;
          const nextIntent = patch.intent ?? tx.intent;
          const nextIsPlanned =
            typeof patch.isPlanned === 'boolean'
              ? patch.isPlanned
              : patch.intent !== undefined
                ? nextIntent === 'necessity' || nextIntent === 'planned'
                : tx.isPlanned;
          const merged: Transaction = {
            ...tx,
            ...patch,
            intent: nextIntent,
            isPlanned: nextIsPlanned,
          };
          if (
            patch.amount !== undefined ||
            patch.intent !== undefined ||
            patch.worthIt !== undefined ||
            patch.isPlanned !== undefined
          ) {
            merged.avoidableAmount =
              merged.type === 'expense'
                ? calculateAvoidableAmount({ ...merged, avoidableAmount: undefined })
                : 0;
          }
          return merged;
        }),
      }));
    },
    [commit]
  );

  const deleteTransaction = useCallback(
    (id: string): DeletedTransactionSnapshot | null => {
      if (!state) return null;
      const index = state.transactions.findIndex((t) => t.id === id);
      if (index === -1) return null;
      const tx = state.transactions[index];
      commit((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      return { tx, index };
    },
    [commit, state]
  );

  const restoreTransaction = useCallback(
    (snapshot: DeletedTransactionSnapshot) => {
      commit((prev) => {
        if (prev.transactions.some((t) => t.id === snapshot.tx.id)) {
          return prev;
        }
        const next = [...prev.transactions];
        const insertAt = Math.max(0, Math.min(snapshot.index, next.length));
        next.splice(insertAt, 0, snapshot.tx);
        return {
          ...prev,
          transactions: next,
        };
      });
    },
    [commit]
  );

  const upsertBudgetRule = useCallback(
    (input: { id?: string; categoryId: string; monthlyCap: number; warningPercent: number }) => {
      commit((prev) => {
        const existingIdx = prev.budgets.findIndex(
          (b) => (input.id && b.id === input.id) || b.categoryId === input.categoryId
        );
        const cap = Math.max(0, Math.round(input.monthlyCap));
        const warn = Math.max(10, Math.min(100, Math.round(input.warningPercent)));

        if (existingIdx !== -1) {
          const updated = prev.budgets.map((b, idx) =>
            idx === existingIdx ? { ...b, monthlyCap: cap, warningPercent: warn } : b
          );
          return { ...prev, budgets: updated };
        }

        const nextRule: BudgetRule = {
          id:
            input.id ??
            (input.categoryId === 'overall'
              ? 'bud-overall'
              : `bud-${input.categoryId.replace(/^cat-/, '')}-${Date.now().toString(36)}`),
          categoryId: input.categoryId,
          monthlyCap: cap,
          warningPercent: warn,
        };
        return { ...prev, budgets: [...prev.budgets, nextRule] };
      });
    },
    [commit]
  );

  const deleteBudgetRule = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        budgets: prev.budgets.filter((b) => b.id !== id),
      }));
    },
    [commit]
  );

  const clearSampleData = useCallback(async () => {
    const fresh = await resetToEmptyState();
    setState(fresh);
  }, []);

  const loadSampleData = useCallback(async () => {
    const seeded = await resetToSampleState();
    setState(seeded);
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      state,
      loading,
      pendingSmsCount: 0,
      reloadStore,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      restoreTransaction,
      upsertBudgetRule,
      deleteBudgetRule,
      clearSampleData,
      loadSampleData,
      mutate: commit,
    }),
    [
      state,
      loading,
      reloadStore,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      restoreTransaction,
      upsertBudgetRule,
      deleteBudgetRule,
      clearSampleData,
      loadSampleData,
      commit,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
