import { INTENT_META, INTENT_ORDER } from '../data/defaults';
import type {
  BudgetRule,
  Category,
  IntentType,
  PaymentAccount,
  PaymentKind,
  RecurringExpense,
  Transaction,
} from '../types/finance';

export function formatINR(amount: number, opts?: { compact?: boolean; signed?: boolean }): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : opts?.signed && amount > 0 ? '+' : '';

  if (opts?.compact) {
    if (abs >= 10000000) {
      return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
    }
    if (abs >= 100000) {
      return `${sign}₹${(abs / 100000).toFixed(2)}L`;
    }
    if (abs >= 1000) {
      return `${sign}₹${(abs / 1000).toFixed(1)}k`;
    }
  }

  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: Number.isInteger(abs) ? 0 : 2,
  }).format(abs);

  return `${sign}₹${formatted}`;
}

export function getMonthKey(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr) - 1;
  const d = new Date(y, m - 1, 1);
  return getMonthKey(d);
}

export function formatMonthLabel(monthKey: string, short = false): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return d.toLocaleDateString('en-IN', {
    month: short ? 'short' : 'long',
    year: short ? '2-digit' : 'numeric',
  });
}

export function calculateAvoidableAmount(tx: Transaction): number {
  if (tx.type !== 'expense') return 0;
  if (typeof tx.avoidableAmount === 'number' && tx.avoidableAmount >= 0) {
    return Math.min(tx.amount, tx.avoidableAmount);
  }
  if (tx.worthIt === 'no') {
    return tx.amount;
  }
  if (tx.worthIt === 'yes' && tx.intent !== 'impulsive' && tx.intent !== 'regrettable') {
    return 0;
  }
  const baseRatio = INTENT_META[tx.intent]?.avoidableRatio ?? 0;
  const unplannedBoost = !tx.isPlanned && baseRatio > 0 && baseRatio < 1 ? 0.15 : 0;
  return Math.round(tx.amount * Math.min(1, baseRatio + unplannedBoost));
}

export function computeTotalBalances(
  accounts: PaymentAccount[],
  transactions: Transaction[]
): {
  totalBalance: number;
  accountBalances: Array<PaymentAccount & { currentBalance: number }>;
} {
  const balanceMap = new Map<string, number>();
  for (const acc of accounts) {
    balanceMap.set(acc.id, acc.openingBalance);
  }
  for (const tx of transactions) {
    const prev = balanceMap.get(tx.accountId) ?? 0;
    const delta = tx.type === 'income' ? tx.amount : -tx.amount;
    balanceMap.set(tx.accountId, prev + delta);
  }
  const accountBalances = accounts.map((acc) => ({
    ...acc,
    currentBalance: balanceMap.get(acc.id) ?? acc.openingBalance,
  }));
  const totalBalance = accountBalances.reduce((sum, a) => sum + a.currentBalance, 0);
  return { totalBalance, accountBalances };
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  colorHex: string;
  iconKey: string;
  amount: number;
  avoidable: number;
  count: number;
  sharePercent: number;
}

export interface IntentBreakdownItem {
  intent: IntentType;
  label: string;
  shortLabel: string;
  badgeColor: string;
  amount: number;
  avoidable: number;
  count: number;
  sharePercent: number;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
  avoidable: number;
  disciplineScore: number;
}

export interface BudgetProgressItem {
  rule: BudgetRule;
  label: string;
  colorHex: string;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: 'safe' | 'warning' | 'exceeded';
  dailySafeAllowance: number;
}

export interface MonthlyAnalytics {
  monthKey: string;
  income: number;
  expenses: number;
  netSavings: number;
  savingsRate: number;
  avoidableSpend: number;
  potentialSavings: number;
  plannedSpend: number;
  unplannedSpend: number;
  unplannedPercent: number;
  worthItCounts: { yes: number; neutral: number; no: number; unset: number };
  disciplineScore: number;
  prevDisciplineScore: number;
  disciplineDelta: number;
  expenseDeltaPercent: number | null;
  prevMonthExpenses: number;
  prevMonthAvoidable: number;
  categoryBreakdown: CategoryBreakdownItem[];
  intentBreakdown: IntentBreakdownItem[];
  paymentBreakdown: Array<{ kind: PaymentKind; amount: number; count: number; sharePercent: number }>;
  monthlyTrend: MonthlyTrendPoint[];
  budgetProgress: BudgetProgressItem[];
}

function computeDisciplineScore(
  income: number,
  expenses: number,
  avoidable: number,
  plannedSpend: number
): number {
  if (expenses === 0) return income > 0 ? 92 : 75;
  const necessityRatio = Math.max(0, 1 - avoidable / expenses); // 0..1
  const plannedRatio = plannedSpend / expenses; // 0..1
  const savingsRatio = income > 0 ? Math.max(0, Math.min(0.4, (income - expenses) / income)) / 0.4 : 0.3;
  const raw = necessityRatio * 45 + plannedRatio * 30 + savingsRatio * 25;
  return Math.max(10, Math.min(99, Math.round(raw)));
}

export function computeMonthlyAnalytics(
  transactions: Transaction[],
  categories: Category[],
  accounts: PaymentAccount[],
  budgets: BudgetRule[],
  monthKey: string
): MonthlyAnalytics {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const monthTxs = transactions.filter((t) => getMonthKey(t.date) === monthKey);
  const prevKey = getPreviousMonthKey(monthKey);
  const prevTxs = transactions.filter((t) => getMonthKey(t.date) === prevKey);

  const income = monthTxs
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const expenseTxs = monthTxs.filter((t) => t.type === 'expense');
  const expenses = expenseTxs.reduce((sum, t) => sum + t.amount, 0);
  const netSavings = income - expenses;
  const savingsRate = income > 0 ? Math.round((netSavings / income) * 100) : 0;

  let avoidableSpend = 0;
  let plannedSpend = 0;
  let unplannedSpend = 0;
  const worthItCounts = { yes: 0, neutral: 0, no: 0, unset: 0 };

  const catTotals = new Map<string, { amount: number; avoidable: number; count: number }>();
  const intentTotals = new Map<IntentType, { amount: number; avoidable: number; count: number }>();
  const payTotals = new Map<PaymentKind, { amount: number; count: number }>();

  for (const tx of expenseTxs) {
    const avoidable = calculateAvoidableAmount(tx);
    avoidableSpend += avoidable;
    if (tx.isPlanned) plannedSpend += tx.amount;
    else unplannedSpend += tx.amount;

    worthItCounts[tx.worthIt] += 1;

    const cPrev = catTotals.get(tx.categoryId) ?? { amount: 0, avoidable: 0, count: 0 };
    catTotals.set(tx.categoryId, {
      amount: cPrev.amount + tx.amount,
      avoidable: cPrev.avoidable + avoidable,
      count: cPrev.count + 1,
    });

    const iPrev = intentTotals.get(tx.intent) ?? { amount: 0, avoidable: 0, count: 0 };
    intentTotals.set(tx.intent, {
      amount: iPrev.amount + tx.amount,
      avoidable: iPrev.avoidable + avoidable,
      count: iPrev.count + 1,
    });

    const acc = accountMap.get(tx.accountId);
    const kind: PaymentKind = acc?.kind ?? 'upi';
    const pPrev = payTotals.get(kind) ?? { amount: 0, count: 0 };
    payTotals.set(kind, {
      amount: pPrev.amount + tx.amount,
      count: pPrev.count + 1,
    });
  }

  const prevIncome = prevTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const prevExpenseTxs = prevTxs.filter((t) => t.type === 'expense');
  const prevMonthExpenses = prevExpenseTxs.reduce((s, t) => s + t.amount, 0);
  const prevMonthAvoidable = prevExpenseTxs.reduce((s, t) => s + calculateAvoidableAmount(t), 0);
  const prevPlannedSpend = prevExpenseTxs.filter((t) => t.isPlanned).reduce((s, t) => s + t.amount, 0);

  const disciplineScore = computeDisciplineScore(income, expenses, avoidableSpend, plannedSpend);
  const prevDisciplineScore = computeDisciplineScore(
    prevIncome,
    prevMonthExpenses,
    prevMonthAvoidable,
    prevPlannedSpend
  );

  const expenseDeltaPercent =
    prevMonthExpenses > 0
      ? Math.round(((expenses - prevMonthExpenses) / prevMonthExpenses) * 100)
      : null;

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(catTotals.entries())
    .map(([categoryId, data]) => {
      const cat = categoryMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? 'Other',
        colorHex: cat?.colorHex ?? '#64748B',
        iconKey: cat?.iconKey ?? 'wallet',
        amount: data.amount,
        avoidable: data.avoidable,
        count: data.count,
        sharePercent: expenses > 0 ? Math.round((data.amount / expenses) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const intentBreakdown: IntentBreakdownItem[] = INTENT_ORDER.map((intent) => {
    const data = intentTotals.get(intent) ?? { amount: 0, avoidable: 0, count: 0 };
    const meta = INTENT_META[intent];
    return {
      intent,
      label: meta.label,
      shortLabel: meta.shortLabel,
      badgeColor: meta.badgeColor,
      amount: data.amount,
      avoidable: data.avoidable,
      count: data.count,
      sharePercent: expenses > 0 ? Math.round((data.amount / expenses) * 100) : 0,
    };
  }).filter((item) => item.amount > 0);

  const paymentBreakdown = (['upi', 'bank', 'card', 'cash'] as PaymentKind[])
    .map((kind) => {
      const data = payTotals.get(kind) ?? { amount: 0, count: 0 };
      return {
        kind,
        amount: data.amount,
        count: data.count,
        sharePercent: expenses > 0 ? Math.round((data.amount / expenses) * 100) : 0,
      };
    })
    .filter((p) => p.amount > 0);

  // 4-month trailing trend ending at selected monthKey
  const [yStr, mStr] = monthKey.split('-');
  const baseDate = new Date(Number(yStr), Number(mStr) - 1, 1);
  const monthlyTrend: MonthlyTrendPoint[] = [];
  for (let offset = 3; offset >= 0; offset -= 1) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - offset, 1);
    const key = getMonthKey(d);
    const txs = transactions.filter((t) => getMonthKey(t.date) === key);
    const mInc = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const mExpTxs = txs.filter((t) => t.type === 'expense');
    const mExp = mExpTxs.reduce((s, t) => s + t.amount, 0);
    const mAvoid = mExpTxs.reduce((s, t) => s + calculateAvoidableAmount(t), 0);
    const mPlanned = mExpTxs.filter((t) => t.isPlanned).reduce((s, t) => s + t.amount, 0);
    monthlyTrend.push({
      monthKey: key,
      label: d.toLocaleDateString('en-IN', { month: 'short' }),
      income: mInc,
      expense: mExp,
      savings: Math.max(0, mInc - mExp),
      avoidable: mAvoid,
      disciplineScore: computeDisciplineScore(mInc, mExp, mAvoid, mPlanned),
    });
  }

  const daysInMonth = new Date(Number(yStr), Number(mStr), 0).getDate();
  const today = new Date();
  const isCurrentMonth = getMonthKey(today) === monthKey;
  const remainingDays = isCurrentMonth ? Math.max(1, daysInMonth - today.getDate() + 1) : daysInMonth;

  const budgetProgress: BudgetProgressItem[] = budgets.map((rule) => {
    const spent =
      rule.categoryId === 'overall'
        ? expenses
        : catTotals.get(rule.categoryId)?.amount ?? 0;
    const cat = categoryMap.get(rule.categoryId);
    const percentUsed = rule.monthlyCap > 0 ? Math.round((spent / rule.monthlyCap) * 100) : 0;
    const remaining = rule.monthlyCap - spent;
    const status: BudgetProgressItem['status'] =
      percentUsed >= 100 ? 'exceeded' : percentUsed >= rule.warningPercent ? 'warning' : 'safe';

    return {
      rule,
      label: rule.categoryId === 'overall' ? 'Overall Monthly Budget' : cat?.name ?? 'Category',
      colorHex: rule.categoryId === 'overall' ? '#0D9488' : cat?.colorHex ?? '#0D9488',
      spent,
      remaining,
      percentUsed,
      status,
      dailySafeAllowance: remaining > 0 ? Math.round(remaining / remainingDays) : 0,
    };
  });

  return {
    monthKey,
    income,
    expenses,
    netSavings,
    savingsRate,
    avoidableSpend,
    potentialSavings: netSavings + avoidableSpend,
    plannedSpend,
    unplannedSpend,
    unplannedPercent: expenses > 0 ? Math.round((unplannedSpend / expenses) * 100) : 0,
    worthItCounts,
    disciplineScore,
    prevDisciplineScore,
    disciplineDelta: prevMonthExpenses > 0 ? disciplineScore - prevDisciplineScore : 0,
    expenseDeltaPercent,
    prevMonthExpenses,
    prevMonthAvoidable,
    categoryBreakdown,
    intentBreakdown,
    paymentBreakdown,
    monthlyTrend,
    budgetProgress,
  };
}

export interface DiagnosticAnswer {
  id: string;
  question: string;
  headlineMetric: string;
  answer: string;
  tone: 'positive' | 'neutral' | 'caution' | 'danger';
}

export function generateSevenDiagnosticAnswers(
  analytics: MonthlyAnalytics,
  recurring: RecurringExpense[]
): DiagnosticAnswer[] {
  const topCat = analytics.categoryBreakdown[0];
  const secondCat = analytics.categoryBreakdown[1];
  const activeRecurring = recurring.filter((r) => r.isActive && r.type === 'expense');
  const recurringMonthlyTotal = activeRecurring.reduce((sum, r) => {
    if (r.cadence === 'weekly') return sum + r.amount * 4;
    if (r.cadence === 'yearly') return sum + Math.round(r.amount / 12);
    return sum + r.amount;
  }, 0);

  const avoidableShare =
    analytics.expenses > 0
      ? Math.round((analytics.avoidableSpend / analytics.expenses) * 100)
      : 0;

  const topIntent = [...analytics.intentBreakdown].sort((a, b) => b.amount - a.amount)[0];

  return [
    {
      id: 'q-where',
      question: 'Where is my money going?',
      headlineMetric: formatINR(analytics.expenses),
      answer: topCat
        ? `${topCat.name} leads at ${formatINR(topCat.amount)} (${topCat.sharePercent}%)${
            secondCat ? `, followed by ${secondCat.name} at ${formatINR(secondCat.amount)}` : ''
          }.`
        : 'Log expenses this month to see where your money flows.',
      tone: 'neutral',
    },
    {
      id: 'q-income-drain',
      question: 'Which categories consume most of my income?',
      headlineMetric:
        analytics.income > 0 && topCat
          ? `${Math.round((topCat.amount / analytics.income) * 100)}% of income`
          : topCat
            ? `${topCat.sharePercent}% of spend`
            : '0%',
      answer: topCat
        ? `${topCat.name} absorbs the largest share${
            analytics.income > 0
              ? ` (${Math.round((topCat.amount / analytics.income) * 100)}% of your ${formatINR(analytics.income)} monthly inflow)`
              : ''
          }.`
        : 'Add monthly income and expenses to benchmark category load.',
      tone: topCat && analytics.income > 0 && topCat.amount / analytics.income > 0.35 ? 'caution' : 'neutral',
    },
    {
      id: 'q-unnecessary',
      question: 'How much did I spend unnecessarily?',
      headlineMetric: formatINR(analytics.avoidableSpend),
      answer:
        analytics.avoidableSpend > 0
          ? `${avoidableShare}% of your spending came from convenience, impulsive, social, or regrettable buys${
              topIntent ? ` (largest driver: ${topIntent.label})` : ''
            }.`
          : 'Zero unnecessary or impulsive spending recorded this month.',
      tone: avoidableShare >= 25 ? 'danger' : avoidableShare >= 12 ? 'caution' : 'positive',
    },
    {
      id: 'q-mom',
      question: 'Am I spending more than last month?',
      headlineMetric:
        analytics.expenseDeltaPercent === null
          ? 'No prior data'
          : `${analytics.expenseDeltaPercent > 0 ? '+' : ''}${analytics.expenseDeltaPercent}% vs last month`,
      answer:
        analytics.expenseDeltaPercent === null
          ? 'Need at least two months of transactions to compare spend velocity.'
          : analytics.expenseDeltaPercent <= 0
            ? `You spent ${formatINR(analytics.prevMonthExpenses - analytics.expenses)} less than last month (${formatINR(analytics.prevMonthExpenses)}).`
            : `Spending is up by ${formatINR(analytics.expenses - analytics.prevMonthExpenses)} compared to last month.`,
      tone:
        analytics.expenseDeltaPercent === null
          ? 'neutral'
          : analytics.expenseDeltaPercent <= 0
            ? 'positive'
            : 'caution',
    },
    {
      id: 'q-could-save',
      question: 'How much could I have saved?',
      headlineMetric: formatINR(analytics.potentialSavings),
      answer: `Actual net savings is ${formatINR(analytics.netSavings)}. Eliminating avoidable outflows would have lifted monthly savings by ${formatINR(analytics.avoidableSpend)}.`,
      tone: analytics.avoidableSpend > 0 ? 'caution' : 'positive',
    },
    {
      id: 'q-recurring',
      question: 'What are my recurring expenses?',
      headlineMetric: `${formatINR(recurringMonthlyTotal)} / mo`,
      answer:
        activeRecurring.length > 0
          ? `${activeRecurring.length} active commitments (${activeRecurring
              .slice(0, 3)
              .map((r) => r.title)
              .join(', ')}${activeRecurring.length > 3 ? '...' : ''}).`
          : 'No recurring bills scheduled yet.',
      tone: 'neutral',
    },
    {
      id: 'q-habits',
      question: 'Am I improving my financial habits?',
      headlineMetric: `${analytics.disciplineScore}/100 Habit Score`,
      answer:
        analytics.prevMonthExpenses > 0
          ? analytics.disciplineDelta >= 0
            ? `Yes — up +${analytics.disciplineDelta} points from last month (${analytics.prevDisciplineScore}), with avoidable spend ${
                analytics.avoidableSpend <= analytics.prevMonthAvoidable ? 'down' : 'up'
              } vs prior month.`
            : `Down ${analytics.disciplineDelta} points from last month (${analytics.prevDisciplineScore}). Trim unplanned buys to recover.`
          : `${100 - analytics.unplannedPercent}% of your expenses were planned ahead.`,
      tone: analytics.disciplineDelta >= 0 ? 'positive' : 'caution',
    },
  ];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildTransactionsCsv(
  transactions: Transaction[],
  categories: Category[],
  accounts: PaymentAccount[]
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(accounts.map((a) => [a.id, `${a.name} (${a.kind.toUpperCase()})`]));

  const headers = [
    'Date',
    'Type',
    'Title',
    'Amount (INR)',
    'Category',
    'Account',
    'Intent',
    'Planned',
    'Worth It',
    'Avoidable (INR)',
    'Notes',
  ];

  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) => [
      tx.date.slice(0, 10),
      tx.type,
      tx.title,
      tx.amount,
      catMap.get(tx.categoryId) ?? 'Other',
      accMap.get(tx.accountId) ?? 'Account',
      INTENT_META[tx.intent]?.label ?? tx.intent,
      tx.isPlanned ? 'Planned' : 'Unplanned',
      tx.worthIt,
      calculateAvoidableAmount(tx),
      tx.notes,
    ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function getAvailableMonths(transactions: Transaction[]): string[] {
  const set = new Set<string>([getMonthKey(new Date())]);
  for (const tx of transactions) {
    set.add(getMonthKey(tx.date));
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function advanceDueDate(currentYmd: string, cadence: RecurringExpense['cadence']): string {
  const d = new Date(`${currentYmd}T00:00:00`);
  if (cadence === 'weekly') d.setDate(d.getDate() + 7);
  else if (cadence === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}
