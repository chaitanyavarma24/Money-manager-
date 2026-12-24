/**
 * Bank SMS → structured payment. Pure functions, no I/O, so they can be unit-tested
 * against real message formats from Indian banks (HDFC, SBI, ICICI, Axis, Kotak, card alerts).
 *
 * Pipeline: filter → parse → (later) dedup → self-transfer → categorize → queue.
 */

export interface RawSms {
  id?: string;
  sender?: string;
  body: string;
  /** epoch millis from the phone, used when the body has no date */
  timestamp?: number;
}

export interface ParsedSms {
  hash: string;
  type: 'expense' | 'income';
  amount: number;
  merchant: string;
  /** Lowercase key used for merchant learning */
  merchantKey: string;
  vpa?: string;
  /** Last 3-4 digits of the account or card, if present */
  accountTail?: string;
  isCard: boolean;
  bank?: string;
  upiRef?: string;
  /** Bank balance after this payment, when the SMS says it ("Avl Bal Rs 12,345") */
  balanceAfter?: number;
  dateIso: string;
  sender?: string;
  body: string;
}

export type SkipReason = 'otp' | 'promo' | 'future' | 'request' | 'failed' | 'not-money';

export type ParseResult = { ok: true; sms: ParsedSms } | { ok: false; reason: SkipReason };

const BANKS: Array<[RegExp, string]> = [
  [/hdfc/i, 'HDFC'],
  [/\bsbi|sbiupi|sbiinb|state bank/i, 'SBI'],
  [/icici/i, 'ICICI'],
  [/axis/i, 'Axis'],
  [/kotak|kbank/i, 'Kotak'],
  [/\bpnb|punjab national/i, 'PNB'],
  [/canara|cnrb/i, 'Canara'],
  [/union bank|unionb/i, 'Union'],
  [/\bbob\b|bank of baroda|barbnk/i, 'BOB'],
  [/indusind|indbnk/i, 'IndusInd'],
  [/\byes ?bank|yesbnk/i, 'Yes Bank'],
  [/idfc/i, 'IDFC First'],
  [/federal|fedbnk/i, 'Federal'],
  [/paytm ?payments|paytmb/i, 'Paytm Bank'],
  [/airtel payments|airbnk/i, 'Airtel Bank'],
  [/\bau ?bank|aubank/i, 'AU'],
];

/** Nice display names for common merchants and VPA handles. */
const BRANDS: Array<[RegExp, string]> = [
  [/swiggy/i, 'Swiggy'],
  [/zomato/i, 'Zomato'],
  [/zepto/i, 'Zepto'],
  [/blinkit|grofers/i, 'Blinkit'],
  [/instamart/i, 'Instamart'],
  [/bigbasket|bbnow/i, 'BigBasket'],
  [/dmart|avenue super/i, 'DMart'],
  [/amazon ?pay|amazon/i, 'Amazon'],
  [/flipkart/i, 'Flipkart'],
  [/myntra/i, 'Myntra'],
  [/meesho/i, 'Meesho'],
  [/ajio/i, 'Ajio'],
  [/rapido/i, 'Rapido'],
  [/\buber/i, 'Uber'],
  [/\bola(cabs)?\b|ani technologies/i, 'Ola'],
  [/irctc/i, 'IRCTC'],
  [/reliance ?jio|\bjio/i, 'Jio'],
  [/airtel/i, 'Airtel'],
  [/vodafone|\bvi\b/i, 'Vi'],
  [/netflix/i, 'Netflix'],
  [/spotify/i, 'Spotify'],
  [/hotstar|jiocinema|jiohotstar/i, 'JioHotstar'],
  [/youtube|google ?play|google ?one/i, 'Google'],
  [/apple/i, 'Apple'],
  [/bookmyshow|bigtree/i, 'BookMyShow'],
  [/pharmeasy/i, 'PharmEasy'],
  [/apollo/i, 'Apollo'],
  [/\b1mg|tata 1mg/i, 'Tata 1mg'],
  [/starbucks/i, 'Starbucks'],
  [/domino/i, "Domino's"],
  [/mcdonald/i, "McDonald's"],
  [/\bkfc/i, 'KFC'],
  [/chai ?point/i, 'Chai Point'],
  [/fastag|nhai/i, 'FASTag'],
  [/indian ?oil|iocl/i, 'Indian Oil'],
  [/hpcl|hindustan petroleum/i, 'HP Petrol'],
  [/bpcl|bharat petroleum/i, 'BPCL'],
  [/\bcred\b|cred club/i, 'CRED'],
  [/zerodha/i, 'Zerodha'],
  [/groww/i, 'Groww'],
];

const OTP = /\b(otp|one[- ]time password|verification code|passcode|cvv)\b/i;
const PROMO =
  /\b(pre-?approved|apply now|offer|cashback up to|win|congratulations|limited period|eligible for|upgrade your|click here to|personal loan of|credit limit of|emi on|get up to|lucky)\b/i;
const FUTURE = /\b(will be (debited|deducted|charged)|is due|due on|due date|payment due|minimum (amount )?due|auto-?debit .{0,20}scheduled|mandate .{0,30}(created|registered|set up)|reminder)\b/i;
const REQUEST = /\b(has requested|requested (money|rs|inr|₹)|collect request|is requesting|request of)\b/i;
const FAILED = /\b(failed|declined|unsuccessful|could not be|reversal of failed|has been blocked|insufficient)\b/i;

const DEBIT = /\b(debited|debit(ed)? by|spent|paid|sent|withdrawn|purchase|charged|deducted|txn of|transferred|payment of|dr\.?)\b/i;
const CREDIT = /\b(credited|received|deposited|refund(ed)?|cashback|reversed|cr\.?)\b/i;

const AMOUNT_RE = /(?:rs\.?|inr|₹)\s*:?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi;

function djb2(str: string): string {
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h) ^ str.charCodeAt(i);
  return (h >>> 0).toString(36);
}

/** Amount of the transaction, skipping balances and limits. */
export function extractAmount(text: string): number | null {
  AMOUNT_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = AMOUNT_RE.exec(text))) {
    const before = text.slice(Math.max(0, m.index - 16), m.index).toLowerCase();
    if (/(bal|balance|limit|avl|available|outstanding|total due)[^a-z]*$/.test(before)) continue;
    const n = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(n) && n > 0) return Math.round(n * 100) / 100;
  }
  // SBI style "debited by 299.0" / "credited by 12500" without a currency word
  const bare = text.match(/\b(?:debited|credited)\s+(?:by|for|with)\s+([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  if (bare) {
    const n = Number(bare[1].replace(/,/g, ''));
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function detectType(text: string): 'expense' | 'income' | null {
  const lower = text.toLowerCase();
  // "Rs X debited ... ; MERCHANT credited" (ICICI) is a debit for us.
  const debitAt = lower.search(DEBIT);
  const creditAt = lower.search(CREDIT);
  if (debitAt === -1 && creditAt === -1) return null;
  if (debitAt === -1) return 'income';
  if (creditAt === -1) return 'expense';
  // "Your a/c X is debited for Rs 220 and credited to a/c Y" (IOB, BOB): the debit is ours.
  const ownDebit = lower.search(/\b(your|ur)?\s*a\/?c\b[^;\n]{0,45}?\b(is |has been |was )?debited\b/);
  if (ownDebit !== -1 && ownDebit < creditAt) return 'expense';
  // "credited to your a/c" with "debited from" elsewhere: the first verb near "your a/c" wins.
  if (/(credited to (your|ur|a\/c|ac|acct))|(your .{0,20}credited)|(ur a\/c.{0,10}credited)/i.test(text)) {
    if (!/debited from (your|ur|a\/c)/i.test(text)) return 'income';
  }
  return debitAt <= creditAt ? 'expense' : 'income';
}

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

export function extractDate(text: string, fallback?: number): string {
  const make = (y: number, mo: number, d: number) => {
    if (y < 100) y += 2000;
    const dt = new Date(y, mo, d, 12, 0, 0);
    if (Number.isNaN(dt.getTime()) || mo < 0 || mo > 11 || d < 1 || d > 31) return null;
    // A bank SMS is never from the future; keep the phone time when the body date looks wrong.
    if (fallback && Math.abs(dt.getTime() - fallback) > 45 * 86_400_000) return null;
    if (fallback) {
      const t = new Date(fallback);
      if (t.getFullYear() === dt.getFullYear() && t.getMonth() === dt.getMonth() && t.getDate() === dt.getDate()) {
        return t.toISOString();
      }
    }
    return dt.toISOString();
  };
  let m = text.match(/\b(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const r = make(+m[1], +m[2] - 1, +m[3]);
    if (r) return r;
  }
  m = text.match(/\b(\d{1,2})[-/ ]?([A-Za-z]{3})[a-z]*[-/ ]?(\d{2,4})\b/);
  if (m && MONTHS[m[2].toLowerCase()] !== undefined) {
    const r = make(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
    if (r) return r;
  }
  m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m) {
    const r = make(+m[3], +m[2] - 1, +m[1]);
    if (r) return r;
  }
  return new Date(fallback ?? Date.now()).toISOString();
}

function extractTail(text: string): { tail?: string; isCard: boolean } {
  const card =
    text.match(/\bcard\b[^0-9]{0,24}?(?:x+|\*+|ending(?: with)?|no\.?)\s*-?\s*(\d{3,4})\b/i) ??
    text.match(/\bcard\s+(\d{4})\b/i);
  if (card) return { tail: card[1], isCard: true };
  const acc = text.match(/\b(?:a\/c|ac|acct|account)(?=[\s.:xX*-])\.?\s*(?:no\.?)?\s*:?\s*[x*X]*\s*-?(\d{3,4})\b/i);
  if (acc) return { tail: acc[1], isCard: false };
  const loose = text.match(/(?:\b|\d)[xX*]{2,}(\d{3,4})\b/);
  if (loose) return { tail: loose[1], isCard: /credit card|card/i.test(text) };
  return { isCard: /credit card|debit card/i.test(text) };
}

function bankOf(text: string, sender?: string): string | undefined {
  // Sender ID is the strongest signal; VPAs like okhdfc/okicici say nothing about the bank.
  if (sender) for (const [re, name] of BANKS) if (re.test(sender)) return name;
  const body = text.replace(/\S+@\S+/g, ' ');
  for (const [re, name] of BANKS) if (re.test(body)) return name;
  return undefined;
}

function tidy(raw: string): string {
  let s = raw
    .replace(/\b(upi|imps|neft|rtgs|ref(no)?|txn|on|via|vpa|info|ac|a\/c|mr|mrs|ms)\b.*$/i, (m, _w, _r, offset: number) =>
      offset === 0 ? m : ''
    )
    .replace(/[^A-Za-z0-9 &.'-]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  s = s.replace(/^(to|at|from|by|for|towards)\s+/i, '').replace(/[.\s-]+$/, '');
  if (s.length > 28) s = s.slice(0, 28).replace(/\s+\S*$/, '');
  return s
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\b(Pvt|Ltd|Limited|Private|India|In|Llp)\b\.?/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function brandOf(hay: string): string | undefined {
  for (const [re, name] of BRANDS) if (re.test(hay)) return name;
  return undefined;
}

export function extractMerchant(text: string, type: 'expense' | 'income'): { merchant: string; vpa?: string } {
  const vpaM = text.match(/\b([a-zA-Z0-9][a-zA-Z0-9._-]{1,}@[a-zA-Z][a-zA-Z0-9]{1,})\b/);
  const vpa = vpaM && !/@(gmail|yahoo|outlook|hotmail)\./i.test(vpaM[0]) ? vpaM[1].toLowerCase() : undefined;

  if (type === 'expense' && /\b(withdrawn at|atm withdrawal|cash withdrawal|withdrawn from atm|atm\b.{0,30}withdrawn)\b|withdrawn at .{0,20}atm/i.test(text)) {
    return { merchant: 'ATM withdrawal', vpa };
  }
  const salaryish = text.match(/linked to mobile [0-9x*]+-([A-Za-z][A-Za-z .&]{1,30}?)\s*\(/i);
  if (type === 'income' && salaryish) {
    return { merchant: brandOf(salaryish[1]) ?? tidy(salaryish[1]), vpa };
  }

  const patterns: RegExp[] =
    type === 'expense'
      ? [
          /\n\s*to\s+([^\n]{2,40})/i, // HDFC multi-line "To SWIGGY"
          /\btrf to\s+(.{2,40}?)\s+ref/i, // SBI
          /;\s*(.{2,40}?)\s+credited/i, // ICICI "; RAPIDO credited"
          /\bupi\/p2[am]\/\d+\/([^/\n]{2,40})/i, // Axis
          /\bat\s+(.{2,40}?)(?=\s+on\b|\s+via\b|\.\s|\.$|\s+ref|\s+avl|,|$)/i,
          /\bspent .{0,40}?\bon\s+([A-Z][A-Z0-9 &.'-]{2,40}?)(?=\.\s|\.$|\s+avl|$)/,
          /\bto\s+(?!your|ur|a\/c|ac\b)(.{2,40}?)(?=\s+on\b|\s+via\b|\.\s|\.$|\s+ref|\s+upi|,|$)/i,
          /\bfor\s+(?!rs|inr|₹)([A-Za-z].{1,40}?)(?=\s+on\b|\s+via\b|\.\s|\.$|\s+ref|,|$)/i,
        ]
      : [
          /\bupi\/p2[am]\/\d+\/([^/\n]{2,40})/i,
          /\bupi-([A-Za-z][A-Za-z .]{1,40}?)-/i,
          /\bfrom\s+(?!your|ur|a\/c|ac\b)(.{2,40}?)(?=\s+on\b|\s+via\b|\.\s|\.$|\s+ref|\s+upi|\(|,|$)/i,
          /\bby\s+(?:neft|imps|rtgs|upi)?[\s/-]*(?!rs|inr|₹|\(|\d)([A-Za-z].{1,40}?)(?=\s+on\b|\.\s|\.$|\s+ref|\(|,|$)/i,
        ];

  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    let raw = m[1].trim().replace(/^vpa[\s:-]+/i, '');
    // Bank boilerplate ("Fwd this SMS to 92640... to block", "call 1800...") is never the payee
    if (/^\+?\d{6,}|\b(block|call|fwd|forward|dispute|report|customer care|helpline|not you|if not)\b/i.test(raw)) continue;
    if (raw.includes('@')) raw = raw.split('@')[0].replace(/[._-]+/g, ' ');
    const brand = brandOf(raw);
    if (brand) return { merchant: brand, vpa };
    const clean = tidy(raw);
    if (clean.length >= 2 && !/^\d+$/.test(clean) && !/^(your|bank|account|card|a c\b.*)$/i.test(clean)) {
      return { merchant: clean, vpa };
    }
  }
  const brand = brandOf(text);
  if (brand) return { merchant: brand, vpa };
  if (vpa) return { merchant: tidy(vpa.split('@')[0].replace(/[._-]+/g, ' ')) || vpa, vpa };
  return { merchant: type === 'income' ? 'Money received' : 'Payment', vpa };
}

export function extractBalance(text: string): number | undefined {
  const m = text.match(
    /\b(?:avl\.?|avail(?:able)?\.?|a\/c|clear|total)?\s*bal(?:ance)?\.?\s*(?:is|:|-)?\s*(?:rs\.?|inr|₹)\s*:?\s*(-?[0-9][0-9,]*(?:\.[0-9]{1,2})?)/i
  );
  if (!m) return undefined;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

export function parseSms(raw: RawSms): ParseResult {
  const body = raw.body.replace(/\r/g, '').trim();
  if (body.length < 15) return { ok: false, reason: 'not-money' };
  if (OTP.test(body)) return { ok: false, reason: 'otp' };
  if (REQUEST.test(body)) return { ok: false, reason: 'request' };
  if (FAILED.test(body)) return { ok: false, reason: 'failed' };
  if (FUTURE.test(body) && !/\b(debited|credited|spent|sent)\b/i.test(body.replace(FUTURE, ''))) {
    return { ok: false, reason: 'future' };
  }
  const type = detectType(body);
  const amount = extractAmount(body);
  if (!type || !amount) return { ok: false, reason: PROMO.test(body) ? 'promo' : 'not-money' };
  if (PROMO.test(body) && !/\b(debited|credited|spent|sent)\b/i.test(body)) return { ok: false, reason: 'promo' };

  const { merchant, vpa } = extractMerchant(body, type);
  const { tail, isCard } = extractTail(body);
  const ref = body.match(/\b(?:upi(?: ref(?:erence)?)?|ref(?:no| no)?\.?|rrn|txn id)[\s:#.no-]*([0-9]{9,14})\b/i)?.[1]
    ?? body.match(/\bupi\/p2[am]\/(\d{9,14})/i)?.[1];
  const dateIso = extractDate(body, raw.timestamp);
  const merchantKey = (vpa ?? merchant).toLowerCase().replace(/\s+/g, ' ').trim();
  // Same UPI ref = same payment, even when two apps both send an SMS.
  const hash = `sms-${ref ? `ref${ref}` : djb2(`${type}|${amount}|${tail ?? ''}|${dateIso.slice(0, 13)}|${merchantKey}`)}`;

  return {
    ok: true,
    sms: {
      hash,
      type,
      amount,
      merchant,
      merchantKey,
      vpa,
      accountTail: tail,
      isCard,
      bank: bankOf(body, raw.sender),
      upiRef: ref,
      balanceAfter: isCard ? undefined : extractBalance(body),
      dateIso,
      sender: raw.sender,
      body,
    },
  };
}

/**
 * Money moving between the user's own accounts shows up as a debit in one and a
 * credit in another for the same amount within minutes. Returns hashes of both legs.
 */
export function findSelfTransfers(items: ParsedSms[], ownName?: string): Set<string> {
  const out = new Set<string>();
  const debits = items.filter((i) => i.type === 'expense');
  const credits = items.filter((i) => i.type === 'income');
  for (const d of debits) {
    const t = new Date(d.dateIso).getTime();
    const match = credits.find(
      (c) =>
        !out.has(c.hash) &&
        c.amount === d.amount &&
        c.accountTail !== d.accountTail &&
        Math.abs(new Date(c.dateIso).getTime() - t) <= 15 * 60_000
    );
    if (match) {
      out.add(d.hash);
      out.add(match.hash);
    }
  }
  if (ownName) {
    const first = ownName.trim().split(/\s+/)[0]?.toLowerCase();
    if (first && first.length >= 3) {
      for (const i of items) if (i.merchant.toLowerCase().includes(first) && i.type === 'expense') out.add(i.hash);
    }
  }
  return out;
}
