import type { IntentDotTone } from '../design';
import type { WorthItSessionItem } from '../utils/financeHelpers';

export type TabRoute = 'people' | 'home' | 'insights' | 'wallet';
export type WalletSegment = 'accounts' | 'goals' | 'bills';

export type PushRoute =
  | 'transaction-detail'
  | 'budgets'
  | 'worth-it'
  | 'worth-it-summary'
  | 'person-detail'
  | 'profile'
  | 'settings'
  | 'design-showcase';

export type SheetRoute =
  | 'ledger'
  | 'log'
  | 'scan-pay'
  | 'pay'
  | 'sms-review'
  | 'split';

export interface RouteParams {
  transactionId?: string;
  personId?: string;
  walletSegment?: WalletSegment;
  payeeName?: string;
  payeeVpa?: string;
  /** UPI ID is a guess (e.g. from a contact's number): show it editable */
  payeeVpaGuess?: boolean;
  /** Full upi://pay link from a scanned QR. Merchant QRs carry mc/tr/sign that must go to the UPI app unchanged. */
  payeeQr?: string;
  demoAmount?: number;
  demoIntent?: string;
  demoTone?: IntentDotTone;
  verdicts?: Array<'worth' | 'not'>;
  worthItSession?: WorthItSessionItem[];
}

export interface StackEntry<R extends string> {
  id: string;
  route: R;
  params?: RouteParams;
}

export interface RouteMeta {
  title: string;
  kind: 'Tab' | 'Push' | 'Sheet' | 'Full screen';
  opensFrom: string;
  background: 'dark' | 'sheet' | 'camera' | 'intent';
}

export const SCREEN_MAP: Record<TabRoute | PushRoute | SheetRoute | 'logged', RouteMeta> = {
  home: {
    title: 'Home',
    kind: 'Tab',
    opensFrom: 'Launch',
    background: 'dark',
  },
  people: {
    title: 'People',
    kind: 'Tab',
    opensFrom: 'Nav',
    background: 'dark',
  },
  insights: {
    title: 'Insights',
    kind: 'Tab',
    opensFrom: 'Nav',
    background: 'dark',
  },
  wallet: {
    title: 'Wallet',
    kind: 'Tab',
    opensFrom: 'Nav',
    background: 'dark',
  },
  ledger: {
    title: 'Transactions',
    kind: 'Sheet',
    opensFrom: 'Home sheet dragged up, or "Transactions"',
    background: 'dark',
  },
  'transaction-detail': {
    title: 'Transaction',
    kind: 'Push',
    opensFrom: 'Any transaction row',
    background: 'dark',
  },
  log: {
    title: 'Log',
    kind: 'Sheet',
    opensFrom: 'Home "Log"',
    background: 'sheet',
  },
  logged: {
    title: 'Logged',
    kind: 'Full screen',
    opensFrom: 'Log or Pay swipe',
    background: 'intent',
  },
  'scan-pay': {
    title: 'Scan & Pay',
    kind: 'Sheet',
    opensFrom: 'Home "Scan & Pay"',
    background: 'camera',
  },
  pay: {
    title: 'Pay',
    kind: 'Sheet',
    opensFrom: 'Camera after a QR is read',
    background: 'sheet',
  },
  'sms-review': {
    title: 'From SMS',
    kind: 'Sheet',
    opensFrom: 'Home "SMS" or notification',
    background: 'dark',
  },
  budgets: {
    title: 'Budgets',
    kind: 'Push',
    opensFrom: 'Home spent capsule, Insights',
    background: 'dark',
  },
  'worth-it': {
    title: 'Worth it?',
    kind: 'Push',
    opensFrom: 'Insights "Rate", Sunday notification',
    background: 'dark',
  },
  'worth-it-summary': {
    title: 'Worth it?',
    kind: 'Push',
    opensFrom: 'End of deck',
    background: 'dark',
  },
  'person-detail': {
    title: 'Person detail',
    kind: 'Push',
    opensFrom: 'Any person in People',
    background: 'dark',
  },
  split: {
    title: 'Add split',
    kind: 'Sheet',
    opensFrom: 'People "Split", Log, Transaction detail',
    background: 'sheet',
  },
  profile: {
    title: 'Profile',
    kind: 'Push',
    opensFrom: 'Home avatar',
    background: 'dark',
  },
  settings: {
    title: 'Settings',
    kind: 'Push',
    opensFrom: 'Profile gear or row',
    background: 'dark',
  },
  'design-showcase': {
    title: 'Design System',
    kind: 'Push',
    opensFrom: 'Settings · Component Showcase',
    background: 'dark',
  },
};
