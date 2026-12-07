import type {
  Category,
  IntentType,
  PaymentAccount,
  Transaction,
  TransactionType,
} from '../types/finance';

export interface ParsedSmsCandidate {
  id: string;
  rawText: string;
  smsHash: string;
  sender?: string;
  type: TransactionType;
  amount: number;
  title: string;
  categoryId: string;
  accountId: string;
  date: string;
  intent: IntentType;
  isPlanned: boolean;
  upiVpa?: string;
  selected: boolean;
}

export const SAMPLE_BANK_SMS_BATCH = `Rs.640.00 debited from HDFC Bank a/c **4821 on 07-12-26 to VPA swiggy@okaxis via UPI (Ref 4329108821).
Dear Customer, INR 1,450.00 spent on ICICI Credit Card XX9034 at ZEPTO MARKETPLACE on 06-12-26.
Your SBI a/c credited with Rs.12,500.00 by UPI/41928311 from RAJESH KUMAR.
Rs.2,399.00 debited via PhonePe UPI for AMAZON PAY INDIA on 05-12-26.`;

function hashSms(str: string): string {
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 33) ^ str.charCodeAt(i);
  }
  return `sms-${(h >>> 0).toString(36)}`;
}

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function extractAmount(text: string): number | null {
  const match = text.match(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  if (!match) return null;
  const numeric = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

function detectTransactionType(text: string): TransactionType | null {
  const lower = text.toLowerCase();
  if (
    /otp|one time password|verification code|declined|failed|due date reminder|minimum due|apply now|loan offer/i.test(
      lower
    )
  ) {
    return null;
  }
  const hasDebit = /\b(debited|spent|paid|withdrawn|sent|purchase|charged|txn of|deducted)\b/i.test(
    lower
  );
  const hasCredit = /\b(credited|received|deposited|refund|cashback|reversed)\b/i.test(lower);

  if (hasDebit && !hasCredit) return 'expense';
  if (hasCredit && !hasDebit) return 'income';
  if (hasDebit) return 'expense';
  if (hasCredit) return 'income';
  return null;
}

function extractDateIso(text: string, fallbackTimestamp?: number): string {
  // Match DD-MM-YY, DD/MM/YYYY, DD-MM-YYYY
  const dmy = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    const d = new Date(year, month, day, 12, 0, 0);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  if (fallbackTimestamp && Number.isFinite(fallbackTimestamp)) {
    return new Date(fallbackTimestamp).toISOString();
  }
  return new Date().toISOString();
}

function extractMerchantAndVpa(text: string, type: TransactionType): { title: string; upiVpa?: string } {
  const vpaMatch = text.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9]+)/);
  const upiVpa = vpaMatch ? vpaMatch[1].toLowerCase() : undefined;

  const patterns = [
    /(?:to vpa|vpa)\s+([a-zA-Z0-9._@-]+)/i,
    /\b(?:at|to|for|towards)\s+([A-Za-z0-9][A-Za-z0-9 &._'-]{2,34}?)(?=\s+(?:on|via|ref|upi|avl|bal|\(|$))/i,
    /\bfrom\s+([A-Za-z0-9][A-Za-z0-9 &._'-]{2,34}?)(?=\s+(?:on|via|ref|upi|\(|$))/i,
  ];

  for (const pat of patterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      let raw = m[1].trim();
      if (raw.includes('@')) {
        raw = raw.split('@')[0].replace(/[._-]+/g, ' ');
      }
      if (raw.length >= 2) {
        return { title: toTitleCase(raw), upiVpa };
      }
    }
  }

  if (upiVpa) {
    const handle = upiVpa.split('@')[0].replace(/[._-]+/g, ' ');
    return { title: toTitleCase(handle), upiVpa };
  }

  return {
    title: type === 'income' ? 'Bank / UPI Credit' : 'UPI / Card Payment',
    upiVpa,
  };
}

function matchAccount(text: string, accounts: PaymentAccount[]): string {
  const lower = text.toLowerCase();
  for (const acc of accounts) {
    if (acc.lastFourDigits && lower.includes(acc.lastFourDigits.toLowerCase())) {
      return acc.id;
    }
  }
  if (lower.includes('gpay') || lower.includes('google pay') || lower.includes('okhdfc')) {
    const found = accounts.find((a) => a.name.toLowerCase().includes('gpay') || a.kind === 'upi');
    if (found) return found.id;
  }
  if (lower.includes('phonepe') || lower.includes('@ybl')) {
    const found = accounts.find((a) => a.name.toLowerCase().includes('phonepe') || a.kind === 'upi');
    if (found) return found.id;
  }
  if (lower.includes('credit card') || lower.includes('card xx') || lower.includes('icici')) {
    const found = accounts.find((a) => a.kind === 'card');
    if (found) return found.id;
  }
  if (lower.includes('upi') || lower.includes('vpa')) {
    const found = accounts.find((a) => a.kind === 'upi');
    if (found) return found.id;
  }
  if (lower.includes('a/c') || lower.includes('hdfc') || lower.includes('sbi') || lower.includes('neft')) {
    const found = accounts.find((a) => a.kind === 'bank');
    if (found) return found.id;
  }
  return accounts[0]?.id ?? '';
}

function inferCategoryAndIntent(
  title: string,
  rawText: string,
  type: TransactionType,
  categories: Category[]
): { categoryId: string; intent: IntentType; isPlanned: boolean } {
  const hay = `${title} ${rawText}`.toLowerCase();

  if (type === 'income') {
    if (/salary|payroll/i.test(hay)) {
      const cat = categories.find((c) => c.id === 'cat-salary') ?? categories.find((c) => c.type === 'income');
      return { categoryId: cat?.id ?? 'cat-salary', intent: 'planned', isPlanned: true };
    }
    if (/cashback|refund|reward/i.test(hay)) {
      const cat = categories.find((c) => c.id === 'cat-cashback') ?? categories.find((c) => c.type === 'income');
      return { categoryId: cat?.id ?? 'cat-cashback', intent: 'planned', isPlanned: true };
    }
    const cat = categories.find((c) => c.id === 'cat-freelance') ?? categories.find((c) => c.type === 'income');
    return { categoryId: cat?.id ?? 'cat-salary', intent: 'planned', isPlanned: true };
  }

  const rules: Array<{ test: RegExp; catId: string; intent: IntentType; planned: boolean }> = [
    {
      test: /swiggy|zomato|eatsure|dominos|pizza|kfc|mcdonald|starbucks|cafe|chai|biryani|zepto|blinkit|instamart/i,
      catId: 'cat-dining',
      intent: 'convenience',
      planned: false,
    },
    {
      test: /dmart|bigbasket|reliance smart|grocery|supermarket|vegetables|milk|mother dairy/i,
      catId: 'cat-groceries',
      intent: 'necessity',
      planned: true,
    },
    {
      test: /bescom|electricity|airtel|jio|vi |vodafone|broadband|fiber|water bill|gas|fastag/i,
      catId: 'cat-utilities',
      intent: 'necessity',
      planned: true,
    },
    {
      test: /uber|ola|rapido|metro|irctc|petrol|diesel|shell|hpcl|bpcl|fuel/i,
      catId: 'cat-commute',
      intent: 'necessity',
      planned: true,
    },
    {
      test: /apollo|pharmeasy|1mg|medplus|hospital|clinic|pharmacy|medical/i,
      catId: 'cat-health',
      intent: 'necessity',
      planned: true,
    },
    {
      test: /netflix|spotify|youtube|prime|hotstar|icloud|apple\.com|google one/i,
      catId: 'cat-subscriptions',
      intent: 'optional',
      planned: true,
    },
    {
      test: /amazon|flipkart|myntra|ajio|nykaa|meesho|croma|decathlon/i,
      catId: 'cat-shopping',
      intent: 'optional',
      planned: false,
    },
    {
      test: /rent|landlord|nobroker|housing/i,
      catId: 'cat-housing',
      intent: 'necessity',
      planned: true,
    },
  ];

  for (const r of rules) {
    if (r.test.test(hay)) {
      const exists = categories.find((c) => c.id === r.catId);
      if (exists) {
        return { categoryId: exists.id, intent: r.intent, isPlanned: r.planned };
      }
    }
  }

  const fallback = categories.find((c) => c.type === 'expense');
  return {
    categoryId: fallback?.id ?? 'cat-groceries',
    intent: 'planned',
    isPlanned: true,
  };
}

export function parseSmsMessageList(
  messages: Array<{ body: string; sender?: string; timestamp?: number }>,
  categories: Category[],
  accounts: PaymentAccount[],
  existingTransactions: Transaction[]
): ParsedSmsCandidate[] {
  const existingHashes = new Set(
    existingTransactions.map((t) => t.smsHash).filter((h): h is string => Boolean(h))
  );

  const candidates: ParsedSmsCandidate[] = [];
  const seenInBatch = new Set<string>();

  for (let idx = 0; idx < messages.length; idx += 1) {
    const rawText = messages[idx].body.trim();
    if (rawText.length < 12) continue;

    const amount = extractAmount(rawText);
    const type = detectTransactionType(rawText);
    if (!amount || !type) continue;

    const smsHash = hashSms(rawText.toLowerCase());
    if (existingHashes.has(smsHash) || seenInBatch.has(smsHash)) continue;
    seenInBatch.add(smsHash);

    const { title, upiVpa } = extractMerchantAndVpa(rawText, type);
    const accountId = matchAccount(rawText, accounts);
    const { categoryId, intent, isPlanned } = inferCategoryAndIntent(
      title,
      rawText,
      type,
      categories
    );
    const date = extractDateIso(rawText, messages[idx].timestamp);

    candidates.push({
      id: `sms-cand-${idx}-${smsHash}`,
      rawText,
      smsHash,
      sender: messages[idx].sender,
      type,
      amount,
      title,
      categoryId,
      accountId,
      date,
      intent,
      isPlanned,
      upiVpa,
      selected: true,
    });
  }

  return candidates;
}

export function parseRawSmsBlock(
  rawBlock: string,
  categories: Category[],
  accounts: PaymentAccount[],
  existingTransactions: Transaction[]
): ParsedSmsCandidate[] {
  // Split by blank lines or newline-separated SMS alerts
  const chunks = rawBlock
    .split(/\n{2,}|(?=\b(?:Rs\.?|INR|₹|Dear Customer|Your .*a\/c)\b)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  return parseSmsMessageList(
    chunks.map((body) => ({ body })),
    categories,
    accounts,
    existingTransactions
  );
}
