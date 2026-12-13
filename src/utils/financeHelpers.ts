import { INTENT_META } from '../data/defaults';
import type { IconName, IntentDotTone } from '../design';
import type {
  BudgetRule,
  Category,
  IntentType,
  PaymentAccount,
  PaymentKind,
  RecurringExpense,
  Transaction,
  TransactionType,
} from '../types/finance';
import { calculateAvoidableAmount, getMonthKey } from './financeIntelligence';

export interface LeftThisMonthSummary {
  left: number;
  spent: number;
  income: number;
  overallCap: number;
  hasCap: boolean;
  daysLeft: number;
}

/**
 * Brief formula:
 * Left this month = overall budget cap − expenses this month (no cap: income this month − expenses).
 * Days left includes today when viewing the current month.
 */
export function leftThisMonth(
  transactions: Transaction[],
  budgets: BudgetRule[],
  monthKey: string,
  now = new Date()
): LeftThisMonthSummary {
  const [yStr, mStr] = monthKey.split('-');
  const daysInMonth = new Date(Number(yStr), Number(mStr), 0).getDate();
  const isCurrentMonth = getMonthKey(now) === monthKey;
  const daysLeft = isCurrentMonth ? Math.max(1, daysInMonth - now.getDate() + 1) : daysInMonth;

  let income = 0;
  let spent = 0;
  for (const tx of transactions) {
    if (getMonthKey(tx.date) !== monthKey) continue;
    if (tx.type === 'income') income += tx.amount;
    else spent += tx.amount;
  }

  const overallRule = budgets.find((b) => b.categoryId === 'overall' && b.monthlyCap > 0);
  const hasCap = Boolean(overallRule);
  const overallCap = overallRule?.monthlyCap ?? 0;
  const left = hasCap ? overallCap - spent : income - spent;

  return {
    left,
    spent,
    income,
    overallCap,
    hasCap,
    daysLeft,
  };
}

export function formatCompactCap(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 100000) {
    const val = abs / 100000;
    return `${Number.isInteger(val) ? val : val.toFixed(1)}L`;
  }
  if (abs >= 1000) {
    const val = abs / 1000;
    return `${Number.isInteger(val) ? val : val.toFixed(1)}k`;
  }
  return String(Math.round(abs));
}

export function mapIntentToDotTone(intent: IntentType): IntentDotTone {
  switch (intent) {
    case 'necessity':
    case 'planned':
      return 'mint';
    case 'convenience':
    case 'optional':
      return 'yellow';
    case 'social':
      return 'blue';
    case 'impulsive':
    case 'regrettable':
      return 'coral';
  }
}

export function mapCategoryToIcon(category?: Category): IconName {
  switch (category?.iconKey) {
    case 'utensils':
      return 'food';
    case 'car':
      return 'auto';
    case 'zap':
    case 'repeat':
      return 'bill';
    case 'shopping-bag':
    case 'shopping-basket':
      return 'bag';
    case 'home':
      return 'home';
    case 'users':
      return 'people';
    case 'heart-pulse':
      return 'heart';
    case 'wallet':
      return 'wallet';
    case 'sparkles':
      return 'bolt';
    case 'rotate-ccw':
      return 'refresh';
    default:
      return category?.type === 'income' ? 'wallet' : 'grid';
  }
}

export function getTransactionSourceLabel(tx: Transaction): string {
  if (tx.status === 'pending_payment') return 'waiting for SMS';
  if (tx.smsHash) return 'from SMS';
  if (tx.recurringRuleId) return 'Recurring';
  if (tx.upiVpa) return 'UPI QR';
  return 'Manual';
}

export function formatClockTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d
    .toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toLowerCase();
}

export function formatDetailDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const datePart = d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return `${datePart} · ${formatClockTime(iso)}`;
}

export function toLocalYmd(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDayGroupHeading(ymd: string, now = new Date()): string {
  const todayYmd = toLocalYmd(now);
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  const yestYmd = toLocalYmd(yest);

  if (ymd === todayYmd) return 'Today';
  const d = new Date(`${ymd}T00:00:00`);
  if (ymd === yestYmd) {
    const shortPart = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    return `Yesterday · ${shortPart}`;
  }
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function findUpcomingBillWithinDays(
  recurring: RecurringExpense[],
  maxDays = 3,
  now = new Date()
): { bill: RecurringExpense; daysUntil: number; dueLabel: string } | null {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msPerDay = 86400000;

  const candidates = recurring
    .filter((r) => r.isActive && r.type === 'expense' && Boolean(r.nextDueDate))
    .map((bill) => {
      const dueDate = new Date(`${bill.nextDueDate}T00:00:00`);
      const diffDays = Math.round((dueDate.getTime() - startOfToday) / msPerDay);
      const dueLabel =
        diffDays === 0
          ? 'Due today'
          : diffDays === 1
            ? 'Due tomorrow'
            : `Due ${dueDate.toLocaleDateString('en-IN', { weekday: 'short' })}`;
      return { bill, daysUntil: diffDays, dueLabel };
    })
    .filter((item) => item.daysUntil >= 0 && item.daysUntil <= maxDays)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  return candidates[0] ?? null;
}

export interface LedgerFilterState {
  monthKey: string | 'all';
  type: TransactionType | 'all';
  paymentKind: PaymentKind | 'all';
  avoidableOnly: boolean;
  query: string;
}

export function filterLedgerTransactions(
  transactions: Transaction[],
  categories: Category[],
  accounts: PaymentAccount[],
  filters: LedgerFilterState
): Transaction[] {
  const catMap = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const q = filters.query.trim().toLowerCase();

  return transactions
    .filter((tx) => {
      if (filters.monthKey !== 'all' && getMonthKey(tx.date) !== filters.monthKey) {
        return false;
      }
      if (filters.type !== 'all' && tx.type !== filters.type) {
        return false;
      }
      if (filters.paymentKind !== 'all') {
        const acc = accMap.get(tx.accountId);
        if (acc?.kind !== filters.paymentKind) return false;
      }
      if (filters.avoidableOnly && calculateAvoidableAmount(tx) <= 0) {
        return false;
      }
      if (q) {
        const catName = catMap.get(tx.categoryId) ?? '';
        const accName = accMap.get(tx.accountId)?.name.toLowerCase() ?? '';
        const intentLabel = (INTENT_META[tx.intent]?.label ?? tx.intent).toLowerCase();
        const haystack = `${tx.title} ${tx.notes} ${catName} ${accName} ${intentLabel}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface DayGroup {
  ymd: string;
  heading: string;
  net: number;
  items: Transaction[];
}

export function groupTransactionsByDay(transactions: Transaction[], now = new Date()): DayGroup[] {
  const groups = new Map<string, Transaction[]>();
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));

  for (const tx of sorted) {
    const ymd = toLocalYmd(tx.date);
    const list = groups.get(ymd) ?? [];
    list.push(tx);
    groups.set(ymd, list);
  }

  return Array.from(groups.entries()).map(([ymd, items]) => {
    const net = items.reduce(
      (sum, tx) => (tx.type === 'income' ? sum + tx.amount : sum - tx.amount),
      0
    );
    return {
      ymd,
      heading: formatDayGroupHeading(ymd, now),
      net,
      items,
    };
  });
}

export function formatAccountDisplay(acc?: PaymentAccount): string {
  if (!acc) return 'Unknown account';
  return acc.lastFourDigits ? `${acc.name} · ••${acc.lastFourDigits}` : acc.name;
}

export type CalculatorOp = '+' | '−' | '×' | '÷';

const MAX_LOG_AMOUNT = 999999;
const OP_REGEX = /[+\-−×*÷/]/;

function normalizeOp(ch: string): CalculatorOp | null {
  if (ch === '+') return '+';
  if (ch === '−' || ch === '-') return '−';
  if (ch === '×' || ch === '*') return '×';
  if (ch === '÷' || ch === '/') return '÷';
  return null;
}

function getLastOperand(expr: string): string {
  const parts = expr.split(OP_REGEX);
  return parts[parts.length - 1] ?? '';
}

export function appendKeypadToken(expr: string, token: string): string {
  if (token !== '.' && !/^\d$/.test(token)) return expr;
  const current = expr === '0' && token !== '.' ? '' : expr;
  const lastOp = getLastOperand(current);

  if (token === '.') {
    if (lastOp.includes('.')) return current || '0';
    return `${current}${lastOp.length === 0 ? '0.' : '.'}`;
  }

  // Max 2 decimal places per operand
  const dotIdx = lastOp.indexOf('.');
  if (dotIdx !== -1 && lastOp.length - dotIdx - 1 >= 2) {
    return current || '0';
  }

  const nextOp = (lastOp === '0' ? '' : lastOp) + token;
  const numericOp = Number(nextOp);
  if (!Number.isFinite(numericOp) || numericOp > MAX_LOG_AMOUNT) {
    return current || '0';
  }

  if (lastOp === '0') {
    return `${current.slice(0, -1)}${token}` || token;
  }

  const nextExpr = `${current}${token}`;
  return nextExpr || '0';
}

export function appendKeypadOperator(expr: string, op: CalculatorOp): string {
  const trimmed = expr.trim();
  if (!trimmed || trimmed === '0') return '0';
  const lastChar = trimmed[trimmed.length - 1];
  if (normalizeOp(lastChar)) {
    return `${trimmed.slice(0, -1)}${op}`;
  }
  if (lastChar === '.') {
    return `${trimmed}0${op}`;
  }
  return `${trimmed}${op}`;
}

export function backspaceKeypadExpr(expr: string): string {
  if (expr.length <= 1) return '0';
  const next = expr.slice(0, -1);
  return next.length === 0 ? '0' : next;
}

export function evaluateCalculatorExpression(expr: string): {
  value: number;
  hasOperator: boolean;
  valid: boolean;
} {
  const clean = expr.replace(/\s+/g, '');
  if (!clean) return { value: 0, hasOperator: false, valid: true };

  const numbers: number[] = [];
  const ops: CalculatorOp[] = [];
  let buf = '';

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const maybeOp = normalizeOp(ch);
    if (maybeOp) {
      if (buf === '' || buf === '.') return { value: 0, hasOperator: true, valid: false };
      numbers.push(Number(buf));
      ops.push(maybeOp);
      buf = '';
    } else {
      buf += ch;
    }
  }

  if (buf !== '' && buf !== '.') {
    numbers.push(Number(buf));
  }

  const hasOperator = ops.length > 0;
  if (numbers.length === 0) return { value: 0, hasOperator, valid: false };

  // Evaluate prefix if trailing operator is pending
  const activeOps = numbers.length === ops.length ? ops.slice(0, -1) : [...ops];
  const nums = [...numbers];

  // Pass 1: × and ÷
  for (let i = 0; i < activeOps.length; ) {
    const op = activeOps[i];
    if (op === '×' || op === '÷') {
      const a = nums[i];
      const b = nums[i + 1];
      if (op === '÷' && b === 0) {
        return { value: 0, hasOperator, valid: false };
      }
      const res = op === '×' ? a * b : a / b;
      nums.splice(i, 2, res);
      activeOps.splice(i, 1);
    } else {
      i += 1;
    }
  }

  // Pass 2: + and −
  let total = nums[0] ?? 0;
  for (let i = 0; i < activeOps.length; i += 1) {
    const b = nums[i + 1] ?? 0;
    total = activeOps[i] === '+' ? total + b : total - b;
  }

  if (!Number.isFinite(total)) return { value: 0, hasOperator, valid: false };
  const clamped = Math.max(0, Math.min(MAX_LOG_AMOUNT, Math.round(total * 100) / 100));
  return {
    value: clamped,
    hasOperator,
    valid: true,
  };
}

function formatNumberToken(raw: string): string {
  if (!raw) return '';
  const [intPart, decPart] = raw.split('.');
  const formattedInt = intPart ? Number(intPart).toLocaleString('en-IN') : '0';
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

export function formatExpressionDisplay(expr: string): string {
  const clean = expr.replace(/\s+/g, '') || '0';
  let out = '';
  let token = '';

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const op = normalizeOp(ch);
    if (op) {
      out += `${formatNumberToken(token)} ${op} `;
      token = '';
    } else {
      token += ch;
    }
  }

  if (token) {
    out += formatNumberToken(token);
  }
  return out.trimEnd() || '0';
}

const EXPENSE_CATEGORY_RULES: Array<{ test: RegExp; catId: string }> = [
  {
    test: /swiggy|zomato|eatsure|dominos|pizza|kfc|mcdonald|starbucks|cafe|coffee|chai|biryani|zepto|blinkit|instamart|dunzo|food|dinner|lunch|breakfast|snack|bakery|tea/i,
    catId: 'cat-dining',
  },
  {
    test: /dmart|bigbasket|reliance smart|grocery|groceries|supermarket|vegetable|vegetables|milk|mother dairy|kirana|essentials|fruits/i,
    catId: 'cat-groceries',
  },
  {
    test: /bescom|electricity|airtel|jio|vi |vodafone|broadband|fiber|wifi|water bill|gas|fastag|recharge|postpaid|prepaid|bill/i,
    catId: 'cat-utilities',
  },
  {
    test: /uber|ola|rapido|auto|cab|metro|irctc|train|bus|flight|petrol|diesel|shell|hpcl|bpcl|fuel|parking|toll/i,
    catId: 'cat-commute',
  },
  {
    test: /apollo|pharmeasy|1mg|medplus|hospital|clinic|pharmacy|medical|medicine|doctor|gym/i,
    catId: 'cat-health',
  },
  {
    test: /netflix|spotify|youtube|prime|hotstar|icloud|apple|google one|subscription|chatgpt/i,
    catId: 'cat-subscriptions',
  },
  {
    test: /amazon|flipkart|myntra|ajio|nykaa|meesho|croma|decathlon|mall|clothes|shoes|shopping/i,
    catId: 'cat-shopping',
  },
  {
    test: /rent|landlord|nobroker|housing|maintenance|society/i,
    catId: 'cat-housing',
  },
  {
    test: /movie|pvr|inox|bookmyshow|pub|bar|bowling|party|outing|gift|friends/i,
    catId: 'cat-social',
  },
];

export function guessCategoryForMerchant(
  merchant: string,
  type: TransactionType,
  categories: Category[]
): Category | undefined {
  const hay = merchant.trim().toLowerCase();
  const typedCategories = categories.filter((c) => c.type === type);

  if (type === 'income') {
    if (/salary|payroll|stipend/i.test(hay)) {
      return typedCategories.find((c) => c.id === 'cat-salary') ?? typedCategories[0];
    }
    if (/cashback|refund|reward/i.test(hay)) {
      return typedCategories.find((c) => c.id === 'cat-cashback') ?? typedCategories[0];
    }
    if (/freelance|bonus|dividend|interest|split|reimburse/i.test(hay)) {
      return typedCategories.find((c) => c.id === 'cat-freelance') ?? typedCategories[0];
    }
    return typedCategories[0];
  }

  if (hay) {
    for (const rule of EXPENSE_CATEGORY_RULES) {
      if (rule.test.test(hay)) {
        const matched = typedCategories.find((c) => c.id === rule.catId);
        if (matched) return matched;
      }
    }
  }

  return (
    typedCategories.find((c) => c.id === 'cat-dining') ??
    typedCategories.find((c) => c.id === 'cat-groceries') ??
    typedCategories[0]
  );
}

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  'cat-dining': 'Food',
  'cat-groceries': 'Groceries',
  'cat-housing': 'Rent',
  'cat-utilities': 'Bills',
  'cat-commute': 'Commute',
  'cat-shopping': 'Shopping',
  'cat-social': 'Social',
  'cat-subscriptions': 'Subscriptions',
  'cat-health': 'Health',
  'cat-salary': 'Salary',
  'cat-freelance': 'Freelance',
  'cat-cashback': 'Cashback',
};

export function getShortCategoryName(category?: Category): string {
  if (!category) return 'Other';
  if (SHORT_CATEGORY_LABELS[category.id]) return SHORT_CATEGORY_LABELS[category.id];
  return category.name.split(' & ')[0].trim() || category.name;
}

export function getWeeklyImpulsiveSummary(
  transactions: Transaction[],
  now = new Date()
): { count: number; total: number } {
  const cutoff = now.getTime() - 7 * 86400000;
  let count = 0;
  let total = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.intent !== 'impulsive') continue;
    const ts = new Date(tx.date).getTime();
    if (ts >= cutoff && ts <= now.getTime() + 60000) {
      count += 1;
      total += tx.amount;
    }
  }

  return { count, total };
}

function getOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function startOfWeekMonday(now: Date): number {
  const d = new Date(now);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diffToMon);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function computeLoggedNudgeLine(params: {
  transactions: Transaction[];
  newTx: Transaction;
  category?: Category;
  now?: Date;
}): string {
  const { transactions, newTx, category, now = new Date() } = params;
  const weekStart = startOfWeekMonday(now);
  const weekEnd = weekStart + 7 * 86400000;

  const withoutDup = transactions.filter((t) => t.id !== newTx.id);
  const sameWeekCat = [...withoutDup, newTx].filter((t) => {
    if (t.type !== newTx.type || t.categoryId !== newTx.categoryId) return false;
    const ts = new Date(t.date).getTime();
    return ts >= weekStart && ts < weekEnd;
  });

  const count = sameWeekCat.length;
  const total = sameWeekCat.reduce((sum, t) => sum + t.amount, 0);
  const shortName = getShortCategoryName(category).toLowerCase();

  if (count <= 1) {
    if (newTx.type === 'income') {
      return `First ${shortName} credit this week`;
    }
    return `First ${shortName} spend this week`;
  }

  const ord = getOrdinal(count);
  const formattedTotal = `₹${Math.round(total).toLocaleString('en-IN')}`;
  if (newTx.type === 'income') {
    return `${ord} ${shortName} credit this week · ${formattedTotal}`;
  }

  const isDeliveryMerchant = /swiggy|zomato|zepto|blinkit|instamart|eatsure|dominos/i.test(
    newTx.title
  );
  const nounMap: Record<string, string> = {
    'cat-dining': isDeliveryMerchant ? 'delivery' : 'food spend',
    'cat-groceries': 'grocery run',
    'cat-commute': 'ride',
    'cat-utilities': 'bill payment',
    'cat-shopping': 'shopping buy',
    'cat-social': 'social outing',
    'cat-subscriptions': 'subscription',
    'cat-health': 'health spend',
    'cat-housing': 'housing payment',
  };
  const noun = nounMap[newTx.categoryId] ?? `${shortName} spend`;
  return `${ord} ${noun} this week · ${formattedTotal}`;
}

export function getRecentMerchants(
  transactions: Transaction[],
  type: TransactionType,
  limit = 6
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));

  for (const tx of sorted) {
    if (tx.type !== type) continue;
    const name = tx.title.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= limit) break;
  }

  return out;
}

/**
 * Brief §Data model & logic:
 * Habit score (0–100) = 100 − round(60 × avoidable ÷ expenses + 25 × unplanned count ÷ expense count + 15 × over-budget categories ÷ categories with caps), clamped.
 */
export function computeBriefHabitScore(
  transactions: Transaction[],
  budgets: BudgetRule[],
  monthKey: string
): { score: number; prevScore: number; delta: number; hasPriorMonth: boolean } {
  const calcForMonth = (key: string): { score: number; hasExpenses: boolean } => {
    const expTxs = transactions.filter(
      (t) => t.type === 'expense' && getMonthKey(t.date) === key
    );
    if (expTxs.length === 0) {
      return { score: 100, hasExpenses: false };
    }
    const expenses = expTxs.reduce((sum, t) => sum + t.amount, 0);
    const avoidable = expTxs.reduce((sum, t) => sum + calculateAvoidableAmount(t), 0);
    const unplannedCount = expTxs.filter((t) => !t.isPlanned).length;

    const categoryCaps = budgets.filter((b) => b.categoryId !== 'overall' && b.monthlyCap > 0);
    let overBudgetCount = 0;
    if (categoryCaps.length > 0) {
      const catSpend = new Map<string, number>();
      for (const tx of expTxs) {
        catSpend.set(tx.categoryId, (catSpend.get(tx.categoryId) ?? 0) + tx.amount);
      }
      for (const rule of categoryCaps) {
        if ((catSpend.get(rule.categoryId) ?? 0) > rule.monthlyCap) {
          overBudgetCount += 1;
        }
      }
    }

    const avoidableTerm = expenses > 0 ? 60 * (avoidable / expenses) : 0;
    const unplannedTerm = 25 * (unplannedCount / expTxs.length);
    const budgetTerm = categoryCaps.length > 0 ? 15 * (overBudgetCount / categoryCaps.length) : 0;
    const raw = 100 - Math.round(avoidableTerm + unplannedTerm + budgetTerm);
    return {
      score: Math.max(0, Math.min(100, raw)),
      hasExpenses: true,
    };
  };

  const [yStr, mStr] = monthKey.split('-');
  const prevDate = new Date(Number(yStr), Number(mStr) - 2, 1);
  const prevKey = getMonthKey(prevDate);

  const curr = calcForMonth(monthKey);
  const prev = calcForMonth(prevKey);

  return {
    score: curr.score,
    prevScore: prev.score,
    delta: prev.hasExpenses ? curr.score - prev.score : 0,
    hasPriorMonth: prev.hasExpenses,
  };
}

/**
 * Brief: Worth-it queue = this week's expenses with worth-it unset and intent in
 * {convenience, optional, impulsive, social}, biggest first, max 5.
 */
export function getWorthItQueue(
  transactions: Transaction[],
  now = new Date(),
  limit = 5
): Transaction[] {
  const cutoff = now.getTime() - 7 * 86400000;
  const eligibleIntents = new Set<IntentType>(['convenience', 'optional', 'impulsive', 'social']);

  return transactions
    .filter((tx) => {
      if (tx.type !== 'expense' || tx.worthIt !== 'unset') return false;
      if (!eligibleIntents.has(tx.intent)) return false;
      const ts = new Date(tx.date).getTime();
      return ts >= cutoff && ts <= now.getTime() + 60000;
    })
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

/**
 * Builds Monday-to-Sunday bar heights [0 | 1 | 2] for a category over the last 7 days,
 * highlighting the target transaction's weekday.
 */
export function buildWeeklyCategoryBars(
  transactions: Transaction[],
  targetTx: Transaction,
  now = new Date()
): { bars: Array<0 | 1 | 2>; count: number; total: number } {
  const cutoff = now.getTime() - 7 * 86400000;
  const dayFlags = [0, 0, 0, 0, 0, 0, 0] as Array<0 | 1 | 2>;

  const targetDate = new Date(targetTx.date);
  const targetMonIdx = (targetDate.getDay() + 6) % 7;

  let count = 0;
  let total = 0;
  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.categoryId !== targetTx.categoryId) continue;
    const d = new Date(tx.date);
    const ts = d.getTime();
    if (ts >= cutoff && ts <= now.getTime() + 60000) {
      count += 1;
      total += tx.amount;
      const monIdx = (d.getDay() + 6) % 7;
      if (dayFlags[monIdx] === 0) dayFlags[monIdx] = 1;
    }
  }

  dayFlags[targetMonIdx] = 2;
  return { bars: dayFlags, count: Math.max(1, count), total: Math.max(targetTx.amount, total) };
}

export interface WorthItSessionItem {
  id: string;
  title: string;
  date: string;
  amount: number;
  categoryId: string;
  verdict: 'worth' | 'not' | 'neutral';
}

export function analyzeWorthItSummary(
  items: WorthItSessionItem[],
  categories: Category[]
): {
  skipTotal: number;
  notWorthCount: number;
  headlineSentence: string;
  actionCategoryId: string | null;
  actionButtonLabel: string;
} {
  const notWorth = items.filter((i) => i.verdict === 'not');
  const skipTotal = notWorth.reduce((sum, i) => sum + i.amount, 0);

  if (notWorth.length === 0) {
    return {
      skipTotal: 0,
      notWorthCount: 0,
      headlineSentence:
        items.length > 0
          ? `All ${items.length} felt worth it this week.`
          : 'No skipped spends this week.',
      actionCategoryId: null,
      actionButtonLabel: 'Review budgets',
    };
  }

  const bandCounts = new Map<string, number>();
  const catCounts = new Map<string, number>();

  for (const item of notWorth) {
    const hour = new Date(item.date).getHours();
    const band =
      hour >= 22 || hour < 5
        ? 'late-night'
        : hour < 12
          ? 'morning'
          : hour < 17
            ? 'afternoon'
            : 'evening';
    bandCounts.set(band, (bandCounts.get(band) ?? 0) + 1);
    catCounts.set(item.categoryId, (catCounts.get(item.categoryId) ?? 0) + 1);
  }

  const topBand = Array.from(bandCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'evening';
  const topCatId = Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const cat = categories.find((c) => c.id === topCatId);
  const shortCat = getShortCategoryName(cat).toLowerCase();

  const noun =
    topCatId === 'cat-dining'
      ? `${topBand} food orders`
      : topCatId === 'cat-shopping'
        ? `${topBand} shopping buys`
        : `${topBand} ${shortCat} spends`;

  const allSame =
    notWorth.length > 1 &&
    notWorth.every((i) => i.categoryId === topCatId);

  const headlineSentence =
    notWorth.length === 1
      ? `1 of ${items.length} wasn't worth it — a ${topBand} ${shortCat} spend.`
      : `${notWorth.length} of ${items.length} weren't worth it. ${
          allSame ? 'All' : 'Most'
        } were ${noun}.`;

  const actionLabelPattern =
    topCatId === 'cat-dining' && topBand === 'late-night'
      ? 'late-night food'
      : shortCat;

  return {
    skipTotal,
    notWorthCount: notWorth.length,
    headlineSentence,
    actionCategoryId: topCatId,
    actionButtonLabel: `Set ${actionLabelPattern} limit`,
  };
}

export interface MonthCompareBar {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  active: boolean;
}

export function buildMonthlyCompareSeries(
  transactions: Transaction[],
  anchorMonthKey: string,
  count: 6 | 12
): MonthCompareBar[] {
  const [yStr, mStr] = anchorMonthKey.split('-');
  const baseDate = new Date(Number(yStr), Number(mStr) - 1, 1);
  const out: MonthCompareBar[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - offset, 1);
    const key = getMonthKey(d);
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (getMonthKey(tx.date) !== key) continue;
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    out.push({
      monthKey: key,
      label: d.toLocaleDateString('en-IN', { month: 'short' }).slice(0, count === 12 ? 1 : 3),
      income,
      expense,
      active: key === anchorMonthKey,
    });
  }

  return out;
}


