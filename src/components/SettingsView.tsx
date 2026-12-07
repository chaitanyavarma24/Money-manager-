import {
  Download,
  ExternalLink,
  Plus,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { INTENT_META, PAYMENT_KIND_LABELS } from '../data/defaults';
import type {
  AppPreferences,
  Category,
  IntentType,
  PaymentAccount,
  PaymentKind,
  ThemeMode,
  TransactionType,
} from '../types/finance';
import { formatINR } from '../utils/financeIntelligence';
import { CategoryIcon, PaymentKindIcon } from './Icons';

export function SettingsView({
  preferences,
  accounts,
  accountBalances,
  categories,
  onUpdatePreferences,
  onAddAccount,
  onDeleteAccount,
  onAddCategory,
  onDeleteCategory,
  onExportBackup,
  onImportBackup,
  onClearToBlank,
  onRestoreSample,
}: {
  preferences: AppPreferences;
  accounts: PaymentAccount[];
  accountBalances: Array<PaymentAccount & { currentBalance: number }>;
  categories: Category[];
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onAddAccount: (acc: Omit<PaymentAccount, 'id'>) => void;
  onDeleteAccount: (id: string) => void;
  onAddCategory: (cat: Omit<Category, 'id' | 'isDefault'>) => void;
  onDeleteCategory: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (fileText: string) => void;
  onClearToBlank: () => void;
  onRestoreSample: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [accName, setAccName] = useState('');
  const [accKind, setAccKind] = useState<PaymentKind>('upi');
  const [accBalance, setAccBalance] = useState('0');

  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<TransactionType>('expense');
  const [catIntent, setCatIntent] = useState<IntentType>('optional');

  const [goalInput, setGoalInput] = useState(String(preferences.monthlySavingsGoal));
  const [releasesUrlInput, setReleasesUrlInput] = useState(preferences.githubReleasesUrl);

  const handleAddAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    onAddAccount({
      name: accName.trim(),
      kind: accKind,
      openingBalance: Number(accBalance) || 0,
    });
    setAccName('');
    setAccBalance('0');
  };

  const handleAddCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    onAddCategory({
      name: catName.trim(),
      type: catType,
      iconKey: catType === 'income' ? 'wallet' : 'tag',
      colorHex: catType === 'income' ? '#0D9488' : '#4F46E5',
      defaultIntent: catType === 'income' ? 'planned' : catIntent,
    });
    setCatName('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Appearance & Savings Target */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Preferences & Theme
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Theme Mode
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(['system', 'light', 'dark'] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdatePreferences({ theme: mode })}
                  className={`h-10 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    preferences.theme === mode
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end gap-2">
            <label className="flex-1 block">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                Monthly Savings Goal (INR)
              </span>
              <input
                type="number"
                min="0"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({ monthlySavingsGoal: Math.max(0, Number(goalInput) || 0) })
              }
              className="h-11 px-4 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
            >
              Save Goal
            </button>
          </div>
        </div>
      </section>

      {/* Payment Accounts (UPI / Bank / Card / Cash) */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Payment Accounts & UPI Instruments
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage bank accounts, UPI apps, cards, and cash wallets
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {accountBalances.map((acc) => (
            <div
              key={acc.id}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <PaymentKindIcon kind={acc.kind} className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {acc.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {PAYMENT_KIND_LABELS[acc.kind]} ·{' '}
                    <span className="font-mono tabular-nums">{formatINR(acc.currentBalance)}</span>
                  </div>
                </div>
              </div>
              {accounts.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteAccount(acc.id)}
                  aria-label={`Remove ${acc.name}`}
                  className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddAccountSubmit}
          className="pt-2 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <label className="block">
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Account Name
            </span>
            <input
              type="text"
              placeholder="e.g. SBI UPI, Kotak"
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Type</span>
            <select
              value={accKind}
              onChange={(e) => setAccKind(e.target.value as PaymentKind)}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="upi">UPI</option>
              <option value="bank">Bank Account</option>
              <option value="card">Credit / Debit Card</option>
              <option value="cash">Cash</option>
            </select>
          </label>
          <label className="block">
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Opening Balance (₹)
            </span>
            <input
              type="number"
              value={accBalance}
              onChange={(e) => setAccBalance(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs"
            />
          </label>
          <button
            type="submit"
            className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Account</span>
          </button>
        </form>
      </section>

      {/* Custom Categories */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Categories & Default Intent
        </h2>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-xs"
            >
              <span
                className="w-5 h-5 rounded-md flex items-center justify-center text-white"
                style={{ backgroundColor: cat.colorHex }}
              >
                <CategoryIcon iconKey={cat.iconKey} className="w-3 h-3" />
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200">{cat.name}</span>
              <span className="text-slate-400">· {INTENT_META[cat.defaultIntent].shortLabel}</span>
              {!cat.isDefault && (
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat.id)}
                  aria-label={`Delete ${cat.name}`}
                  className="text-slate-400 hover:text-rose-600 ml-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddCategorySubmit}
          className="pt-2 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <label className="block">
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Category Name
            </span>
            <input
              type="text"
              placeholder="e.g. Pets, Education"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Type</span>
            <select
              value={catType}
              onChange={(e) => setCatType(e.target.value as TransactionType)}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          <label className="block">
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Default Intent
            </span>
            <select
              value={catIntent}
              onChange={(e) => setCatIntent(e.target.value as IntentType)}
              disabled={catType === 'income'}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs disabled:opacity-50"
            >
              <option value="necessity">Necessity</option>
              <option value="planned">Planned</option>
              <option value="convenience">Convenience</option>
              <option value="social">Social Influence</option>
              <option value="optional">Optional</option>
            </select>
          </label>
          <button
            type="submit"
            className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Category</span>
          </button>
        </form>
      </section>

      {/* Local Data Backup & Reset */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            On-Device Data & Backups
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All transactions stay locally on your phone (IndexedDB). Export JSON backups before switching devices.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Restore Backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={onClearToBlank}
            className="h-10 px-4 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Start Fresh (Blank Ledger)</span>
          </button>

          <button
            type="button"
            onClick={onRestoreSample}
            className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Load Sample INR Data</span>
          </button>
        </div>
      </section>

      {/* Android App & GitHub Releases Update Center */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/intentspend_app_icon_1796667337330.jpg"
              alt="IntentSpend Android icon"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover shrink-0"
            />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Android APK & Updates
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Current version {preferences.appVersion} · Built with Capacitor Android
              </p>
            </div>
          </div>
          <Smartphone className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <label className="flex-1 block">
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              GitHub Releases URL (for APK updates on your phone)
            </span>
            <input
              type="url"
              value={releasesUrlInput}
              onChange={(e) => setReleasesUrlInput(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </label>
          <button
            type="button"
            onClick={() => onUpdatePreferences({ githubReleasesUrl: releasesUrlInput.trim() })}
            className="h-10 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            Save URL
          </button>
          <a
            href={preferences.githubReleasesUrl || 'https://github.com'}
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <span>Check Latest APK</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>
    </div>
  );
}
