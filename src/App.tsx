import { useCallback, useEffect, useMemo, useState } from 'react';
import { BudgetsView } from './components/BudgetsView';
import { DashboardView } from './components/DashboardView';
import { IntentLabView } from './components/IntentLabView';
import { LedgerView } from './components/LedgerView';
import { AppShellNavigation } from './components/Navigation';
import { QrPaySheet, type QrPaySubmission } from './components/QrPaySheet';
import { SettingsView } from './components/SettingsView';
import { SmsImportSheet } from './components/SmsImportSheet';
import { TransactionSheet } from './components/TransactionSheet';
import {
  loadInitialState,
  resetToEmptyState,
  resetToSampleState,
  validateBackupPayload,
  writeEntireState,
} from './services/storage';
import type {
  AppPreferences,
  AppTab,
  BudgetRule,
  Category,
  DebtEntry,
  IntentSpendStoreState,
  PaymentAccount,
  RecurringExpense,
  SavingsGoal,
  ThemeMode,
  Transaction,
  WorthItRating,
} from './types/finance';
import {
  advanceDueDate,
  computeMonthlyAnalytics,
  computeTotalBalances,
  formatINR,
  getAvailableMonths,
  getMonthKey,
} from './utils/financeIntelligence';
import type { ParsedSmsCandidate } from './utils/smsParser';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [store, setStore] = useState<IntentSpendStoreState | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(getMonthKey(new Date()));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [toast, setToast] = useState<{ message: string; undoTx?: Transaction } | null>(null);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  // Hydrate IndexedDB state on mount
  useEffect(() => {
    let active = true;
    loadInitialState().then((initial) => {
      if (active) setStore(initial);
    });
    return () => {
      active = false;
    };
  }, []);

  // Listen to OS theme preference
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const themeMode: ThemeMode = store?.preferences.theme ?? 'system';
  const resolvedTheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [resolvedTheme]);

  const showToast = useCallback((message: string, undoTx?: Transaction) => {
    setToast({ message, undoTx });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const commitStore = useCallback((updater: (prev: IntentSpendStoreState) => IntentSpendStoreState) => {
    setStore((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void writeEntireState(next);
      return next;
    });
  }, []);

  const availableMonths = useMemo(
    () => getAvailableMonths(store?.transactions ?? []),
    [store?.transactions]
  );

  const { totalBalance, accountBalances } = useMemo(
    () => computeTotalBalances(store?.accounts ?? [], store?.transactions ?? []),
    [store?.accounts, store?.transactions]
  );

  const analytics = useMemo(
    () =>
      computeMonthlyAnalytics(
        store?.transactions ?? [],
        store?.categories ?? [],
        store?.accounts ?? [],
        store?.budgets ?? [],
        selectedMonth
      ),
    [store?.transactions, store?.categories, store?.accounts, store?.budgets, selectedMonth]
  );

  const handleCycleTheme = () => {
    const order: ThemeMode[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    commitStore((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, theme: next },
    }));
  };

  const handleSaveTransaction = (
    payload: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string,
    splitWith?: { friendName: string; owedAmount: number }
  ) => {
    const newTxId = existingId ?? makeId('tx');
    const nowIso = new Date().toISOString();

    commitStore((prev) => {
      const nextTxs = existingId
        ? prev.transactions.map((t) => (t.id === existingId ? { ...t, ...payload } : t))
        : [{ ...payload, id: newTxId, createdAt: nowIso }, ...prev.transactions];

      let nextDebts = prev.debts;
      if (splitWith && !existingId) {
        const splitDebt: DebtEntry = {
          id: makeId('debt'),
          direction: 'owed_to_me',
          personName: splitWith.friendName,
          title: `${payload.title} (Split)`,
          totalAmount: splitWith.owedAmount,
          paidAmount: 0,
          status: 'open',
          linkedTransactionId: newTxId,
          notes: `Split from ${formatINR(payload.amount)} bill`,
          createdAt: nowIso,
        };
        nextDebts = [splitDebt, ...prev.debts];
      }

      return { ...prev, transactions: nextTxs, debts: nextDebts };
    });

    setSelectedMonth(getMonthKey(payload.date));
    showToast(
      existingId
        ? 'Transaction updated.'
        : splitWith
          ? `Logged ${formatINR(payload.amount)} & added ${splitWith.friendName} split (${formatINR(splitWith.owedAmount)}).`
          : `Logged ${formatINR(payload.amount)} (${payload.title}).`
    );
  };

  const handleQrPaySubmit = (payload: QrPaySubmission) => {
    const nowIso = new Date().toISOString();
    const newTxId = makeId('tx');

    commitStore((prev) => {
      const tx: Transaction = {
        id: newTxId,
        type: 'expense',
        amount: payload.amount,
        title: payload.pn || payload.pa,
        categoryId: payload.categoryId,
        accountId: payload.accountId,
        date: nowIso,
        intent: payload.intent,
        isPlanned: payload.isPlanned,
        worthIt: 'unset',
        notes: payload.note || `UPI QR to ${payload.pa}`,
        upiVpa: payload.pa,
        createdAt: nowIso,
      };

      let nextDebts = prev.debts;
      if (payload.split) {
        const splitEntry: DebtEntry = {
          id: makeId('debt'),
          direction: 'owed_to_me',
          personName: payload.split.friendName,
          title: `${tx.title} (UPI Split)`,
          totalAmount: payload.split.owedAmount,
          paidAmount: 0,
          status: 'open',
          linkedTransactionId: newTxId,
          notes: `Paid ${formatINR(payload.amount)} via UPI QR`,
          createdAt: nowIso,
        };
        nextDebts = [splitEntry, ...prev.debts];
      }

      return {
        ...prev,
        transactions: [tx, ...prev.transactions],
        debts: nextDebts,
      };
    });

    setSelectedMonth(getMonthKey(nowIso));
    showToast(`Logged ${formatINR(payload.amount)} to ${payload.pn}.`);
  };

  const handleImportSmsCandidates = (candidates: ParsedSmsCandidate[]) => {
    const nowIso = new Date().toISOString();
    commitStore((prev) => {
      const imported: Transaction[] = candidates.map((c) => ({
        id: makeId('tx'),
        type: c.type,
        amount: c.amount,
        title: c.title,
        categoryId: c.categoryId,
        accountId: c.accountId,
        date: c.date,
        intent: c.intent,
        isPlanned: c.isPlanned,
        worthIt: c.type === 'income' ? 'yes' : 'unset',
        notes: 'Imported from Bank/UPI SMS',
        upiVpa: c.upiVpa,
        smsHash: c.smsHash,
        createdAt: nowIso,
      }));
      return { ...prev, transactions: [...imported, ...prev.transactions] };
    });

    if (candidates[0]) {
      setSelectedMonth(getMonthKey(candidates[0].date));
    }
    showToast(`Imported ${candidates.length} SMS transaction${candidates.length > 1 ? 's' : ''}.`);
  };

  const handleDeleteTransaction = (id: string) => {
    const target = store?.transactions.find((t) => t.id === id);
    if (!target) return;
    commitStore((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
    showToast(`Deleted "${target.title}".`, target);
  };

  const handleUndoDelete = (tx: Transaction) => {
    commitStore((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
    }));
    setToast(null);
  };

  const handleUpdateWorthIt = (txId: string, rating: WorthItRating) => {
    commitStore((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId
          ? {
              ...t,
              worthIt: rating,
              intent: rating === 'no' && t.intent === 'optional' ? 'regrettable' : t.intent,
            }
          : t
      ),
    }));
    showToast('Reflection saved.');
  };

  const handlePayRecurring = (rule: RecurringExpense) => {
    const nowIso = new Date().toISOString();
    commitStore((prev) => ({
      ...prev,
      transactions: [
        {
          id: makeId('tx'),
          type: rule.type,
          amount: rule.amount,
          title: rule.title,
          categoryId: rule.categoryId,
          accountId: rule.accountId,
          date: nowIso,
          intent: rule.intent,
          isPlanned: true,
          worthIt: 'yes',
          notes: `Logged from recurring bill (${rule.cadence})`,
          recurringRuleId: rule.id,
          createdAt: nowIso,
        },
        ...prev.transactions,
      ],
      recurring: prev.recurring.map((r) =>
        r.id === rule.id
          ? { ...r, nextDueDate: advanceDueDate(r.nextDueDate, r.cadence) }
          : r
      ),
    }));
    setSelectedMonth(getMonthKey(nowIso));
    showToast(`Logged ${rule.title} (${formatINR(rule.amount)}) and scheduled next due date.`);
  };

  const handleAddDebt = (entry: Omit<DebtEntry, 'id' | 'createdAt' | 'paidAmount' | 'status'>) => {
    const nowIso = new Date().toISOString();
    commitStore((prev) => ({
      ...prev,
      debts: [
        { ...entry, id: makeId('debt'), paidAmount: 0, status: 'open', createdAt: nowIso },
        ...prev.debts,
      ],
    }));
    showToast(`Added ${entry.direction === 'owed_to_me' ? 'split/receivable' : 'upcoming debt'} for ${entry.personName}.`);
  };

  const handleSettleDebt = (debtId: string, payAmount: number, recordAccountId?: string) => {
    const nowIso = new Date().toISOString();
    commitStore((prev) => {
      const target = prev.debts.find((d) => d.id === debtId);
      if (!target) return prev;
      const newPaid = Math.min(target.totalAmount, target.paidAmount + payAmount);
      const isSettled = newPaid >= target.totalAmount;

      let nextTxs = prev.transactions;
      if (recordAccountId && payAmount > 0) {
        const settleTx: Transaction = {
          id: makeId('tx'),
          type: target.direction === 'owed_to_me' ? 'income' : 'expense',
          amount: payAmount,
          title:
            target.direction === 'owed_to_me'
              ? `Split Settlement from ${target.personName}`
              : `Debt Repayment to ${target.personName}`,
          categoryId:
            target.direction === 'owed_to_me'
              ? prev.categories.find((c) => c.id === 'cat-cashback')?.id ??
                prev.categories.find((c) => c.type === 'income')?.id ??
                'cat-salary'
              : prev.categories.find((c) => c.id === 'cat-social')?.id ??
                prev.categories.find((c) => c.type === 'expense')?.id ??
                'cat-utilities',
          accountId: recordAccountId,
          date: nowIso,
          intent: 'planned',
          isPlanned: true,
          worthIt: 'yes',
          notes: target.title,
          createdAt: nowIso,
        };
        nextTxs = [settleTx, ...prev.transactions];
      }

      return {
        ...prev,
        transactions: nextTxs,
        debts: prev.debts.map((d) =>
          d.id === debtId
            ? { ...d, paidAmount: newPaid, status: isSettled ? 'settled' : 'open' }
            : d
        ),
      };
    });
    showToast('Marked settled.');
  };

  const handleDeleteDebt = (id: string) => {
    commitStore((prev) => ({ ...prev, debts: prev.debts.filter((d) => d.id !== id) }));
    showToast('Entry removed.');
  };

  const handleAddGoal = (goal: Omit<SavingsGoal, 'id' | 'createdAt' | 'status'>) => {
    const nowIso = new Date().toISOString();
    commitStore((prev) => ({
      ...prev,
      goals: [
        {
          ...goal,
          id: makeId('goal'),
          status: goal.savedAmount >= goal.targetAmount ? 'completed' : 'active',
          createdAt: nowIso,
        },
        ...prev.goals,
      ],
    }));
    showToast(`Created goal "${goal.title}".`);
  };

  const handleMarkGoalSaved = (goalId: string, amount: number, deductAccountId?: string) => {
    const nowIso = new Date().toISOString();
    commitStore((prev) => {
      const target = prev.goals.find((g) => g.id === goalId);
      if (!target) return prev;
      const nextSaved = target.savedAmount + amount;

      // Adjust openingBalance transfer or record intentional savings transfer note
      let nextAccounts = prev.accounts;
      if (deductAccountId) {
        nextAccounts = prev.accounts.map((a) =>
          a.id === deductAccountId ? { ...a, openingBalance: a.openingBalance - amount } : a
        );
      }

      return {
        ...prev,
        accounts: nextAccounts,
        goals: prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                savedAmount: nextSaved,
                status: nextSaved >= g.targetAmount ? 'completed' : 'active',
              }
            : g
        ),
      };
    });
    showToast(`Marked ${formatINR(amount)} sent & saved.`);
  };

  const handleDeleteGoal = (id: string) => {
    commitStore((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
    showToast('Goal removed.');
  };

  const handleSaveBudget = (rule: Omit<BudgetRule, 'id'>, existingId?: string) => {
    commitStore((prev) => ({
      ...prev,
      budgets: existingId
        ? prev.budgets.map((b) => (b.id === existingId ? { ...b, ...rule } : b))
        : [...prev.budgets, { ...rule, id: makeId('bud') }],
    }));
    showToast('Budget rule saved.');
  };

  const handleDeleteBudget = (id: string) => {
    commitStore((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }));
    showToast('Budget rule removed.');
  };

  const handleSaveRecurring = (item: Omit<RecurringExpense, 'id'>) => {
    commitStore((prev) => ({
      ...prev,
      recurring: [...prev.recurring, { ...item, id: makeId('rec') }],
    }));
    showToast(`Added recurring bill "${item.title}".`);
  };

  const handleToggleRecurring = (id: string) => {
    commitStore((prev) => ({
      ...prev,
      recurring: prev.recurring.map((r) =>
        r.id === id ? { ...r, isActive: !r.isActive } : r
      ),
    }));
  };

  const handleDeleteRecurring = (id: string) => {
    commitStore((prev) => ({
      ...prev,
      recurring: prev.recurring.filter((r) => r.id !== id),
    }));
    showToast('Recurring bill removed.');
  };

  const handleUpdatePreferences = (patch: Partial<AppPreferences>) => {
    commitStore((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
    showToast('Preferences updated.');
  };

  const handleAddAccount = (acc: Omit<PaymentAccount, 'id'>) => {
    commitStore((prev) => ({
      ...prev,
      accounts: [...prev.accounts, { ...acc, id: makeId('acc') }],
    }));
    showToast(`Added account "${acc.name}".`);
  };

  const handleDeleteAccount = (id: string) => {
    commitStore((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
    }));
    showToast('Account removed.');
  };

  const handleAddCategory = (cat: Omit<Category, 'id' | 'isDefault'>) => {
    commitStore((prev) => ({
      ...prev,
      categories: [...prev.categories, { ...cat, id: makeId('cat'), isDefault: false }],
    }));
    showToast(`Added category "${cat.name}".`);
  };

  const handleDeleteCategory = (id: string) => {
    commitStore((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
    }));
    showToast('Category removed.');
  };

  const handleExportBackup = () => {
    if (!store) return;
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intentspend-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded.');
  };

  const handleImportBackup = (rawText: string) => {
    try {
      const validated = validateBackupPayload(rawText);
      setStore(validated);
      void writeEntireState(validated);
      setSelectedMonth(getMonthKey(new Date()));
      showToast(`Restored ${validated.transactions.length} transactions from backup.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to import backup.');
    }
  };

  const handleClearToBlank = async () => {
    const fresh = await resetToEmptyState();
    setStore(fresh);
    setSelectedMonth(getMonthKey(new Date()));
    showToast('Cleared sample data. Ready for your real expenses.');
  };

  const handleRestoreSample = async () => {
    const seeded = await resetToSampleState();
    setStore(seeded);
    setSelectedMonth(getMonthKey(new Date()));
    showToast('Sample INR dataset restored.');
  };

  if (!store) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3 animate-pulse">
          <div className="h-8 w-40 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-48 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <AppShellNavigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedMonth={selectedMonth}
        availableMonths={availableMonths}
        onMonthChange={setSelectedMonth}
        onOpenAdd={() => {
          setEditingTx(null);
          setSheetOpen(true);
        }}
        onOpenQrPay={() => setQrOpen(true)}
        onOpenSmsImport={() => setSmsOpen(true)}
        resolvedTheme={resolvedTheme}
        themeMode={themeMode}
        onCycleTheme={handleCycleTheme}
      />

      <main className="lg:ml-64 pb-24 lg:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              totalBalance={totalBalance}
              accountBalances={accountBalances}
              analytics={analytics}
              transactions={store.transactions}
              categories={store.categories}
              accounts={store.accounts}
              recurring={store.recurring}
              debts={store.debts}
              goals={store.goals}
              isSampleData={store.preferences.isSampleData}
              onNavigate={setActiveTab}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setSheetOpen(true);
              }}
              onOpenAdd={() => {
                setEditingTx(null);
                setSheetOpen(true);
              }}
              onOpenQrPay={() => setQrOpen(true)}
              onOpenSmsImport={() => setSmsOpen(true)}
              onPayRecurring={handlePayRecurring}
            />
          )}

          {activeTab === 'ledger' && (
            <LedgerView
              transactions={store.transactions}
              categories={store.categories}
              accounts={store.accounts}
              selectedMonth={selectedMonth}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setSheetOpen(true);
              }}
              onOpenAdd={() => {
                setEditingTx(null);
                setSheetOpen(true);
              }}
              onNotify={(msg) => showToast(msg)}
            />
          )}

          {activeTab === 'insights' && (
            <IntentLabView
              analytics={analytics}
              transactions={store.transactions}
              categories={store.categories}
              recurring={store.recurring}
              onUpdateWorthIt={handleUpdateWorthIt}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setSheetOpen(true);
              }}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              analytics={analytics}
              budgets={store.budgets}
              categories={store.categories}
              accounts={store.accounts}
              recurring={store.recurring}
              debts={store.debts}
              goals={store.goals}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
              onSaveRecurring={handleSaveRecurring}
              onToggleRecurring={handleToggleRecurring}
              onDeleteRecurring={handleDeleteRecurring}
              onPayRecurring={handlePayRecurring}
              onAddDebt={handleAddDebt}
              onSettleDebt={handleSettleDebt}
              onDeleteDebt={handleDeleteDebt}
              onAddGoal={handleAddGoal}
              onMarkGoalSaved={handleMarkGoalSaved}
              onDeleteGoal={handleDeleteGoal}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              preferences={store.preferences}
              accounts={store.accounts}
              accountBalances={accountBalances}
              categories={store.categories}
              onUpdatePreferences={handleUpdatePreferences}
              onAddAccount={handleAddAccount}
              onDeleteAccount={handleDeleteAccount}
              onAddCategory={handleAddCategory}
              onDeleteCategory={handleDeleteCategory}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onClearToBlank={handleClearToBlank}
              onRestoreSample={handleRestoreSample}
            />
          )}
        </div>
      </main>

      <TransactionSheet
        isOpen={sheetOpen}
        editingTx={editingTx}
        categories={store.categories}
        accounts={store.accounts}
        onClose={() => {
          setSheetOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
      />

      <QrPaySheet
        isOpen={qrOpen}
        categories={store.categories}
        accounts={store.accounts}
        currentAvoidableSpend={analytics.avoidableSpend}
        onClose={() => setQrOpen(false)}
        onLogAndLaunch={handleQrPaySubmit}
      />

      <SmsImportSheet
        isOpen={smsOpen}
        categories={store.categories}
        accounts={store.accounts}
        existingTransactions={store.transactions}
        onClose={() => setSmsOpen(false)}
        onImport={handleImportSmsCandidates}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-xl flex items-center gap-3 max-w-md"
        >
          <span>{toast.message}</span>
          {toast.undoTx && (
            <button
              type="button"
              onClick={() => handleUndoDelete(toast.undoTx!)}
              className="font-bold text-teal-400 dark:text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
