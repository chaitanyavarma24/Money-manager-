import type {
  AppPreferences,
  BudgetRule,
  Category,
  IntentType,
  PaymentAccount,
  PaymentKind,
} from '../types/finance';

export interface IntentMetadata {
  id: IntentType;
  label: string;
  shortLabel: string;
  description: string;
  avoidableRatio: number; // default avoidable multiplier 0..1
  tone: 'positive' | 'neutral' | 'caution' | 'danger';
  badgeColor: string;
}

export const INTENT_META: Record<IntentType, IntentMetadata> = {
  necessity: {
    id: 'necessity',
    label: 'Necessity',
    shortLabel: 'Need',
    description: 'Essential living cost (rent, groceries, bills, medicine)',
    avoidableRatio: 0,
    tone: 'positive',
    badgeColor: '#0D9488',
  },
  planned: {
    id: 'planned',
    label: 'Planned',
    shortLabel: 'Planned',
    description: 'Intentional purchase budgeted ahead of time',
    avoidableRatio: 0,
    tone: 'positive',
    badgeColor: '#0284C7',
  },
  convenience: {
    id: 'convenience',
    label: 'Convenience',
    shortLabel: 'Convenience',
    description: 'Paid extra for speed, delivery, or saving effort',
    avoidableRatio: 0.55,
    tone: 'caution',
    badgeColor: '#D97706',
  },
  social: {
    id: 'social',
    label: 'Social Influence',
    shortLabel: 'Social',
    description: 'Group outings, peer pressure, gifting, or events',
    avoidableRatio: 0.5,
    tone: 'caution',
    badgeColor: '#7C3AED',
  },
  optional: {
    id: 'optional',
    label: 'Optional',
    shortLabel: 'Optional',
    description: 'Discretionary upgrade or non-urgent lifestyle buy',
    avoidableRatio: 0.65,
    tone: 'neutral',
    badgeColor: '#4F46E5',
  },
  impulsive: {
    id: 'impulsive',
    label: 'Impulsive',
    shortLabel: 'Impulsive',
    description: 'Unplanned spur-of-the-moment buy without deliberation',
    avoidableRatio: 1,
    tone: 'danger',
    badgeColor: '#E11D48',
  },
  regrettable: {
    id: 'regrettable',
    label: 'Regrettable',
    shortLabel: 'Regret',
    description: 'Purchase that did not feel worth the money spent',
    avoidableRatio: 1,
    tone: 'danger',
    badgeColor: '#BE123C',
  },
};

export const INTENT_ORDER: IntentType[] = [
  'necessity',
  'planned',
  'convenience',
  'social',
  'optional',
  'impulsive',
  'regrettable',
];

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  upi: 'UPI',
  bank: 'Bank Account',
  card: 'Credit / Debit Card',
  cash: 'Cash',
};

export const DEFAULT_ACCOUNTS: PaymentAccount[] = [
  {
    id: 'acc-hdfc-bank',
    name: 'HDFC Savings',
    kind: 'bank',
    openingBalance: 64500,
    lastFourDigits: '4821',
  },
  {
    id: 'acc-gpay-upi',
    name: 'GPay UPI',
    kind: 'upi',
    openingBalance: 14200,
    lastFourDigits: 'okhdfc',
  },
  {
    id: 'acc-phonepe-upi',
    name: 'PhonePe UPI',
    kind: 'upi',
    openingBalance: 8400,
    lastFourDigits: 'ybl',
  },
  {
    id: 'acc-icici-card',
    name: 'ICICI Coral Card',
    kind: 'card',
    openingBalance: 0,
    lastFourDigits: '9034',
  },
  {
    id: 'acc-cash',
    name: 'Wallet Cash',
    kind: 'cash',
    openingBalance: 3200,
  },
];

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-groceries',
    name: 'Groceries & Essentials',
    type: 'expense',
    iconKey: 'shopping-basket',
    colorHex: '#0D9488',
    defaultIntent: 'necessity',
    isDefault: true,
  },
  {
    id: 'cat-dining',
    name: 'Food & Delivery',
    type: 'expense',
    iconKey: 'utensils',
    colorHex: '#EA580C',
    defaultIntent: 'convenience',
    isDefault: true,
  },
  {
    id: 'cat-housing',
    name: 'Rent & Housing',
    type: 'expense',
    iconKey: 'home',
    colorHex: '#2563EB',
    defaultIntent: 'necessity',
    isDefault: true,
  },
  {
    id: 'cat-utilities',
    name: 'Bills & Utilities',
    type: 'expense',
    iconKey: 'zap',
    colorHex: '#0284C7',
    defaultIntent: 'necessity',
    isDefault: true,
  },
  {
    id: 'cat-commute',
    name: 'Commute & Fuel',
    type: 'expense',
    iconKey: 'car',
    colorHex: '#475569',
    defaultIntent: 'necessity',
    isDefault: true,
  },
  {
    id: 'cat-shopping',
    name: 'Shopping & Gear',
    type: 'expense',
    iconKey: 'shopping-bag',
    colorHex: '#E11D48',
    defaultIntent: 'optional',
    isDefault: true,
  },
  {
    id: 'cat-social',
    name: 'Social & Outings',
    type: 'expense',
    iconKey: 'users',
    colorHex: '#7C3AED',
    defaultIntent: 'social',
    isDefault: true,
  },
  {
    id: 'cat-subscriptions',
    name: 'Subscriptions',
    type: 'expense',
    iconKey: 'repeat',
    colorHex: '#D97706',
    defaultIntent: 'optional',
    isDefault: true,
  },
  {
    id: 'cat-health',
    name: 'Health & Pharmacy',
    type: 'expense',
    iconKey: 'heart-pulse',
    colorHex: '#16A34A',
    defaultIntent: 'necessity',
    isDefault: true,
  },
  {
    id: 'cat-salary',
    name: 'Salary & Income',
    type: 'income',
    iconKey: 'wallet',
    colorHex: '#0D9488',
    defaultIntent: 'planned',
    isDefault: true,
  },
  {
    id: 'cat-freelance',
    name: 'Freelance & Bonus',
    type: 'income',
    iconKey: 'sparkles',
    colorHex: '#0284C7',
    defaultIntent: 'planned',
    isDefault: true,
  },
  {
    id: 'cat-cashback',
    name: 'Cashback & Refunds',
    type: 'income',
    iconKey: 'rotate-ccw',
    colorHex: '#16A34A',
    defaultIntent: 'planned',
    isDefault: true,
  },
];

export const DEFAULT_BUDGETS: BudgetRule[] = [
  { id: 'bud-overall', categoryId: 'overall', monthlyCap: 45000, warningPercent: 80 },
  { id: 'bud-dining', categoryId: 'cat-dining', monthlyCap: 6500, warningPercent: 75 },
  { id: 'bud-shopping', categoryId: 'cat-shopping', monthlyCap: 5000, warningPercent: 80 },
  { id: 'bud-social', categoryId: 'cat-social', monthlyCap: 4500, warningPercent: 80 },
  { id: 'bud-groceries', categoryId: 'cat-groceries', monthlyCap: 8000, warningPercent: 85 },
];

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'system',
  monthlySavingsGoal: 30000,
  githubReleasesUrl: 'https://github.com/chaitanyavarma24/Money-manager-/releases',
  appVersion: '1.0.0',
  isSampleData: true,
};
