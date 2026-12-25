/**
 * Logic tests for Intent. No browser needed.
 * Run: npm test   (TZ is pinned to Asia/Kolkata so month/day edges match Indian phones)
 */
import { parseSms, findSelfTransfers, extractAmount, extractBalance } from '../src/ingestion/parse';
import {
  accountBalance,
  advanceDueDate,
  buildPeople,
  daysUntil,
  goalPercent,
  personId,
  remaining,
} from '../src/app/domain';
import {
  appendKeypadToken,
  appendKeypadOperator,
  evaluateCalculatorExpression,
  leftThisMonth,
  computeBriefHabitScore,
  toLocalYmd,
} from '../src/utils/financeHelpers';
import { calculateAvoidableAmount, computeMonthlyAnalytics, getMonthKey } from '../src/utils/financeIntelligence';
import { isNewer } from '../src/services/updates';
import { createEmptyState } from '../src/data/seed';
import type { DebtEntry, IntentSpendStoreState, RecurringExpense, Transaction } from '../src/types/finance';

let pass = 0;
const fails: string[] = [];
function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) pass += 1;
  else fails.push(`${name}${detail !== undefined ? ` -> ${JSON.stringify(detail)}` : ''}`);
}
function eq(name: string, got: unknown, want: unknown) {
  check(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
}

const T = Date.parse('2026-12-12T10:00:00+05:30');

/* ---------------- SMS parsing ---------------- */
type Want = { type?: 'expense' | 'income'; amount?: number; merchant?: string; tail?: string; skip?: string | true; bal?: number };
const sms: Array<[string, string, Want]> = [
  ['VM-HDFCBK', 'Sent Rs.640.00\nFrom HDFC Bank A/C *4821\nTo SWIGGY\nOn 12/12/26\nRef 434512345678\nNot You?', { type: 'expense', amount: 640, merchant: 'Swiggy', tail: '4821' }],
  ['JD-HDFCBK', 'Rs.1450.00 spent on HDFC Bank Card x9034 at ZEPTO MARKETPLACE on 2026-12-12:12:30:11 Avl Lmt:Rs.88,550.', { type: 'expense', amount: 1450, merchant: 'Zepto', tail: '9034' }],
  ['VM-SBIUPI', 'Dear UPI user A/C X5123 debited by 299.0 on date 12Dec26 trf to Reliance Jio Refno 434512345679. -SBI', { type: 'expense', amount: 299, merchant: 'Jio', tail: '5123' }],
  ['VM-SBIUPI', 'Dear SBI UPI User, ur A/cX5123 credited by Rs12500 on 12Dec26 by (Ref no 434512345680)', { type: 'income', amount: 12500, tail: '5123' }],
  ['AX-ICICIT', 'ICICI Bank Acct XX821 debited for Rs 96.00 on 12-Dec-26; RAPIDO credited. UPI:434512345681.', { type: 'expense', amount: 96, merchant: 'Rapido', tail: '821' }],
  ['AX-ICICIT', 'INR 1,299.00 spent using ICICI Bank Card XX3413 on 12-Dec-26 on AMAZON PAY IN. Avl Limit: INR 1,20,000.00.', { type: 'expense', amount: 1299, merchant: 'Amazon', tail: '3413' }],
  ['AD-AXISBK', 'INR 500.00 debited\nA/c no. XX1234\n12-12-26, 10:11:12\nUPI/P2A/434512345682/KIRAN KUMAR\nNot you?', { type: 'expense', amount: 500, merchant: 'Kiran Kumar', tail: '1234' }],
  ['VK-KOTAKB', 'Sent Rs.250.00 from Kotak Bank AC X7788 to chaipoint@okhdfc on 12-12-26.UPI Ref 434512345683.', { type: 'expense', amount: 250, merchant: 'Chai Point', tail: '7788' }],
  ['VM-HDFCBK', 'Rs 45,000.00 credited to a/c XXXX4821 on 01-12-26 by NEFT SALARY ACME TECH PVT LTD', { type: 'income', amount: 45000, tail: '4821' }],
  ['VM-HDFCBK', 'Update! INR 2,000.00 deposited in HDFC Bank A/c XX4821 on 12-DEC-26 for UPI-RAHUL SHARMA-rahul@okicici. Avl bal INR 12,345.00', { type: 'income', amount: 2000, tail: '4821', bal: 12345 }],
  ['VM-SBIINB', 'Your A/C XXXXX5123 has a debit by transfer of Rs 1,00,000.00 on 10Dec26. Avl Bal Rs 2,34,567.50.', { type: 'expense', amount: 100000, bal: 234567.5 }],
  ['VM-HDFCBK', 'Rs.2000 withdrawn at ATM HDFC0001 from A/c XX4821 on 12-12-26. Avl Bal Rs.5,120', { type: 'expense', amount: 2000, tail: '4821', bal: 5120 }],
  ['VM-ICICIT', 'Dear Customer, Rs 349.00 has been refunded to your ICICI Bank Credit Card XX3413 from FLIPKART.', { type: 'income', amount: 349 }],
  ['VM-PAYTMB', 'Paid Rs.40 to Chai Wala from Paytm Payments Bank a/c XX9001. UPI Ref 434512345690', { type: 'expense', amount: 40, tail: '9001' }],
  ['VM-HDFCBK', 'Your OTP for txn of Rs 640 at SWIGGY is 482913. Do not share.', { skip: 'otp' }],
  ['VM-HDFCBK', 'Congratulations! You are eligible for a pre-approved personal loan of Rs 5,00,000. Apply now', { skip: true }],
  ['VM-SBICRD', 'Rs 199 will be debited on 15-12-26 towards Netflix mandate. -SBI Card', { skip: 'future' }],
  ['VM-ICICIT', 'Kiran Kumar has requested Rs 500 from you via UPI. Ignore if not you.', { skip: 'request' }],
  ['VM-HDFCBK', 'Transaction of Rs 300 at Rapido has been declined due to insufficient balance', { skip: true }],
  ['VM-AIRTEL', 'Recharge of Rs 299 successful for 98xxxxxx12. Validity 28 days', { skip: true }],
  ['VM-HDFCBK', 'Your credit card bill of Rs 12,450 is due on 20-12-26. Minimum due Rs 620.', { skip: true }],
];
for (const [sender, body, w] of sms) {
  const r = parseSms({ sender, body, timestamp: T });
  const tag = `sms "${body.slice(0, 38).replace(/\n/g, ' ')}"`;
  if (w.skip) {
    check(`${tag} skipped`, !r.ok && (w.skip === true || r.reason === w.skip), r);
    continue;
  }
  if (!r.ok) {
    check(`${tag} parsed`, false, r);
    continue;
  }
  if (w.type) eq(`${tag} type`, r.sms.type, w.type);
  if (w.amount) eq(`${tag} amount`, r.sms.amount, w.amount);
  if (w.merchant) eq(`${tag} merchant`, r.sms.merchant, w.merchant);
  if (w.tail) eq(`${tag} tail`, r.sms.accountTail, w.tail);
  if (w.bal !== undefined) eq(`${tag} balance`, r.sms.balanceAfter, w.bal);
}
eq('amount skips Avl Bal', extractAmount('Avl Bal Rs 9,999 after debit of Rs 100'), 100);
eq('balance parse', extractBalance('Avl Bal: INR 1,23,456.78'), 123456.78);

// same UPI ref = same hash (two apps sending the same payment)
const a1 = parseSms({ sender: 'VM-HDFCBK', body: 'Sent Rs.640.00\nFrom HDFC Bank A/C *4821\nTo SWIGGY\nRef 434512345678', timestamp: T });
const a2 = parseSms({ sender: 'VM-HDFCBK', body: 'Rs 640.00 debited from A/c XX4821 to swiggy@icici UPI Ref 434512345678', timestamp: T });
check('dedup by UPI ref', a1.ok && a2.ok && a1.sms.hash === a2.sms.hash);

// self transfer: debit in one account, credit in another, same amount, minutes apart
const d1 = parseSms({ sender: 'VM-HDFCBK', body: 'Rs 5,000.00 debited from A/c XX4821 to SELF. UPI Ref 111111111111', timestamp: T });
const c1 = parseSms({ sender: 'VM-SBIUPI', body: 'Dear SBI UPI User, ur A/cX5123 credited by Rs5000 on 12Dec26 (Ref no 222222222222)', timestamp: T + 120000 });
check('self transfer found', d1.ok && c1.ok && findSelfTransfers([d1.sms, c1.sms]).size === 2);

/* ---------------- Calculator keypad ---------------- */
eq('calc 120+80', evaluateCalculatorExpression('120+80').value, 200);
eq('calc precedence', evaluateCalculatorExpression('100+20×3').value, 160);
eq('calc trailing op', evaluateCalculatorExpression('250+').value, 250);
check('calc divide by zero invalid', !evaluateCalculatorExpression('10÷0').valid);
eq('calc decimals', evaluateCalculatorExpression('0.1+0.2').value, 0.3);
let expr = '';
for (const k of ['0', '0', '5']) expr = appendKeypadToken(expr, k);
check('no leading zeros', !expr.startsWith('00'), expr);
expr = '';
for (const k of ['1', '.', '2', '3', '4']) expr = appendKeypadToken(expr, k);
check('max 2 decimals', !/\.\d{3}/.test(expr), expr);
check('operator after operator replaces', !/[+−×÷]{2}/.test(appendKeypadOperator(appendKeypadOperator('5', '+'), '−')));

/* ---------------- Money math ---------------- */
function tx(p: Partial<Transaction>): Transaction {
  return {
    id: p.id ?? Math.random().toString(36).slice(2),
    type: 'expense',
    amount: 100,
    title: 'x',
    categoryId: 'cat-dining',
    accountId: 'acc-cash',
    date: new Date(T).toISOString(),
    intent: 'convenience',
    isPlanned: false,
    worthIt: 'unset',
    notes: '',
    source: 'manual',
    status: 'done',
    createdAt: new Date(T).toISOString(),
    ...p,
  } as Transaction;
}
const now = new Date(T);
const mk = getMonthKey(now);
const s0 = leftThisMonth(
  [tx({ type: 'income', amount: 50000 }), tx({ amount: 12000 }), tx({ amount: 999.5 }), tx({ amount: 500, date: '2026-11-30T10:00:00+05:30' })],
  [],
  mk,
  now
);
eq('left = income - spent (no budget)', s0.left, 50000 - 12999.5);
eq('days left in Dec from 12th', s0.daysLeft, 20);
const s1 = leftThisMonth([tx({ amount: 3000 })], [{ id: 'b', categoryId: 'overall', monthlyCap: 20000, warningPercent: 80 }], mk, now);
eq('left = cap - spent (budget)', s1.left, 17000);

// month edge: 00:30 IST on 1 Jan is still January in India
eq('month key IST edge', getMonthKey('2026-12-31T19:00:00Z'), '2027-01');

check('worth it NO makes it fully avoidable', calculateAvoidableAmount(tx({ amount: 400, worthIt: 'no' })) === 400);
check('worth it YES on convenience = 0 avoidable', calculateAvoidableAmount(tx({ amount: 400, worthIt: 'yes' })) === 0);
check('necessity is not avoidable', calculateAvoidableAmount(tx({ amount: 400, intent: 'necessity', isPlanned: true })) === 0);

const hs = computeBriefHabitScore([tx({ intent: 'necessity', isPlanned: true })], [], mk);
check('habit 100 when all planned needs', hs.score === 100, hs);

const an = computeMonthlyAnalytics(
  [tx({ amount: 300, categoryId: 'cat-dining' }), tx({ amount: 700, categoryId: 'cat-groceries' }), tx({ type: 'income', amount: 1000, categoryId: 'cat-salary' })],
  createEmptyState().categories,
  [],
  [],
  mk
);
eq('analytics expenses', an.expenses, 1000);
eq('category shares add to 100', an.categoryBreakdown.reduce((s, c) => s + c.sharePercent, 0), 100);

/* ---------------- Accounts ---------------- */
const st: IntentSpendStoreState = {
  ...createEmptyState(),
  accounts: [
    { id: 'a1', name: 'HDFC', kind: 'bank', openingBalance: 0, lastFourDigits: '4821', balanceAnchor: { amount: 10000, at: '2026-12-10T10:00:00+05:30', source: 'sms' } },
    { id: 'a2', name: 'SBI', kind: 'bank', openingBalance: 0 },
    { id: 'acc-cash', name: 'Cash', kind: 'cash', openingBalance: 0 },
  ],
  transactions: [
    tx({ accountId: 'a1', amount: 500, date: '2026-12-09T10:00:00+05:30' }), // before anchor: ignored
    tx({ accountId: 'a1', amount: 700, date: '2026-12-11T10:00:00+05:30' }),
    tx({ accountId: 'a1', type: 'income', amount: 2000, date: '2026-12-11T12:00:00+05:30' }),
    tx({ accountId: 'a1', amount: 999, status: 'pending_payment', date: '2026-12-11T13:00:00+05:30' }),
    tx({ accountId: 'a2', amount: 299 }),
  ],
};
eq('balance from SMS anchor', accountBalance(st, 'a1'), 11300);
eq('unknown balance is null, not minus', accountBalance(st, 'a2'), null);
eq('cash starts at 0', accountBalance(st, 'acc-cash'), 0);

/* ---------------- Bills ---------------- */
const bill = (d: string, cadence: RecurringExpense['cadence'] = 'monthly') =>
  ({ id: 'b', title: 'Rent', amount: 1, type: 'expense', categoryId: 'c', accountId: 'a', intent: 'necessity', isPlanned: true, cadence, nextDueDate: d, remindDaysBefore: 2, isActive: true }) as RecurringExpense;
eq('monthly from 31 Jan -> 28 Feb', advanceDueDate(bill('2027-01-31')), '2027-02-28');
eq('monthly from 31 Mar -> 30 Apr', advanceDueDate(bill('2027-03-31')), '2027-04-30');
eq('monthly from 15 Dec -> 15 Jan', advanceDueDate(bill('2026-12-15')), '2027-01-15');
eq('month-end anchor returns to 31', advanceDueDate({ ...bill('2027-02-28'), dayOfMonth: 31 }), '2027-03-31');
eq('weekly', advanceDueDate(bill('2026-12-28', 'weekly')), '2027-01-04');
eq('yearly from 29 Feb', advanceDueDate(bill('2028-02-29', 'yearly')), '2029-02-28');
eq('days until tomorrow', daysUntil(toLocalYmd(new Date(T + 86400000)), now), 1);

/* ---------------- People ---------------- */
const debt = (p: Partial<DebtEntry>): DebtEntry =>
  ({ id: Math.random().toString(36), direction: 'owed_to_me', personName: 'Kiran', title: 't', totalAmount: 100, paidAmount: 0, status: 'open', createdAt: new Date(T).toISOString(), ...p }) as DebtEntry;
const ppl = buildPeople({
  ...createEmptyState(),
  debts: [
    debt({ personName: 'Kiran Kumar', totalAmount: 400 }),
    debt({ personName: ' kiran  kumar ', totalAmount: 100, paidAmount: 40 }),
    debt({ personName: 'Kiran Kumar', direction: 'i_owe', totalAmount: 50 }),
    debt({ personName: 'Sai', direction: 'i_owe', totalAmount: 350 }),
    debt({ personName: 'Rahul', totalAmount: 260, status: 'settled', paidAmount: 260 }),
  ],
});
const kiran = ppl.find((p) => p.id === personId('Kiran Kumar'));
eq('same person despite spacing/case', ppl.filter((p) => p.name.toLowerCase().includes('kiran')).length, 1);
eq('net = owed - owing - paid', kiran?.net, 400 + 60 - 50);
eq('settled person net 0', ppl.find((p) => p.id === 'rahul')?.net, 0);
eq('remaining', remaining(debt({ totalAmount: 100, paidAmount: 130 })), 0);
eq('goal percent capped', goalPercent({ targetAmount: 100, savedAmount: 250 } as never), 100);

/* ---------------- Updates ---------------- */
check('1.0.12 newer than 1.0.9', isNewer('1.0.12', '1.0.9'));
check('v1.0.9 not newer than 1.0.12', !isNewer('v1.0.9', '1.0.12'));
check('same not newer', !isNewer('1.0.12', '1.0.12'));

// UPI links: merchant QR fields survive, signed QRs are untouched
{
  const { buildUpiPaymentUri, parseUpiQrPayload } = await import('../src/services/androidBridge');
  const qr = 'upi://pay?pa=shop@ybl&pn=Ravi%20Stores&mc=5411&tr=TXN123&tn=Order&mode=02';
  const p = parseUpiQrPayload(qr);
  check('qr parsed with link', p.valid && p.uri === qr, p);
  const out = new URL(buildUpiPaymentUri({ pa: 'shop@ybl', pn: 'Ravi', am: 250, tn: 'Intent: Necessity', base: p.uri }));
  check('merchant mc/tr kept', out.searchParams.get('mc') === '5411' && out.searchParams.get('tr') === 'TXN123', out.href);
  check('merchant tn kept, amount added', out.searchParams.get('tn') === 'Order' && out.searchParams.get('am') === '250.00', out.href);
  const signed = 'upi://pay?pa=shop@ybl&am=99.00&sign=abc&tr=X';
  const s2 = new URL(buildUpiPaymentUri({ pa: 'shop@ybl', am: 500, tn: 'x', base: signed }));
  check('signed QR amount untouched', s2.searchParams.get('am') === '99.00' && !s2.searchParams.get('tn'), s2.href);
  check('bare UPI id parses', parseUpiQrPayload('kiran.k@okaxis').valid);
  check('junk does not parse', !parseUpiQrPayload('https://evil.com/?pa=a@b').valid);
}

// Contacts: newest saved number wins
{
  const { personPhone } = await import('../src/app/domain');
  const e = (phone: string | undefined, at: string) => ({ id: at, direction: 'owed_to_me' as const, personName: 'Kiran', phone, title: '', totalAmount: 1, paidAmount: 0, status: 'open' as const, notes: '', createdAt: at });
  check('person phone: newest number', personPhone([e('9000000001', '2026-01-01'), e('9000000002', '2026-02-01'), e(undefined, '2026-03-01')]) === '9000000002');
  check('person phone: none saved', personPhone([e(undefined, '2026-01-01')]) === undefined);
}

console.log(`${pass} passed, ${fails.length} failed`);
for (const f of fails) console.log(`  FAIL ${f}`);
process.exit(fails.length ? 1 : 0);
