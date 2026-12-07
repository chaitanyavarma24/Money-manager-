import { useEffect, useState } from 'react';
import { Trash2, Users, X } from 'lucide-react';
import { INTENT_META, INTENT_ORDER } from '../data/defaults';
import type {
  Category,
  IntentType,
  PaymentAccount,
  Transaction,
  TransactionType,
  WorthItRating,
} from '../types/finance';
import { CategoryIcon, PaymentKindIcon } from './Icons';

interface TransactionSheetProps {
  isOpen: boolean;
  editingTx: Transaction | null;
  categories: Category[];
  accounts: PaymentAccount[];
  onClose: () => void;
  onSave: (
    tx: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string,
    splitWith?: { friendName: string; owedAmount: number }
  ) => void;
  onDelete?: (id: string) => void;
}

export function TransactionSheet({
  isOpen,
  editingTx,
  categories,
  accounts,
  onClose,
  onSave,
  onDelete,
}: TransactionSheetProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [intent, setIntent] = useState<IntentType>('necessity');
  const [isPlanned, setIsPlanned] = useState(true);
  const [worthIt, setWorthIt] = useState<WorthItRating>('unset');
  const [notes, setNotes] = useState('');
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [splitAmountStr, setSplitAmountStr] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSplitEnabled(false);
    setFriendName('');
    setSplitAmountStr('');

    if (editingTx) {
      setType(editingTx.type);
      setAmountStr(String(editingTx.amount));
      setTitle(editingTx.title);
      setCategoryId(editingTx.categoryId);
      setAccountId(editingTx.accountId);
      setDateStr(editingTx.date.slice(0, 16));
      setIntent(editingTx.intent);
      setIsPlanned(editingTx.isPlanned);
      setWorthIt(editingTx.worthIt);
      setNotes(editingTx.notes);
    } else {
      const expenseCats = categories.filter((c) => c.type === 'expense');
      const firstCat = expenseCats[0] ?? categories[0];
      const defaultAcc = accounts.find((a) => a.kind === 'upi') ?? accounts[0];
      const nowLocal = new Date();
      const tzOffset = nowLocal.getTimezoneOffset() * 60000;
      const localIso = new Date(nowLocal.getTime() - tzOffset).toISOString().slice(0, 16);

      setType('expense');
      setAmountStr('');
      setTitle('');
      setCategoryId(firstCat?.id ?? '');
      setAccountId(defaultAcc?.id ?? '');
      setDateStr(localIso);
      setIntent(firstCat?.defaultIntent ?? 'necessity');
      setIsPlanned(true);
      setWorthIt('unset');
      setNotes('');
    }
  }, [isOpen, editingTx, categories, accounts]);

  if (!isOpen) return null;

  const filteredCategories = categories.filter((c) => c.type === type);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (matching.length > 0) {
      setCategoryId(matching[0].id);
      setIntent(matching[0].defaultIntent);
    }
    if (nextType === 'income') {
      setIsPlanned(true);
      setIntent('planned');
      setWorthIt('yes');
    }
  };

  const handleCategoryPick = (cat: Category) => {
    setCategoryId(cat.id);
    if (!editingTx) {
      setIntent(cat.defaultIntent);
      setIsPlanned(cat.defaultIntent === 'necessity' || cat.defaultIntent === 'planned');
    }
  };

  const handleQuickChip = (delta: number) => {
    const current = Number(amountStr) || 0;
    setAmountStr(String(current + delta));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountStr);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorMsg('Enter a valid amount greater than ₹0.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Enter a merchant name or short description.');
      return;
    }
    if (!categoryId || !accountId) {
      setErrorMsg('Choose both a category and payment mode.');
      return;
    }

    const isoDate = dateStr ? new Date(dateStr).toISOString() : new Date().toISOString();
    const splitAmt = Number(splitAmountStr);
    const splitPayload =
      type === 'expense' &&
      !editingTx &&
      splitEnabled &&
      friendName.trim() &&
      Number.isFinite(splitAmt) &&
      splitAmt > 0
        ? { friendName: friendName.trim(), owedAmount: Math.round(splitAmt * 100) / 100 }
        : undefined;

    onSave(
      {
        type,
        amount: Math.round(numericAmount * 100) / 100,
        title: title.trim(),
        categoryId,
        accountId,
        date: isoDate,
        intent: type === 'income' ? 'planned' : intent,
        isPlanned: type === 'income' ? true : isPlanned,
        worthIt: type === 'income' ? 'yes' : worthIt,
        notes: notes.trim(),
        recurringRuleId: editingTx?.recurringRuleId,
      },
      editingTx?.id,
      splitPayload
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={editingTx ? 'Edit transaction' : 'Log transaction'}
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            {editingTx ? 'Edit Transaction' : 'Log Transaction'}
          </h2>
          <div className="flex items-center gap-2">
            {editingTx && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingTx.id);
                  onClose();
                }}
                aria-label="Delete transaction"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sheet"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Expense vs Income Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                type === 'expense'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                type === 'income'
                  ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Income
            </button>
          </div>

          {/* Amount Input + Quick Chips */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Amount (INR)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 font-mono text-2xl font-bold text-slate-400 dark:text-slate-500">
                ₹
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="0"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full h-14 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div className="flex flex-wrap gap-2 mt-2.5">
              {[100, 250, 500, 1000, 2500].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleQuickChip(chip)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-mono font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  +₹{chip}
                </button>
              ))}
            </div>
          </div>

          {/* Title & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                {type === 'expense' ? 'Merchant or Description' : 'Income Source'}
              </span>
              <input
                type="text"
                placeholder={type === 'expense' ? 'e.g. Swiggy, Metro, DMart' : 'e.g. Salary, Freelance'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Date & Time
              </span>
              <input
                type="datetime-local"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </label>
          </div>

          {/* Payment Instrument */}
          <div>
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Payment Mode (UPI / Bank / Card / Cash)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {accounts.map((acc) => {
                const selected = accountId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setAccountId(acc.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'border-teal-600 dark:border-teal-400 bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <PaymentKindIcon kind={acc.kind} className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-medium truncate">{acc.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category */}
          <div>
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Category
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredCategories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryPick(cat)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'border-teal-600 dark:border-teal-400 bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: cat.colorHex }}
                    >
                      <CategoryIcon iconKey={cat.iconKey} className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-medium truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Behavioral Spending Intent Intelligence (Expense only) */}
          {type === 'expense' && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Why did you spend this?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tagging intent reveals avoidable leaks and helps build discipline.
                </p>
              </div>

              {/* Planned vs Unplanned */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlanned(true)}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    isPlanned
                      ? 'border-teal-600 dark:border-teal-400 bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Planned Purchase
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlanned(false)}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    !isPlanned
                      ? 'border-amber-600 dark:border-amber-400 bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Unplanned Purchase
                </button>
              </div>

              {/* Primary Behavioral Intent */}
              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Primary Spending Driver
                </span>
                <div className="flex flex-wrap gap-2">
                  {INTENT_ORDER.map((intentKey) => {
                    const meta = INTENT_META[intentKey];
                    const selected = intent === intentKey;
                    return (
                      <button
                        key={intentKey}
                        type="button"
                        onClick={() => {
                          setIntent(intentKey);
                          if (intentKey === 'impulsive' || intentKey === 'regrettable') {
                            setIsPlanned(false);
                          }
                          if (intentKey === 'regrettable') {
                            setWorthIt('no');
                          }
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                            : 'bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  {INTENT_META[intent].description}
                </p>
              </div>

              {/* Worth It Reflection */}
              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Was it worth the money spent?
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'yes', label: 'Yes' },
                      { id: 'neutral', label: 'Neutral' },
                      { id: 'no', label: 'No' },
                      { id: 'unset', label: 'Later' },
                    ] as Array<{ id: WorthItRating; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setWorthIt(opt.id)}
                      className={`min-h-[40px] rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        worthIt === opt.id
                          ? opt.id === 'no'
                            ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                            : opt.id === 'yes'
                              ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300'
                              : 'border-slate-900 dark:border-slate-200 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Optional Friend Bill Split (new expenses) */}
          {type === 'expense' && !editingTx && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Split bill with a friend (they owe me)</span>
                </span>
                <input
                  type="checkbox"
                  checked={splitEnabled}
                  onChange={(e) => {
                    setSplitEnabled(e.target.checked);
                    const total = Number(amountStr) || 0;
                    if (e.target.checked && total > 0 && !splitAmountStr) {
                      setSplitAmountStr(String(Math.round(total / 2)));
                    }
                  }}
                  className="w-4 h-4 accent-teal-600"
                />
              </label>

              {splitEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Friend's name (e.g. Rahul)"
                    value={friendName}
                    onChange={(e) => setFriendName(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min="1"
                      placeholder="Friend owes (₹)"
                      value={splitAmountStr}
                      onChange={(e) => setSplitAmountStr(e.target.value)}
                      className="flex-1 h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const total = Number(amountStr) || 0;
                        if (total > 0) setSplitAmountStr(String(Math.round(total / 2)));
                      }}
                      className="px-2.5 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      50%
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Notes */}
          <label className="block">
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Personal Reflection / Note (optional)
            </span>
            <input
              type="text"
              placeholder="e.g. Could have cooked at home instead"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </label>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
          )}

          <div className="pt-1 pb-safe">
            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              {editingTx ? 'Save Changes' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
