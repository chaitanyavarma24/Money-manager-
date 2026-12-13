# IntentSpend v2 — Architecture

Goal: **track every rupee without typing.** Bank/UPI SMS come in, get parsed, de-duplicated,
categorised and stored on the phone. The user only reviews, tags intent, and settles debts.

Stack stays as is: React 19 + Vite + Tailwind 4, Capacitor 7 (Android), IndexedDB (`idb`), local-first.

## What we borrowed, and from where

| Idea | Taken from | Why |
|---|---|---|
| Per-bank parser registry (`BaseIndianBankParser` + small overrides per bank, factory picks by sender id) | PennyWise (`parser-core/BankParserFactory`) | One generic regex can't cover HDFC vs SBI vs ICICI layouts; per-bank overrides stay small and testable |
| Ingestion pipeline `RawInput → parse → dedup → categorise → store`, raw message kept and linked | Pckt (`lib/ingestion`) | Merges are explainable and reversible; re-parse when parser improves |
| Dedup scoring (same UPI ref = certain, last-4 match, time window, merchant overlap) | Pckt | Same payment arrives as bank SMS + UPI app SMS; hash-only dedup misses it |
| Self-transfer detection (debit from own a/c + equal credit to own a/c within 1h) | Pckt | Moving money between own accounts is not spend |
| Reject OTP / promo (`-P` DLT suffix) / failed / *scheduled* mandates ("will be deducted", "e-mandate") | allwin-antony/Expense_tracker, Pckt | Biggest source of fake transactions |
| Brand aliases for legal names (BUNDL → Swiggy, Eternal → Zomato) | Pckt | Banks print legal names, users think in brands |
| Learned merchant rules (user re-categorises once → remembered) | Pckt, PennyWise "smart rules" | Accuracy improves with use, no AI needed |
| Real-time alert on `SMS_RECEIVED` → "₹250 debited · HDFC — tap to review" | Pckt `SmsAlertReceiver` | Capture at the moment of spend = intent tagging actually happens |
| Parser version on every parsed row | Pckt | Upgrade parser → re-run on stored raw SMS |

Kept from the existing repo (already good, unique to us): **spending intent** (necessity → regrettable),
"Worth it?", avoidable amount, debts with direction, savings goals, QR pay, CSV/JSON backup.

## Modules

```
src/
  ingestion/
    sources/sms.ts            native SmsReader (inbox scan) + paste-in text
    filters.ts                OTP, promo, failed, scheduled-mandate, balance-only rejects
    parsers/
      base.ts                 BaseIndianBankParser: amount, type, VPA, last-4, ref/RRN, date, merchant
      hdfc.ts sbi.ts icici.ts axis.ts kotak.ts upiApps.ts   overrides only where layout differs
      registry.ts             sender id (VM-HDFCBK, AD-SBIINB…) → parser; fallback base @ low confidence
    dedup.ts                  scoring engine, auto-merge ≥0.75, "possible duplicate" 0.5–0.75
    selfTransfer.ts
    categorize.ts             learned rules → VPA/brand aliases → keyword lists → fallback
    pipeline.ts               runs all of the above, returns {created, merged, needsReview}
  data/                       existing storage.ts (IndexedDB) + new stores: rawMessages, merchantRules
  features/
    home/                     balance, +In / −Out, "free area" feed (see below)
    analysis/                 chart switcher (bar / pie / trend), days|months, category deltas
    debts/                    IN (owed to me, Remind) | OUT (I owe, due date), settle flow
    settings/                 accounts, categories, SMS sources, backup, theme
```

### Data model additions (non-breaking)

```ts
interface RawMessage { id; sender; body; receivedAt; parserVersion; status: 'parsed'|'ignored'|'merged'|'review'; transactionId?; reason? }
interface MerchantRule { id; match: string /* normalised merchant or VPA */; categoryId; intent? }
// Transaction gets: sourceIds: string[]; refNo?; confidence: number; isSelfTransfer?: boolean
// DebtEntry gets: lastRemindedAt?; reminderChannel?: 'whatsapp'|'sms'
```

Rules carried over from FinMate planning: **Transaction is the only owner of money movement**;
balances are computed, never stored; settling a debt creates a linked transaction.

## Screens (from the sketch)

1. **Home** — header (menu → settings/accounts), balance card, `+ New In` / `− New Out`.
   Free area = one scrolling feed, ordered by urgency:
   *Needs review* (parsed SMS waiting for confirm/intent) → *Due soon* (OUT debts, bills) →
   *Today* transactions. This answers "what should be displayed?" — things that need a tap.
2. **Analysis** — dropdown switches view: Bar (spend over days/months), Pie (category share,
   total in centre), Trend (category increase vs last month; only increases, per sketch).
   Every row has the category colour dot. Days | Months segmented toggle.
3. **Debt Manager** — IN | OUT tabs. IN rows have **Remind** (opens WhatsApp/SMS with prefilled
   text + UPI link). OUT rows show **due date**. Tap → detail sheet with history + **Settle**.

Bottom nav: Home · Analysis · Debts. Everything else lives under the hamburger.

## Privacy

No backend. SMS never leaves the phone. Gemini key (AI Studio) only used for optional features,
never for parsing.
