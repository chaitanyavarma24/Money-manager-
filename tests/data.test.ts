/**
 * Data tests: SMS queue (dedup, accounts from SMS, import + undo pieces),
 * loading old saved data, and restoring backups. Runs in Node with a tiny localStorage.
 */
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => (mem.has(k) ? (mem.get(k) as string) : null),
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const { buildQueue, smsStore, defaultSelected } = await import('../src/ingestion/index');
const { normalizeState } = await import('../src/services/storage');
const { readBackup } = await import('../src/services/backup');
const { createEmptyState } = await import('../src/data/seed');

let pass = 0;
const fails: string[] = [];
const check = (n: string, ok: boolean, d?: unknown) => (ok ? pass++ : fails.push(`${n}${d !== undefined ? ` -> ${JSON.stringify(d)}` : ''}`));

const T = Date.parse('2026-12-12T10:00:00+05:30');
const base = createEmptyState();
const raw = [
  { sender: 'VM-HDFCBK', body: 'Sent Rs.640.00\nFrom HDFC Bank A/C *4821\nTo SWIGGY\nOn 12/12/26\nRef 434512345678', timestamp: T },
  { sender: 'VM-HDFCBK', body: 'Sent Rs.640.00\nFrom HDFC Bank A/C *4821\nTo SWIGGY\nOn 12/12/26\nRef 434512345678', timestamp: T }, // exact duplicate
  { sender: 'VM-HDFCBK', body: 'Your OTP is 482913 for Rs 640', timestamp: T },
  { sender: 'VM-HDFCBK', body: 'Rs 45,000.00 credited to a/c XXXX4821 on 01-12-26 by NEFT SALARY ACME TECH PVT LTD. Avl bal Rs 52,000.00', timestamp: T - 86400000 },
  { sender: 'AD-AXISBK', body: 'INR 500.00 debited\nA/c no. XX1234\n12-12-26\nUPI/P2A/434512345682/KIRAN KUMAR', timestamp: T },
];
const r1 = buildQueue(raw, base);
check('dedup + OTP skipped', r1.added === 3, r1.added);
check('OTP counted as skipped', r1.skipped.otp === 1, r1.skipped);
const salary = r1.queue.find((q) => q.type === 'income');
check('salary categorised', salary?.categoryId === 'cat-salary', salary?.categoryId);
check('new HDFC account proposed from last 4', Boolean(r1.queue.find((q) => q.accountTail === '4821')?.newAccount), null);
check('same account proposed once (shared id)', new Set(r1.queue.filter((q) => q.accountTail === '4821').map((q) => q.accountId)).size === 1);
check('P2P person -> social', r1.queue.find((q) => q.merchant === 'Kiran Kumar')?.intent === 'social');
const r2 = buildQueue(raw, base);
check('second scan adds nothing', r2.added === 0, r2.added);

// manual duplicate: user already logged ₹640 today
const withManual = { ...base, transactions: [{ id: 'm1', type: 'expense', amount: 640, title: 'Swiggy', categoryId: 'cat-dining', accountId: 'acc-cash', date: new Date(T - 3600000).toISOString(), intent: 'convenience', isPlanned: false, worthIt: 'unset', notes: '', source: 'manual', status: 'done', createdAt: new Date(T).toISOString() }] } as never;
smsStore.clearAll();
const r3 = buildQueue(raw, withManual);
const dupe = r3.queue.find((q) => q.amount === 640);
check('manual duplicate flagged and unticked', Boolean(dupe?.duplicateOf) && !defaultSelected(dupe!), dupe?.duplicateOf);

// learned category wins next time
smsStore.clearAll();
smsStore.learn('swiggy', { categoryId: 'cat-groceries', intent: 'necessity', title: 'Swiggy Instamart' });
const r4 = buildQueue(raw, base);
const sw = r4.queue.find((q) => q.amount === 640);
check('merchant learning applied', sw?.categoryId === 'cat-groceries' && sw?.merchant === 'Swiggy Instamart', sw);

/* ---------------- Old data on upgrade ---------------- */
const old = {
  ...createEmptyState(),
  preferences: { ...createEmptyState().preferences, isSampleData: true },
  transactions: [
    { id: 'tx-cur-sal', type: 'income', amount: 1, title: 's', categoryId: 'c', accountId: 'acc-hdfc-bank', date: new Date(T).toISOString(), intent: 'planned', isPlanned: true, worthIt: 'unset', notes: '', source: 'manual', createdAt: '' },
    { id: 'real-1', type: 'expense', amount: 77, title: 'Mine', categoryId: 'cat-dining', accountId: 'acc-gpay-upi', date: new Date(T).toISOString(), intent: 'convenience', isPlanned: false, worthIt: 'unset', notes: '', source: 'manual', createdAt: '' },
  ],
  accounts: [
    { id: 'acc-hdfc-bank', name: 'HDFC', kind: 'bank', openingBalance: 0 },
    { id: 'acc-gpay-upi', name: 'GPay', kind: 'upi', openingBalance: 0 },
    { id: 'acc-cash', name: 'Cash', kind: 'cash', openingBalance: 0 },
  ],
  budgets: [
    { id: 'bud-overall', categoryId: 'overall', monthlyCap: 45000, warningPercent: 80 },
    { id: 'bud-dining', categoryId: 'cat-dining', monthlyCap: 3000, warningPercent: 80 },
  ],
} as never;
const up = normalizeState(old);
check('sample tx removed', !up.transactions.some((t) => t.id === 'tx-cur-sal'));
check('user tx kept', up.transactions.some((t) => t.id === 'real-1'));
check('account the user used kept', up.accounts.some((a) => a.id === 'acc-gpay-upi'));
check('unused sample account removed', !up.accounts.some((a) => a.id === 'acc-hdfc-bank'));
check('untouched sample budget removed', !up.budgets.some((b) => b.id === 'bud-overall'));
check('changed budget kept', up.budgets.some((b) => b.id === 'bud-dining' && b.monthlyCap === 3000));
check('no isSampleData left', !('isSampleData' in up.preferences));
check('categories present', up.categories.length > 5);

/* ---------------- Backup restore ---------------- */
const newFmt = new File([JSON.stringify({ app: 'intent', version: 1, exportedAt: '', data: up })], 'b.json');
const restored = await readBackup(newFmt);
check('restore new format', restored.transactions.length === up.transactions.length);
const oldFmt = new File([JSON.stringify(old)], 'old.json');
const restoredOld = await readBackup(oldFmt);
check('restore first-version backup (bare state)', restoredOld.transactions.some((t) => t.id === 'real-1'));
let threw = false;
try {
  await readBackup(new File(['{"hello":1}'], 'x.json'));
} catch {
  threw = true;
}
check('random JSON rejected', threw);

console.log(`${pass} passed, ${fails.length} failed`);
for (const f of fails) console.log(`  FAIL ${f}`);
process.exit(fails.length ? 1 : 0);
