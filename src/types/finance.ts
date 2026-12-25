export type TransactionType = 'expense' | 'income';

export type IntentType =
  | 'necessity'
  | 'planned'
  | 'convenience'
  | 'social'
  | 'optional'
  | 'impulsive'
  | 'regrettable';

export type WorthItRating = 'yes' | 'neutral' | 'no' | 'unset';

export type PaymentKind = 'upi' | 'bank' | 'card' | 'cash';

export type RecurringCadence = 'weekly' | 'monthly' | 'yearly';

export type ThemeMode = 'system' | 'light' | 'dark';

export type AppTab = 'dashboard' | 'ledger' | 'insights' | 'budgets' | 'settings';

export type DebtDirection = 'owed_to_me' | 'i_owe';

export type SavingsGoalKind = 'ipo' | 'purchase' | 'savings';

export interface PaymentAccount {
  id: string;
  name: string;
  kind: PaymentKind;
  openingBalance: number;
  lastFourDigits?: string;
  /**
   * A balance we know for sure at a moment in time: typed by you, or read from a
   * bank SMS ("Avl Bal"). Balance now = this + everything after it.
   */
  balanceAnchor?: { amount: number; at: string; source: 'you' | 'sms' };
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  iconKey: string;
  colorHex: string;
  defaultIntent: IntentType;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  categoryId: string;
  accountId: string;
  date: string; // ISO string
  intent: IntentType;
  /** The user's own words when none of the simple tags fit ("gift for amma") */
  reason?: string;
  isPlanned: boolean;
  worthIt: WorthItRating;
  avoidableAmount?: number;
  notes: string;
  recurringRuleId?: string;
  upiVpa?: string;
  smsHash?: string;
  source?: 'manual' | 'sms' | 'qr' | 'recurring' | 'split';
  status?: 'done' | 'pending_payment';
  merchantKey?: string;
  createdAt: string;
}

export interface BudgetRule {
  id: string;
  categoryId: string; // 'overall' or category id
  monthlyCap: number;
  warningPercent: number;
}

export interface RecurringExpense {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  accountId: string;
  intent: IntentType;
  isPlanned: boolean;
  cadence: RecurringCadence;
  nextDueDate: string; // YYYY-MM-DD
  remindDaysBefore: number;
  /** Day of month the bill belongs to (31 stays month-end even after a short month) */
  dayOfMonth?: number;
  isActive: boolean;
}

export interface DebtEntry {
  id: string;
  direction: DebtDirection;
  personName: string;
  /** 10-digit mobile, when the person was picked from phone contacts */
  phone?: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  dueDate?: string; // YYYY-MM-DD
  status: 'open' | 'settled';
  linkedTransactionId?: string;
  notes: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  goalType: SavingsGoalKind;
  targetAmount: number;
  savedAmount: number;
  destinationLabel: string;
  targetDate?: string; // YYYY-MM-DD
  status: 'active' | 'completed';
  notes: string;
  createdAt: string;
}

export interface AppPreferences {
  theme: ThemeMode;
  monthlySavingsGoal: number;
  githubReleasesUrl: string;
  appVersion: string;
  /** Your name, used on Profile and to spot transfers to yourself in SMS */
  userName?: string;
  /** Ask the phone for SMS access once, on first launch */
  smsPromptedAt?: string;
  /** Phone notifications before a bill is due (default on) */
  billReminders?: boolean;
  lastBackupAt?: string;
}

export interface IntentSpendStoreState {
  transactions: Transaction[];
  accounts: PaymentAccount[];
  categories: Category[];
  budgets: BudgetRule[];
  recurring: RecurringExpense[];
  debts: DebtEntry[];
  goals: SavingsGoal[];
  preferences: AppPreferences;
}
