import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  loadInitialState,
  resetToEmptyState,
  writeEntireState,
} from '../services/storage';
import type {
  BudgetRule,
  IntentSpendStoreState,
  PaymentAccount,
  Transaction,
} from '../types/finance';

import { calculateAvoidableAmount } from '../utils/financeIntelligence';
import {
  buildQueue,
  smsStore,
  type PendingSms,
  type RawSms,
  type ScanResult,
  type SmsMeta,
} from '../ingestion';
import { readNativeBankSms, takeIncomingSms } from '../services/androidBridge';

export interface SmsScanOutcome {
  supported: boolean;
  granted: boolean;
  added: number;
}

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
  reason?: string;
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
  /** Wipes everything on this phone and starts empty. */
  startFresh: () => Promise<void>;
  /** Generic optimistic write for accounts, goals, bills, debts, preferences. */
  mutate: (updater: (prev: IntentSpendStoreState) => IntentSpendStoreState) => void;
  /** Bank SMS waiting for review */
  smsQueue: PendingSms[];
  smsMeta: SmsMeta;
  /** Reads the phone inbox (Android). Asks for SMS permission the first time. */
  scanSms: (daysBack?: number, prompt?: boolean) => Promise<SmsScanOutcome>;
  /** Feeds raw messages through the pipeline (used by scan, the receiver, and tests). */
  ingestRawSms: (messages: RawSms[]) => ScanResult | null;
  /** Imports reviewed items. Returns an undo function. */
  importSms: (items: PendingSms[]) => () => void;
  dismissSms: (hashes: string[]) => void;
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
  const [smsQueue, setSmsQueue] = useState<PendingSms[]>(() => smsStore.queue());
  const [smsMeta, setSmsMeta] = useState<SmsMeta>(() => smsStore.meta());
  const stateRef = useRef<IntentSpendStoreState | null>(null);
  stateRef.current = state;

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
        reason: input.reason?.trim() || undefined,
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

  const startFresh = useCallback(async () => {
    const fresh = await resetToEmptyState();
    smsStore.clearAll();
    setSmsQueue([]);
    setSmsMeta(smsStore.meta());
    setState(fresh);
  }, []);


  const ingestRawSms = useCallback((messages: RawSms[]): ScanResult | null => {
    const current = stateRef.current;
    if (!current) return null;
    const res = buildQueue(messages, current, current.preferences?.userName);
    setSmsQueue(res.queue);
    setSmsMeta(smsStore.meta());
    return res;
  }, []);

  const scanSms = useCallback(
    async (daysBack = 30, prompt = false): Promise<SmsScanOutcome> => {
      const incoming = await takeIncomingSms();
      const res = await readNativeBankSms(daysBack, prompt);
      if (!res.supported || (!res.granted && incoming.length === 0)) {
        return { supported: res.supported, granted: res.granted, added: 0 };
      }
      const out = ingestRawSms(
        [...incoming, ...res.messages].map((m) => ({ id: m.id, sender: m.address, body: m.body, timestamp: m.date }))
      );
      return { supported: true, granted: true, added: out?.added ?? 0 };
    },
    [ingestRawSms]
  );

  const dismissSms = useCallback((hashes: string[]) => {
    smsStore.addDismissed(hashes);
    setSmsQueue((prev) => {
      const next = prev.filter((q) => !hashes.includes(q.hash));
      smsStore.setQueue(next);
      return next;
    });
  }, []);

  const importSms = useCallback(
    (items: PendingSms[]) => {
      const nowIso = new Date().toISOString();
      const createdTxIds: string[] = [];
      const confirmed: Array<{ id: string; before: Transaction }> = [];
      const createdAccountIds: string[] = [];
      const prevAnchors = new Map<string, PaymentAccount['balanceAnchor']>();
      commit((prev) => {
        const accounts = [...prev.accounts];
        for (const it of items) {
          if (it.newAccount && !accounts.some((a) => a.id === it.newAccount!.id)) {
            accounts.push(it.newAccount);
            createdAccountIds.push(it.newAccount.id);
          }
        }
        let transactions = prev.transactions;
        const additions: Transaction[] = [];
        for (const it of items) {
          if (it.confirmsPendingId) {
            const before = transactions.find((t) => t.id === it.confirmsPendingId);
            if (before) {
              confirmed.push({ id: before.id, before });
              transactions = transactions.map((t) =>
                t.id === before.id ? { ...t, status: 'done', smsHash: it.hash, accountId: it.accountId || t.accountId } : t
              );
              continue;
            }
          }
          const tx: Transaction = {
            id: newId('tx'),
            type: it.type,
            amount: it.amount,
            title: it.merchant,
            categoryId: it.categoryId,
            accountId: it.accountId,
            date: it.dateIso,
            intent: it.intent,
            reason: it.reason?.trim() || undefined,
            isPlanned: it.intent === 'necessity' || it.intent === 'planned',
            worthIt: 'unset',
            notes: '',
            upiVpa: it.vpa,
            smsHash: it.hash,
            merchantKey: it.merchantKey,
            source: 'sms',
            status: 'done',
            createdAt: nowIso,
          };
          tx.avoidableAmount = tx.type === 'expense' ? calculateAvoidableAmount({ ...tx, avoidableAmount: undefined }) : 0;
          createdTxIds.push(tx.id);
          additions.push(tx);
        }
        // Latest "Avl Bal" per account becomes that account's known balance.
        const anchored = accounts.map((acc) => {
          const best = items
            .filter((it) => it.accountId === acc.id && typeof it.balanceAfter === 'number')
            .sort((a, b) => b.dateIso.localeCompare(a.dateIso))[0];
          if (!best || (acc.balanceAnchor && acc.balanceAnchor.at >= best.dateIso)) return acc;
          if (!prevAnchors.has(acc.id)) prevAnchors.set(acc.id, acc.balanceAnchor);
          return { ...acc, balanceAnchor: { amount: best.balanceAfter as number, at: best.dateIso, source: 'sms' as const } };
        });
        return { ...prev, accounts: anchored, transactions: [...additions, ...transactions] };
      });
      for (const it of items) {
        smsStore.learn(it.merchantKey, { categoryId: it.categoryId, intent: it.intent, title: it.merchant });
      }
      const hashes = items.map((i) => i.hash);
      const removed = smsQueue.filter((q) => hashes.includes(q.hash));
      setSmsQueue((prev) => {
        const next = prev.filter((q) => !hashes.includes(q.hash));
        smsStore.setQueue(next);
        return next;
      });
      return () => {
        commit((prev) => ({
          ...prev,
          accounts: prev.accounts
            .filter((a) => !createdAccountIds.includes(a.id))
            .map((a) => (prevAnchors.has(a.id) ? { ...a, balanceAnchor: prevAnchors.get(a.id) } : a)),
          transactions: prev.transactions
            .filter((t) => !createdTxIds.includes(t.id))
            .map((t) => confirmed.find((c) => c.id === t.id)?.before ?? t),
        }));
        setSmsQueue((prev) => {
          const next = [...removed, ...prev.filter((q) => !hashes.includes(q.hash))];
          smsStore.setQueue(next);
          return next;
        });
      };
    },
    [commit, smsQueue]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      state,
      loading,
      pendingSmsCount: smsQueue.length,
      reloadStore,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      restoreTransaction,
      upsertBudgetRule,
      deleteBudgetRule,
      startFresh,
      mutate: commit,
      smsQueue,
      smsMeta,
      scanSms,
      ingestRawSms,
      importSms,
      dismissSms,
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
      startFresh,
      commit,
      smsQueue,
      smsMeta,
      scanSms,
      ingestRawSms,
      importSms,
      dismissSms,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
