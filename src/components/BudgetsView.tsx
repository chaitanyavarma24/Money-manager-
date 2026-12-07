import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Check,
  Pause,
  PiggyBank,
  Play,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type {
  BudgetRule,
  Category,
  DebtDirection,
  DebtEntry,
  IntentType,
  PaymentAccount,
  RecurringCadence,
  RecurringExpense,
  SavingsGoal,
  SavingsGoalKind,
} from '../types/finance';
import type { MonthlyAnalytics } from '../utils/financeIntelligence';
import { formatINR } from '../utils/financeIntelligence';
import { CategoryIcon } from './Icons';

type PlansSubTab = 'budgets' | 'goals' | 'splits' | 'recurring';

export function BudgetsView({
  analytics,
  budgets,
  categories,
  accounts,
  recurring,
  debts,
  goals,
  onSaveBudget,
  onDeleteBudget,
  onSaveRecurring,
  onToggleRecurring,
  onDeleteRecurring,
  onPayRecurring,
  onAddDebt,
  onSettleDebt,
  onDeleteDebt,
  onAddGoal,
  onMarkGoalSaved,
  onDeleteGoal,
}: {
  analytics: MonthlyAnalytics;
  budgets: BudgetRule[];
  categories: Category[];
  accounts: PaymentAccount[];
  recurring: RecurringExpense[];
  debts: DebtEntry[];
  goals: SavingsGoal[];
  onSaveBudget: (rule: Omit<BudgetRule, 'id'>, existingId?: string) => void;
  onDeleteBudget: (id: string) => void;
  onSaveRecurring: (item: Omit<RecurringExpense, 'id'>) => void;
  onToggleRecurring: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onPayRecurring: (rule: RecurringExpense) => void;
  onAddDebt: (entry: Omit<DebtEntry, 'id' | 'createdAt' | 'paidAmount' | 'status'>) => void;
  onSettleDebt: (debtId: string, payAmount: number, recordAccountId?: string) => void;
  onDeleteDebt: (id: string) => void;
  onAddGoal: (goal: Omit<SavingsGoal, 'id' | 'createdAt' | 'status'>) => void;
  onMarkGoalSaved: (goalId: string, amount: number, deductAccountId?: string) => void;
  onDeleteGoal: (id: string) => void;
}) {
  const [subTab, setSubTab] = useState<PlansSubTab>('budgets');
  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Budget Form
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [budgetCatId, setBudgetCatId] = useState('overall');
  const [budgetCap, setBudgetCap] = useState('10000');
  const [budgetWarn, setBudgetWarn] = useState('80');

  // Recurring Form
  const [showRecurringForm, setShowRecurringForm] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCatId, setRecCatId] = useState(expenseCategories[0]?.id ?? 'cat-utilities');
  const [recAccId, setRecAccId] = useState(accounts[0]?.id ?? 'acc-hdfc-bank');
  const [recCadence, setRecCadence] = useState<RecurringCadence>('monthly');
  const [recDueDate, setRecDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [recIntent, setRecIntent] = useState<IntentType>('necessity');

  // Debt / Split Form
  const [showDebtForm, setShowDebtForm] = useState(false);
  const [debtDir, setDebtDir] = useState<DebtDirection>('owed_to_me');
  const [debtPerson, setDebtPerson] = useState('');
  const [debtTitle, setDebtTitle] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');
  const [debtNotes, setDebtNotes] = useState('');
  const [settleAccountId, setSettleAccountId] = useState(accounts.find((a) => a.kind === 'upi')?.id ?? accounts[0]?.id ?? '');

  // Savings / IPO Goal Form
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalType, setGoalType] = useState<SavingsGoalKind>('ipo');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalInitial, setGoalInitial] = useState('0');
  const [goalDest, setGoalDest] = useState('');
  const [goalDate, setGoalDate] = useState('');
  const [depositDrafts, setDepositDrafts] = useState<Record<string, string>>({});
  const [goalAccountId, setGoalAccountId] = useState(accounts[0]?.id ?? '');

  const openOwedToMe = debts
    .filter((d) => d.status === 'open' && d.direction === 'owed_to_me')
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const openIOwe = debts
    .filter((d) => d.status === 'open' && d.direction === 'i_owe')
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const totalVaultSaved = goals.reduce((sum, g) => sum + g.savedAmount, 0);

  const handleAddBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Number(budgetCap);
    const warn = Number(budgetWarn);
    if (!Number.isFinite(cap) || cap <= 0) return;

    const existing = budgets.find((b) => b.categoryId === budgetCatId);
    onSaveBudget(
      {
        categoryId: budgetCatId,
        monthlyCap: Math.round(cap),
        warningPercent: Math.min(99, Math.max(50, Math.round(warn) || 80)),
      },
      existing?.id
    );
    setShowBudgetForm(false);
  };

  const handleAddRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(recAmount);
    if (!recTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    onSaveRecurring({
      title: recTitle.trim(),
      amount: Math.round(amt),
      type: 'expense',
      categoryId: recCatId,
      accountId: recAccId,
      intent: recIntent,
      isPlanned: true,
      cadence: recCadence,
      nextDueDate: recDueDate,
      remindDaysBefore: 3,
      isActive: true,
    });
    setRecTitle('');
    setRecAmount('');
    setShowRecurringForm(false);
  };

  const handleAddDebtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(debtAmount);
    if (!debtPerson.trim() || !debtTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    onAddDebt({
      direction: debtDir,
      personName: debtPerson.trim(),
      title: debtTitle.trim(),
      totalAmount: Math.round(amt),
      dueDate: debtDueDate || undefined,
      notes: debtNotes.trim(),
    });
    setDebtPerson('');
    setDebtTitle('');
    setDebtAmount('');
    setDebtDueDate('');
    setDebtNotes('');
    setShowDebtForm(false);
  };

  const handleAddGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(goalTarget);
    const initial = Math.max(0, Number(goalInitial) || 0);
    if (!goalTitle.trim() || !Number.isFinite(target) || target <= 0) return;
    onAddGoal({
      title: goalTitle.trim(),
      goalType,
      targetAmount: Math.round(target),
      savedAmount: Math.round(initial),
      destinationLabel: goalDest.trim() || 'Dedicated Savings Account',
      targetDate: goalDate || undefined,
      notes: '',
    });
    setGoalTitle('');
    setGoalTarget('');
    setGoalInitial('0');
    setGoalDest('');
    setGoalDate('');
    setShowGoalForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Segmented Planner Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {(
          [
            { id: 'budgets', label: 'Budgets' },
            { id: 'goals', label: 'Savings & IPO' },
            { id: 'splits', label: 'Splits & Debts' },
            { id: 'recurring', label: 'Recurring Bills' },
          ] as Array<{ id: PlansSubTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`flex-1 min-w-[110px] min-h-[42px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === tab.id
                ? 'bg-teal-600 dark:bg-teal-500 text-white dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. BUDGETS */}
      {subTab === 'budgets' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Monthly Spending Caps
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track category limits and daily safe-spend headroom
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowBudgetForm((v) => !v)}
              className="h-10 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showBudgetForm ? 'Close' : 'Set Budget'}</span>
            </button>
          </div>

          {showBudgetForm && (
            <form
              onSubmit={handleAddBudget}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Scope / Category
                </span>
                <select
                  value={budgetCatId}
                  onChange={(e) => setBudgetCatId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="overall">Overall Monthly Budget</option>
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Monthly Limit (₹)
                </span>
                <input
                  type="number"
                  min="100"
                  value={budgetCap}
                  onChange={(e) => setBudgetCap(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Alert At (%)
                </span>
                <input
                  type="number"
                  min="50"
                  max="99"
                  value={budgetWarn}
                  onChange={(e) => setBudgetWarn(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                />
              </label>

              <button
                type="submit"
                className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                Save Cap
              </button>
            </form>
          )}

          {analytics.budgetProgress.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No budget rules configured yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analytics.budgetProgress.map((item) => (
                <div
                  key={item.rule.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.label}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.status === 'exceeded'
                          ? `Exceeded by ${formatINR(Math.abs(item.remaining))}`
                          : `${formatINR(item.remaining)} remaining · ${formatINR(item.dailySafeAllowance)}/day safe`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteBudget(item.rule.id)}
                      aria-label={`Delete ${item.label} budget`}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.status === 'exceeded'
                          ? 'bg-rose-600'
                          : item.status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-teal-600 dark:bg-teal-500'
                      }`}
                      style={{ width: `${Math.min(100, item.percentUsed)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-700 dark:text-slate-300">
                      {formatINR(item.spent)} / {formatINR(item.rule.monthlyCap)}
                    </span>
                    <span
                      className={`font-semibold ${
                        item.status === 'exceeded'
                          ? 'text-rose-600 dark:text-rose-400'
                          : item.status === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      {item.percentUsed}% ·{' '}
                      {item.status === 'exceeded'
                        ? 'Over Cap'
                        : item.status === 'warning'
                          ? 'Warning'
                          : 'On Track'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. SAVINGS, IPO & PLANNED BUY VAULTS */}
      {subTab === 'goals' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <PiggyBank className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Savings, IPO Reserves & Planned Buys</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Total earmarked across vaults:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatINR(totalVaultSaved)}
                </strong>{' '}
                · Track funds sent to ASBA, RD, Mutual Funds, or dedicated reserves
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGoalForm((v) => !v)}
              className="h-10 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showGoalForm ? 'Close' : 'New Goal / IPO'}</span>
            </button>
          </div>

          {showGoalForm && (
            <form
              onSubmit={handleAddGoalSubmit}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Plan / Goal Name
                </span>
                <input
                  type="text"
                  placeholder="e.g. Swiggy IPO Lot, New Phone, Reserve"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Goal Type
                </span>
                <select
                  value={goalType}
                  onChange={(e) => setGoalType(e.target.value as SavingsGoalKind)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="ipo">IPO Reserve</option>
                  <option value="purchase">Planned Purchase</option>
                  <option value="savings">Savings Fund</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Target Amount (₹)
                </span>
                <input
                  type="number"
                  min="1"
                  placeholder="15000"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Where You Send / Park It
                </span>
                <input
                  type="text"
                  placeholder="e.g. Zerodha ASBA, HDFC RD, Liquid Fund"
                  value={goalDest}
                  onChange={(e) => setGoalDest(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Already Saved (₹)
                </span>
                <input
                  type="number"
                  min="0"
                  value={goalInitial}
                  onChange={(e) => setGoalInitial(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                />
              </label>

              <div className="flex gap-2 items-end">
                <label className="flex-1 block">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Target Date
                  </span>
                  <input
                    type="date"
                    value={goalDate}
                    onChange={(e) => setGoalDate(e.target.value)}
                    className="w-full h-10 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </label>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>Account used when marking money sent/saved:</span>
            <select
              value={goalAccountId}
              onChange={(e) => setGoalAccountId(e.target.value)}
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="">Track vault balance only (no cash debit)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  Transfer from {a.name}
                </option>
              ))}
            </select>
          </div>

          {goals.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No IPO reserves, savings funds, or planned purchases yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0
                    ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
                    : 0;
                const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
                const draftVal = depositDrafts[goal.id] ?? '2000';
                const kindLabel =
                  goal.goalType === 'ipo'
                    ? 'IPO Reserve'
                    : goal.goalType === 'purchase'
                      ? 'Planned Buy'
                      : 'Savings Vault';

                return (
                  <div
                    key={goal.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {goal.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {kindLabel} · Sent to {goal.destinationLabel}
                          {goal.targetDate ? ` · By ${goal.targetDate}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        aria-label={`Delete ${goal.title}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-teal-600 dark:bg-teal-500 transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(goal.savedAmount)} / {formatINR(goal.targetAmount)}
                      </span>
                      <span className="text-teal-700 dark:text-teal-300 font-semibold">
                        {pct}% {remaining === 0 ? '· Funded' : `· ${formatINR(remaining)} left`}
                      </span>
                    </div>

                    {remaining > 0 && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="number"
                          min="1"
                          value={draftVal}
                          onChange={(e) =>
                            setDepositDrafts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                          }
                          className="w-28 h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const amt = Number(draftVal);
                            if (amt > 0) {
                              onMarkGoalSaved(goal.id, amt, goalAccountId || undefined);
                            }
                          }}
                          className="flex-1 h-9 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Mark Sent & Saved</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. SPLITS, IOUs & UPCOMING DEBTS */}
      {subTab === 'splits' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ArrowDownLeft className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Owed to Me (Splits & Lent)</span>
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-teal-700 dark:text-teal-300 mt-1">
                {formatINR(openOwedToMe)}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>Upcoming Debt I Owe</span>
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {formatINR(openIOwe)}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>Net Receivable Position</span>
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {formatINR(openOwedToMe - openIOwe, { signed: true })}
              </div>
            </div>
          </div>

          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Friend Bill Splits & Debt Ledger
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Track group bills you paid and upcoming repayments
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDebtForm((v) => !v)}
                className="h-10 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{showDebtForm ? 'Close' : 'Add Split / Debt'}</span>
              </button>
            </div>

            {showDebtForm && (
              <form
                onSubmit={handleAddDebtSubmit}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Direction
                  </span>
                  <select
                    value={debtDir}
                    onChange={(e) => setDebtDir(e.target.value as DebtDirection)}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="owed_to_me">They Owe Me (Bill Split / Lent)</option>
                    <option value="i_owe">I Owe (Upcoming Debt)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Friend / Lender Name
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. Rahul, Priya"
                    value={debtPerson}
                    onChange={(e) => setDebtPerson(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Amount (₹)
                  </span>
                  <input
                    type="number"
                    min="1"
                    placeholder="650"
                    value={debtAmount}
                    onChange={(e) => setDebtAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Reason / Bill Description
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. Dinner bill 50% split"
                    value={debtTitle}
                    onChange={(e) => setDebtTitle(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Expected Due Date
                  </span>
                  <input
                    type="date"
                    value={debtDueDate}
                    onChange={(e) => setDebtDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </label>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Notes (optional)"
                    value={debtNotes}
                    onChange={(e) => setDebtNotes(e.target.value)}
                    className="flex-1 h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Account when settling:</span>
              <select
                value={settleAccountId}
                onChange={(e) => setSettleAccountId(e.target.value)}
                className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value="">Mark settled without changing ledger</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    Record settlement in {a.name}
                  </option>
                ))}
              </select>
            </div>

            {debts.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No friend splits or upcoming debts recorded.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {debts.map((debt) => {
                  const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
                  return (
                    <div
                      key={debt.id}
                      className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        debt.status === 'settled' ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {debt.personName} · {debt.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {debt.direction === 'owed_to_me' ? 'Owes you' : 'You owe'}
                          {debt.dueDate ? ` · Due ${debt.dueDate}` : ''}
                          {debt.status === 'settled' ? ' · Settled' : ''}
                          {debt.notes ? ` · ${debt.notes}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`font-mono tabular-nums text-sm font-bold ${
                            debt.direction === 'owed_to_me'
                              ? 'text-teal-700 dark:text-teal-300'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatINR(remaining > 0 ? remaining : debt.totalAmount)}
                        </span>
                        {debt.status === 'open' && (
                          <button
                            type="button"
                            onClick={() =>
                              onSettleDebt(debt.id, remaining, settleAccountId || undefined)
                            }
                            className="h-9 px-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Mark Settled</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteDebt(debt.id)}
                          aria-label="Delete debt entry"
                          className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-rose-600 dark:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 4. RECURRING BILLS */}
      {subTab === 'recurring' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Recurring Bills & Subscriptions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track fixed commitments and log due payments in one tap
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowRecurringForm((v) => !v)}
              className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarClock className="w-4 h-4" />
              <span>{showRecurringForm ? 'Close' : 'Add Recurring'}</span>
            </button>
          </div>

          {showRecurringForm && (
            <form
              onSubmit={handleAddRecurring}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Bill / Subscription Name
                </span>
                <input
                  type="text"
                  placeholder="e.g. Jio Fiber, SIP, Gym"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Amount (₹)
                </span>
                <input
                  type="number"
                  min="1"
                  placeholder="999"
                  value={recAmount}
                  onChange={(e) => setRecAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Next Due Date
                </span>
                <input
                  type="date"
                  value={recDueDate}
                  onChange={(e) => setRecDueDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Category
                </span>
                <select
                  value={recCatId}
                  onChange={(e) => setRecCatId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Cadence & Intent
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={recCadence}
                    onChange={(e) => setRecCadence(e.target.value as RecurringCadence)}
                    className="h-10 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                  <select
                    value={recIntent}
                    onChange={(e) => setRecIntent(e.target.value as IntentType)}
                    className="h-10 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="necessity">Necessity</option>
                    <option value="planned">Planned</option>
                    <option value="optional">Optional</option>
                  </select>
                </div>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Payment Account
                </span>
                <div className="flex gap-2">
                  <select
                    value={recAccId}
                    onChange={(e) => setRecAccId(e.target.value)}
                    className="flex-1 h-10 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </label>
            </form>
          )}

          {recurring.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No recurring expenses added yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recurring.map((rule) => {
                const cat = categoryMap.get(rule.categoryId);
                return (
                  <div
                    key={rule.id}
                    className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      rule.isActive ? '' : 'opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: cat?.colorHex ?? '#0D9488' }}
                      >
                        <CategoryIcon iconKey={cat?.iconKey ?? 'repeat'} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {rule.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Due {rule.nextDueDate} · {rule.cadence} · {rule.isActive ? 'Active' : 'Paused'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 mr-1">
                        {formatINR(rule.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onPayRecurring(rule)}
                        className="h-9 px-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Log Paid</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleRecurring(rule.id)}
                        aria-label={rule.isActive ? 'Pause recurring bill' : 'Resume recurring bill'}
                        className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        {rule.isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecurring(rule.id)}
                        aria-label="Delete recurring bill"
                        className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-rose-600 dark:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
