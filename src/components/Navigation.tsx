import {
  Compass,
  LayoutDashboard,
  ListOrdered,
  MessageSquareText,
  Moon,
  PiggyBank,
  Plus,
  QrCode,
  Settings,
  Sun,
} from 'lucide-react';
import type { AppTab, ThemeMode } from '../types/finance';
import { formatMonthLabel } from '../utils/financeIntelligence';

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'ledger', label: 'Ledger', icon: ListOrdered },
  { id: 'insights', label: 'Intent Lab', icon: Compass },
  { id: 'budgets', label: 'Plans', icon: PiggyBank },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShellNavigation({
  activeTab,
  onTabChange,
  selectedMonth,
  availableMonths,
  onMonthChange,
  onOpenAdd,
  onOpenQrPay,
  onOpenSmsImport,
  resolvedTheme,
  onCycleTheme,
  themeMode,
}: {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  selectedMonth: string;
  availableMonths: string[];
  onMonthChange: (month: string) => void;
  onOpenAdd: () => void;
  onOpenQrPay: () => void;
  onOpenSmsImport: () => void;
  resolvedTheme: 'light' | 'dark';
  themeMode: ThemeMode;
  onCycleTheme: () => void;
}) {
  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <>
      {/* Desktop Left Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-200 dark:border-slate-800">
          <img
            src="/src/assets/images/intentspend_app_icon_1796667337330.jpg"
            alt="IntentSpend icon"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover shrink-0"
          />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            IntentSpend
          </span>
        </div>

        <div className="px-4 pt-5 pb-3 space-y-2">
          <button
            type="button"
            onClick={onOpenAdd}
            className="w-full h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log Transaction</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenQrPay}
              className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>QR Pay</span>
            </button>
            <button
              type="button"
              onClick={onOpenSmsImport}
              className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Parse SMS</span>
            </button>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 h-11 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <label className="block">
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Active Month
            </span>
            <select
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (52px height) */}
      <header className="lg:hidden sticky top-0 z-30 h-13 pt-safe bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/src/assets/images/intentspend_app_icon_1796667337330.jpg"
            alt="IntentSpend icon"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-lg object-cover shrink-0"
          />
          <span className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
            {activeNav.label === 'Overview' ? 'IntentSpend' : activeNav.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenQrPay}
            aria-label="Scan and pay UPI QR"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-teal-600 dark:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <QrCode className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSmsImport}
            aria-label="Parse bank SMS"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <MessageSquareText className="w-4 h-4" />
          </button>

          <select
            aria-label="Select month"
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            className="h-9 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m, true)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onCycleTheme}
            aria-label={`Theme: ${themeMode}`}
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Desktop Top Header */}
      <header className="hidden lg:flex items-center justify-between gap-8 h-16 px-8 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20 lg:ml-64">
        <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          {activeNav.label}
        </h1>

        <div className="flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
          <span className="whitespace-nowrap shrink-0">
            Period: <strong className="text-slate-900 dark:text-slate-100">{formatMonthLabel(selectedMonth)}</strong>
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onCycleTheme}
            className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{themeMode === 'system' ? 'Auto' : themeMode === 'dark' ? 'Dark' : 'Light'}</span>
          </button>
        </div>
      </header>

      {/* Mobile Floating Quick-Add Action in Thumb Zone */}
      <button
        type="button"
        onClick={onOpenAdd}
        aria-label="Log transaction"
        className="lg:hidden fixed right-4 bottom-20 z-40 h-12 px-4 rounded-2xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950 font-semibold text-sm flex items-center gap-2 shadow-lg shadow-teal-900/20 active:scale-[0.97] transition-transform"
      >
        <Plus className="w-5 h-5" />
        <span>Log</span>
      </button>

      {/* Mobile Fixed Bottom Navigation Bar (64px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
                <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
