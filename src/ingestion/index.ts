import type {
  Category,
  IntentSpendStoreState,
  IntentType,
  PaymentAccount,
  Transaction,
} from '../types/finance';
import { findSelfTransfers, parseSms, type ParsedSms, type RawSms, type SkipReason } from './parse';

export { parseSms, type RawSms, type ParsedSms } from './parse';

/* ---------- Local persistence (queue lives outside the main DB: it is a cache, not your data) ---------- */

const KEY_QUEUE = 'intent_sms_queue_v1';
const KEY_DISMISSED = 'intent_sms_dismissed_v1';
const KEY_RULES = 'intent_merchant_rules_v1';
const KEY_META = 'intent_sms_meta_v1';

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the queue is rebuilt on next scan */
  }
}

export interface MerchantRule {
  categoryId: string;
  intent: IntentType;
  title?: string;
}

export interface SmsMeta {
  lastScanAt?: string;
  skipped: Partial<Record<SkipReason, number>>;
}

export interface PendingSms extends ParsedSms {
  categoryId: string;
  intent: IntentType;
  /** The user's own words, set from the review screen's Other */
  reason?: string;
  /** Existing account, or empty when a new one will be created on import */
  accountId: string;
  newAccount?: PaymentAccount;
  /** Looks like a manual entry already logged */
  duplicateOf?: string;
  /** Matches a pending Scan & Pay payment, import will confirm it instead of adding */
  confirmsPendingId?: string;
  selfTransfer?: boolean;
  learned?: boolean;
}

export const smsStore = {
  queue: (): PendingSms[] => load<PendingSms[]>(KEY_QUEUE, []),
  setQueue: (q: PendingSms[]) => save(KEY_QUEUE, q),
  dismissed: (): string[] => load<string[]>(KEY_DISMISSED, []),
  addDismissed: (hashes: string[]) => {
    const next = Array.from(new Set([...load<string[]>(KEY_DISMISSED, []), ...hashes])).slice(-2000);
    save(KEY_DISMISSED, next);
  },
  rules: (): Record<string, MerchantRule> => load<Record<string, MerchantRule>>(KEY_RULES, {}),
  learn: (merchantKey: string | undefined, rule: MerchantRule) => {
    if (!merchantKey) return;
    const all = load<Record<string, MerchantRule>>(KEY_RULES, {});
    all[merchantKey] = rule;
    save(KEY_RULES, all);
  },
  meta: (): SmsMeta => load<SmsMeta>(KEY_META, { skipped: {} }),
  setMeta: (m: SmsMeta) => save(KEY_META, m),
  clearAll: () => {
    for (const k of [KEY_QUEUE, KEY_DISMISSED, KEY_RULES, KEY_META]) localStorage.removeItem(k);
  },
};

/* ---------- Categorize ---------- */

const KEYWORD_RULES: Array<{ test: RegExp; catId: string; intent: IntentType }> = [
  { test: /swiggy|zomato|eatsure|domino|pizza|kfc|mcdonald|starbucks|cafe|chai|biryani|bakery|restaurant|hotel|dhaba|tiffin/i, catId: 'cat-dining', intent: 'convenience' },
  { test: /zepto|blinkit|instamart|bigbasket|dmart|reliance smart|grocery|supermarket|kirana|vegetable|milk|dairy|ratnadeep|more retail/i, catId: 'cat-groceries', intent: 'necessity' },
  { test: /airtel|jio|\bvi\b|vodafone|bsnl|broadband|fiber|electricity|apspdcl|tsspdcl|bescom|water|gas|fastag|recharge/i, catId: 'cat-utilities', intent: 'necessity' },
  { test: /uber|\bola\b|rapido|metro|irctc|redbus|abhibus|petrol|diesel|indian oil|hp petrol|bpcl|fuel|parking/i, catId: 'cat-commute', intent: 'necessity' },
  { test: /apollo|pharmeasy|1mg|medplus|netmeds|hospital|clinic|pharmacy|medical|diagnostic/i, catId: 'cat-health', intent: 'necessity' },
  { test: /netflix|spotify|youtube|google|apple|hotstar|prime video|sonyliv|zee5|icloud|chatgpt|openai/i, catId: 'cat-subscriptions', intent: 'optional' },
  { test: /amazon|flipkart|myntra|ajio|nykaa|meesho|croma|reliance digital|decathlon|lenskart|bookmyshow/i, catId: 'cat-shopping', intent: 'optional' },
  { test: /rent|landlord|nobroker|society|maintenance/i, catId: 'cat-housing', intent: 'necessity' },
];

function categorize(
  p: ParsedSms,
  categories: Category[],
  rules: Record<string, MerchantRule>
): { categoryId: string; intent: IntentType; title?: string; learned: boolean } {
  const learned = rules[p.merchantKey] ?? (p.vpa ? rules[p.merchant.toLowerCase()] : undefined);
  if (learned && categories.some((c) => c.id === learned.categoryId)) {
    return { ...learned, learned: true };
  }
  if (p.type === 'income') {
    const id = /salary|payroll/i.test(p.body)
      ? 'cat-salary'
      : /cashback|refund|reward|reversal/i.test(p.body)
        ? 'cat-cashback'
        : 'cat-freelance';
    const cat = categories.find((c) => c.id === id) ?? categories.find((c) => c.type === 'income');
    return { categoryId: cat?.id ?? '', intent: 'planned', learned: false };
  }
  const hay = `${p.merchant} ${p.vpa ?? ''} ${p.body}`;
  for (const r of KEYWORD_RULES) {
    if (r.test.test(hay) && categories.some((c) => c.id === r.catId)) {
      return { categoryId: r.catId, intent: r.intent, learned: false };
    }
  }
  // A person's name (P2P UPI) is usually social; everything else defaults to the first expense category.
  const looksLikePerson = /^[A-Z][a-z]+( [A-Z][a-z]+){1,2}$/.test(p.merchant) && !p.isCard;
  const social = categories.find((c) => c.id === 'cat-social');
  if (looksLikePerson && social) return { categoryId: social.id, intent: 'social', learned: false };
  const shopping = categories.find((c) => c.id === 'cat-shopping') ?? categories.find((c) => c.type === 'expense');
  return { categoryId: shopping?.id ?? '', intent: 'optional', learned: false };
}

/* ---------- Accounts ---------- */

function resolveAccount(
  p: ParsedSms,
  accounts: PaymentAccount[],
  created: Map<string, PaymentAccount>
): { accountId: string; newAccount?: PaymentAccount } {
  if (p.accountTail) {
    const hit = accounts.find((a) => a.lastFourDigits && (a.lastFourDigits === p.accountTail || a.lastFourDigits.endsWith(p.accountTail!) || p.accountTail!.endsWith(a.lastFourDigits)));
    if (hit) return { accountId: hit.id };
    const key = `${p.bank ?? 'bank'}-${p.accountTail}`;
    let acc = created.get(key);
    if (!acc) {
      acc = {
        id: `acc-sms-${key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: `${p.bank ?? 'Bank'} ${p.isCard ? 'Card' : 'Account'}`,
        kind: p.isCard ? 'card' : 'bank',
        openingBalance: 0,
        lastFourDigits: p.accountTail,
      };
      created.set(key, acc);
    }
    if (accounts.some((a) => a.id === acc!.id)) return { accountId: acc.id };
    return { accountId: acc.id, newAccount: acc };
  }
  const sameBank = p.bank ? accounts.find((a) => a.name.toLowerCase().includes(p.bank!.toLowerCase())) : undefined;
  if (sameBank) return { accountId: sameBank.id };
  const fallback = accounts.find((a) => a.kind === 'bank') ?? accounts.find((a) => a.kind === 'upi') ?? accounts[0];
  return { accountId: fallback?.id ?? 'acc-cash' };
}

/* ---------- Build the review queue ---------- */

export interface ScanResult {
  queue: PendingSms[];
  added: number;
  skipped: Partial<Record<SkipReason, number>>;
}

function findManualDuplicate(p: ParsedSms, txs: Transaction[]): Transaction | undefined {
  const t = new Date(p.dateIso).getTime();
  return txs.find(
    (tx) =>
      !tx.smsHash &&
      tx.status !== 'pending_payment' &&
      tx.type === p.type &&
      Math.abs(tx.amount - p.amount) < 0.01 &&
      Math.abs(new Date(tx.date).getTime() - t) <= 36 * 3_600_000
  );
}

function findPending(p: ParsedSms, txs: Transaction[]): Transaction | undefined {
  if (p.type !== 'expense') return undefined;
  const t = new Date(p.dateIso).getTime();
  return txs.find(
    (tx) =>
      tx.status === 'pending_payment' &&
      Math.abs(tx.amount - p.amount) < 0.01 &&
      Math.abs(new Date(tx.date).getTime() - t) <= 2 * 86_400_000
  );
}

export function buildQueue(raw: RawSms[], state: IntentSpendStoreState, ownName?: string): ScanResult {
  const existing = smsStore.queue();
  const known = new Set<string>([
    ...state.transactions.map((t) => t.smsHash).filter((h): h is string => Boolean(h)),
    ...existing.map((q) => q.hash),
    ...smsStore.dismissed(),
  ]);
  const rules = smsStore.rules();
  const skipped: Partial<Record<SkipReason, number>> = {};
  const parsed: ParsedSms[] = [];
  const seen = new Set<string>();

  for (const r of raw) {
    const res = parseSms(r);
    if (!res.ok) {
      skipped[res.reason] = (skipped[res.reason] ?? 0) + 1;
      continue;
    }
    if (known.has(res.sms.hash) || seen.has(res.sms.hash)) continue;
    seen.add(res.sms.hash);
    parsed.push(res.sms);
  }

  const selfLegs = findSelfTransfers([...parsed, ...existing], ownName);
  const created = new Map<string, PaymentAccount>();
  const fresh: PendingSms[] = parsed.map((p) => {
    const cat = categorize(p, state.categories, rules);
    const acc = resolveAccount(p, state.accounts, created);
    const pending = findPending(p, state.transactions);
    const dup = pending ? undefined : findManualDuplicate(p, state.transactions);
    return {
      ...p,
      merchant: cat.title ?? p.merchant,
      categoryId: cat.categoryId,
      intent: cat.intent,
      learned: cat.learned,
      accountId: acc.accountId,
      newAccount: acc.newAccount,
      duplicateOf: dup?.id,
      confirmsPendingId: pending?.id,
      selfTransfer: selfLegs.has(p.hash),
    };
  });

  const queue = [...fresh, ...existing].sort((a, b) => b.dateIso.localeCompare(a.dateIso)).slice(0, 300);
  smsStore.setQueue(queue);
  smsStore.setMeta({ lastScanAt: new Date().toISOString(), skipped });
  return { queue, added: fresh.length, skipped };
}

/** Selected by default: real spends and income. Not: duplicates and self transfers. */
export function defaultSelected(item: PendingSms): boolean {
  return !item.duplicateOf && !item.selfTransfer;
}

export function skippedSummary(skipped: Partial<Record<SkipReason, number>>): string {
  const parts: string[] = [];
  const n = (k: SkipReason) => skipped[k] ?? 0;
  if (n('otp')) parts.push(`${n('otp')} OTP${n('otp') > 1 ? 's' : ''}`);
  if (n('promo')) parts.push(`${n('promo')} promo${n('promo') > 1 ? 's' : ''}`);
  const other = n('future') + n('request') + n('failed');
  if (other) parts.push(`${other} reminder${other > 1 ? 's' : ''} or failed`);
  return parts.length ? `${parts.join(', ')} skipped` : '';
}
