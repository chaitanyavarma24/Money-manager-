import type {
  DebtEntry,
  IntentSpendStoreState,
  PaymentAccount,
  RecurringExpense,
  SavingsGoal,
} from '../types/finance';
import type { GlossyCardColor, IntentDotTone } from '../design';
import { toLocalYmd } from '../utils/financeHelpers';
import { openExternal } from '../services/androidBridge';

export const CARD_COLORS: GlossyCardColor[] = ['yellow', 'mint', 'blue'];

export function cardColor(index: number): GlossyCardColor {
  return CARD_COLORS[index % CARD_COLORS.length];
}

/* ---------- Accounts ---------- */

/**
 * Current balance, or null when we honestly don't know it yet (no balance typed
 * and no bank SMS with "Avl Bal"). Cards show what you spent this month instead.
 */
export function accountBalance(state: IntentSpendStoreState, accountId: string): number | null {
  const acc = state.accounts.find((a) => a.id === accountId);
  if (!acc) return null;
  const anchor = acc.balanceAnchor;
  const known = Boolean(anchor) || acc.kind === 'cash' || acc.openingBalance !== 0;
  if (!known) return null;
  let bal = anchor ? anchor.amount : acc.openingBalance;
  const after = anchor ? new Date(anchor.at).getTime() : -Infinity;
  for (const tx of state.transactions) {
    if (tx.accountId !== accountId || tx.status === 'pending_payment') continue;
    if (new Date(tx.date).getTime() <= after) continue;
    bal += tx.type === 'income' ? tx.amount : -tx.amount;
  }
  return Math.round(bal * 100) / 100;
}

export function cardSpentThisMonth(state: IntentSpendStoreState, accountId: string, now = new Date()): number {
  const y = now.getFullYear();
  const m = now.getMonth();
  let sum = 0;
  for (const tx of state.transactions) {
    if (tx.accountId !== accountId || tx.type !== 'expense' || tx.status === 'pending_payment') continue;
    const d = new Date(tx.date);
    if (d.getFullYear() === y && d.getMonth() === m) sum += tx.amount;
  }
  return Math.round(sum * 100) / 100;
}

export function accountTag(acc: PaymentAccount): string {
  if (acc.kind === 'cash') return 'Wallet';
  if (!acc.lastFourDigits) return acc.kind.toUpperCase();
  return /^\d+$/.test(acc.lastFourDigits) ? `•••• ${acc.lastFourDigits}` : `@${acc.lastFourDigits}`;
}

export const ACCOUNT_KIND_LABEL: Record<PaymentAccount['kind'], string> = {
  bank: 'Bank',
  upi: 'UPI',
  card: 'Card',
  cash: 'Cash',
};

/* ---------- Goals ---------- */

export function goalPercent(goal: SavingsGoal): number {
  if (goal.targetAmount <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100)));
}

export function shortDate(ymd?: string): string {
  if (!ymd) return '';
  const d = new Date(`${ymd}T00:00:00`);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/* ---------- Bills ---------- */

export function daysUntil(ymd: string, now = new Date()): number {
  const today = new Date(`${toLocalYmd(now)}T00:00:00`).getTime();
  const due = new Date(`${ymd}T00:00:00`).getTime();
  return Math.round((due - today) / 86_400_000);
}

/** Next due date. Month-end bills stay on the last day (31 Jan -> 28 Feb -> 31 Mar), never spill over. */
export function advanceDueDate(rule: RecurringExpense): string {
  const [y, m, d] = rule.nextDueDate.split('-').map(Number);
  const anchorDay = rule.dayOfMonth ?? d;
  const lastDay = (yy: number, mm: number) => new Date(yy, mm + 1, 0).getDate(); // mm is 0-based
  let ny = y;
  let nm = m - 1;
  let nd = d;
  if (rule.cadence === 'weekly') {
    const x = new Date(y, m - 1, d + 7);
    return toLocalYmd(x);
  }
  if (rule.cadence === 'yearly') {
    ny = y + 1;
    nd = Math.min(anchorDay, lastDay(ny, nm));
  } else {
    nm += 1;
    if (nm > 11) {
      nm = 0;
      ny += 1;
    }
    nd = Math.min(anchorDay, lastDay(ny, nm));
  }
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(nd).padStart(2, '0')}`;
}

export function monthlyEquivalent(rule: RecurringExpense): number {
  if (rule.cadence === 'weekly') return (rule.amount * 52) / 12;
  if (rule.cadence === 'yearly') return rule.amount / 12;
  return rule.amount;
}

export function sortedBills(state: IntentSpendStoreState): RecurringExpense[] {
  return state.recurring
    .filter((r) => r.type === 'expense')
    .slice()
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return a.nextDueDate.localeCompare(b.nextDueDate);
    });
}

/* ---------- People ---------- */

export interface PersonSummary {
  id: string;
  name: string;
  seed: number;
  /** > 0: they owe me. < 0: I owe them. 0: settled. */
  net: number;
  openCount: number;
  latest?: DebtEntry;
  entries: DebtEntry[];
}

export function personId(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-');
}

export function nameSeed(name: string): number {
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 6;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function remaining(d: DebtEntry): number {
  return Math.max(0, d.totalAmount - d.paidAmount);
}

export function buildPeople(state: IntentSpendStoreState): PersonSummary[] {
  const map = new Map<string, PersonSummary>();
  for (const d of state.debts) {
    const id = personId(d.personName);
    let p = map.get(id);
    if (!p) {
      p = { id, name: d.personName.trim(), seed: nameSeed(d.personName), net: 0, openCount: 0, entries: [] };
      map.set(id, p);
    }
    p.entries.push(d);
    if (d.status === 'open') {
      const left = remaining(d);
      p.net += d.direction === 'owed_to_me' ? left : -left;
      if (left > 0) p.openCount += 1;
    }
  }
  for (const p of map.values()) {
    p.entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    p.latest = p.entries.find((e) => e.status === 'open') ?? p.entries[0];
    p.net = Math.round(p.net * 100) / 100;
  }
  return [...map.values()].sort((a, b) => {
    const aw = a.net === 0 ? 0 : 1;
    const bw = b.net === 0 ? 0 : 1;
    if (aw !== bw) return bw - aw;
    if (Math.abs(b.net) !== Math.abs(a.net)) return Math.abs(b.net) - Math.abs(a.net);
    return (b.latest?.createdAt ?? '').localeCompare(a.latest?.createdAt ?? '');
  });
}

export function personTone(net: number): IntentDotTone | undefined {
  if (net > 0) return 'yellow';
  if (net < 0) return 'blue';
  return undefined;
}

export function ageLabel(iso: string, now = new Date()): string {
  const days = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days`;
  if (days < 14) return 'last week';
  if (days < 60) return `${Math.floor(days / 7)} weeks`;
  return `${Math.floor(days / 30)} months`;
}

/** Opens WhatsApp with a ready reminder. Falls back to the share sheet text if blocked. */
export function whatsappReminder(name: string, amount: number, reason?: string, phone?: string): void {
  const amt = `₹${Math.round(amount).toLocaleString('en-IN')}`;
  const text = `Hey ${firstName(name)}, small reminder for ${amt}${reason ? ` (${reason})` : ''}. UPI whenever you're free 🙂`;
  // With their number, WhatsApp opens straight into their chat; without it, the user picks the chat
  const to = phone && /^[6-9]\d{9}$/.test(phone) ? `91${phone}` : '';
  openExternal(`https://wa.me/${to}?text=${encodeURIComponent(text)}`);
}

/** The newest phone number saved for this person, if any. */
export function personPhone(entries: DebtEntry[]): string | undefined {
  return [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).find((e) => e.phone)?.phone;
}
