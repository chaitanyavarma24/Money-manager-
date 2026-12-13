# Intent: build brief for Google AI Studio

Dec 13, 2026 · @Tejavardhan

This brief turns the approved Intent design into a working Android app inside the existing repo, chaitanyavarma24/Money-manager-. It covers the UI and the full development: data model, SMS pipeline, native Android work, motion, and a build order with prompts to paste into Google AI Studio.

## How to use this brief in AI Studio

Work in AI Studio Build mode on the existing project. Give it this brief one milestone at a time (section 9), never the whole app in one prompt.

**Attach to the AI Studio chat before the first prompt:**

1. The clickable prototype HTML (`Intent prototype`, artifact link: https://claude.ai/artifact/P96CuQ9eCuinMcurHbhSZM). It is the visual source of truth: every colour, size, radius and animation in it is intended.
2. The 19 screen renders (`Intent v13 - full app 19 screens.png`).
3. The app icon (`Intent icon A.png`, 1024 × 1024).
4. This brief.

**Rules to repeat at the top of every prompt:**

- Keep the stack: React 19, Vite, Tailwind 4, Capacitor 7, IndexedDB via `idb`, `motion` for animation. Add no new UI library.
- Everything stays on the device. No server, no analytics, no Gemini calls with user data.
- Match the prototype pixel for pixel. When this brief and the prototype disagree, the prototype wins on looks and this brief wins on logic.
- Change only the files the milestone names. Keep existing data in IndexedDB loading after every change (migrate, never wipe).
- Every swipe control must need a real drag past its threshold. A tap on it only nudges it; it never confirms.
- Run `npm run lint` and `npm run build` before saying a milestone is done.

## Product and audit

Intent logs every rupee from bank SMS and asks one question the other apps skip: why did you spend it. The redesign keeps every feature the current app has, moves them into four tabs, and adds the pieces that make the habit stick.

**Principles**

- One question per screen. Home answers "how is this month going"; Insights answers "why"; Wallet answers "where is my money"; People answers "who owes whom".
- Logging is faster than thinking about it: SMS does most of it, the keypad does the rest in one swipe.
- Colour means something. Yellow, mint and blue belong to accounts, categories and intents; everything else is charcoal, white and grey.
- Private by default: data stays on the phone, SMS are parsed on the phone.

**Audit of the current repo (main, commit 320cc2a)**

| Area | Today | Change |
| --- | --- | --- |
| Navigation | 5 tabs: Overview, Ledger, Intent Lab, Plans, Settings | 4 tabs: People, Home, Insights, Wallet. Ledger opens from Home, Settings from the avatar |
| SMS | Manual scan of last 30 days through `SmsReaderPlugin` | Add a live `SMS_RECEIVED` receiver, a review queue, merchant learning, dedup by UPI reference |
| SMS permission | Asked when the user taps Parse SMS | Asked once on first launch as the system dialog over Home; no onboarding screen |
| Logging | Long form sheet | Calculator keypad sheet, intent chips, swipe right to log, full-screen yellow confirmation |
| Worth-it | Buttons per row in Intent Lab | Swipe card deck with weekly context, then a summary with one action |
| Debts | Name as text on each entry | People screen with avatars, totals per person, WhatsApp remind with a UPI link |
| Budgets | Inside Plans | Own screen from Home; "safe to spend today" figure |
| Goals, bills | Inside Plans | Wallet tabs Accounts, Goals, Bills |
| App icon | Capacitor default | New icon (section 4) |
| Theme | System, light, dark | Dark-top / white-sheet design only for v1; theme toggle removed |

**Added**

- Live SMS capture with a notification: "₹640 to Swiggy · tag it".
- Undo toast for delete, import and settle.
- Month wrap card on Profile ("Mostly convenience") with Share.
- Weekly worth-it nudge every Sunday 8 pm.
- Bill reminders a day before the due date; auto-log when a matching SMS arrives.
- Duplicate detection across SMS and manual entries.

**Improved**

- Planned versus unplanned is inferred from the intent chip (Necessity and Planned mean planned), so the separate toggle goes.
- Seven diagnostic questions shrink to the three most useful, shown as cards in Insights.
- Payment mix moves to the Wallet account cards (spent this month per account).

**Cut for v1**

- Light theme and the theme toggle.
- Desktop sidebar layout (the app is Android-first).
- Load sample data in Settings (kept only behind Advanced, for testing).
- Custom GitHub releases URL in Settings (moved to Advanced).

## Navigation and screen map

Four tabs sit in a floating black pill nav; everything else opens on top of them as a pushed screen (slides from the right) or a sheet (slides up). The app opens on Home.

| Screen | Kind | Opens from | Holds these current features |
| --- | --- | --- | --- |
| Home | Tab | Launch | Left this month, Log / Scan & Pay / SMS launchers, spent capsule, recent transactions, upcoming bill row, sample-data banner |
| Ledger | Sheet | Home sheet dragged up, or "Transactions" | Search, filters (month or all, type, mode, intent), summary bar, CSV export |
| Transaction detail | Push | Any transaction row | Edit, delete with undo, split, intent, worth-it, note, original SMS |
| Log | Sheet | Home "Log" | Expense or income, keypad with + − × ÷, quick chips, merchant, account, category, intent, split |
| Logged | Full screen | Log or Pay swipe | Confirmation in intent colour, nudge line |
| Scan & Pay camera | Sheet | Home "Scan & Pay" | Live QR scan (jsQR), upload QR, enter UPI ID |
| Pay | Sheet | Camera after a QR is read | Amount, account, intent check with pause warning, split, launch UPI app |
| SMS review | Sheet | Home "SMS" or notification | Device scan, paste, batch review, per-row category and intent, import |
| Insights | Tab | Nav | Month switcher, donut, why you spent, habit score, could have saved, compare months, three questions |
| Budgets | Push | Home spent capsule, Insights | Safe to spend today, caps per category, warning percent |
| Worth it | Push | Insights "Rate", Sunday notification | Swipe deck of unrated spends |
| Worth-it summary | Push | End of deck | Total you would skip, verdict list, one action |
| Wallet: Accounts | Tab | Nav | Account cards with balances, add account |
| Wallet: Goals | Tab segment | Wallet | IPO reserve, planned buys, savings vaults, mark saved |
| Wallet: Bills | Tab segment | Wallet | Recurring bills, paid, pause, next due |
| People | Tab | Nav | Person grid with net owed, they owe / I owe list, remind |
| Add split | Sheet | People "Split", Log, Transaction detail | People, equal / custom / 50%, due date, WhatsApp reminder, log my share |
| Profile | Push | Home avatar | Identity, month wrap stats, share, settings list |
| Settings | Push | Profile gear | Accounts, categories and default intents, SMS reading, savings goal, backup and restore, start fresh, app version and APK update, Advanced |

Settings and person detail are not in the renders yet; build them from the Profile list rows and the People list rows.

## Design system

Charcoal top, white bottom sheet, solid glossy colour only on cards. Put these in `src/index.css` as CSS variables and Tailwind theme tokens; components use tokens, never raw hex.

**Colour**

| Token | Hex | Use |
| --- | --- | --- |
| `--bg` | #1B1B1D | Screen background, top area |
| `--card` | #2A2A2C | Dark capsules, dark pills, deck cards |
| `--card-2` | #3A3A3E | Chips on dark, back cards |
| `--sheet` | #FFFFFF | Bottom sheets |
| `--soft` | #F2F2F4 | Segmented tracks, icon circles on white |
| `--ink` | #111113 | Text on white, black buttons, nav |
| `--grey` | #8E8E93 | Labels on dark |
| `--grey-2` | #A0A0A5 | Secondary text on white |
| `--yellow` | #FCF147 | Primary card, success screen, worth-it, Convenience |
| `--mint` | #37FFC4 | Second card, Necessity and Planned, positive change |
| `--blue` | #26ABF0 | Third card, income dot, Social |
| `--coral` | #FF6B57 | Impulsive and Regrettable dots only |
| `--danger` | #E5484D | Over-budget bar only |
| `--positive` | #1FA846 | Income amounts on white |

Intent dots: Necessity and Planned mint, Convenience and Optional yellow, Social blue, Impulsive and Regrettable coral.

**Type**

Inter (variable, optical size on), loaded from the APK's assets, not a CDN. Four sizes per screen at most.

| Role | Size / weight | Tracking |
| --- | --- | --- |
| Hero amount | 52–72 px / 600–700 | −2.5 px |
| Decimals beside a hero amount | half the amount size / 600, colour `--grey-2` | −0.5 px |
| Screen title | 36 px / 600 | −0.8 px |
| Section title | 19–20 px / 600 | −0.3 px |
| Row title | 17 px / 500 | 0 |
| Label and sub-text | 13.5–15 px / 500 | 0 |

**Shape and space**

- Screen side margin 24 px for text, 16 px for cards, 8 px for sheets.
- Header row: 16 px below the status bar, title left, round 42 px buttons right.
- Radius: sheets 34 px (bottom 44 px), cards 24–32 px, pills full, keypad keys 24 px.
- Pills 44 px high; key targets 44 px minimum.
- Glossy cards: solid colour, two white circles at 14–18% opacity on the right, a blurred glow of the same colour 20 px below at 25–35% opacity. No gradients anywhere else.
- Bottom nav: floating black pill, 58 px high, 22 px from the bottom, four icons, the active one in a 78 × 46 white pill. Sheets under the nav fade to white over their last 120 px.

**Components to build once and reuse:** `Pill` (light, dark), `Chip` (with dot, active black), `Segmented`, `IconCircle`, `Row` (avatar or icon with intent dot, title, sub, amount), `GlossyCard`, `Sheet` (handle, spring), `Keypad`, `SwipeToConfirm`, `SwipeDeck`, `Toast`, `Avatar` (illustrated, black hair and outline, cream circle), `NavPill`.

**App icon**

The icon is a black cat peeking up from the bottom edge with two yellow "noticed" ticks above its ear, on warm cream #F3EEE8 (files in the pack's `app icon` folder: light 1024 px, dark 1024 px, adaptive foreground, each as PNG and SVG). Android adaptive icon: foreground = the cat and ticks on transparent, background = #F3EEE8; themed (monochrome) icon = the cat silhouette only. Notification icon: the two ticks, white on transparent, 24 dp. Splash: cream background with the cat, which slides up 24 px as the app opens. The cat is also the app's mascot: use it, flat and without glow, in the empty states (no transactions, nothing to rate, all settled), above the SMS permission rationale, and peeking over the top edge of the Logged screen.

## Screen-by-screen spec

Each screen below lists what is on it top to bottom and what every tap does. Sizes and colours come from the prototype.

**Home**

1. Header: avatar 48 px (opens Profile), bell 22 px (opens a notifications list: bills due, new SMS, weekly worth-it).
2. "Left this month" = overall budget − expenses this month. Hero amount with grey decimals; it counts up from the old value when it changes.
3. Pills: **Log** (light, opens Log), **Scan & Pay** (opens camera), **SMS** with a yellow badge = count in the review queue (opens SMS review). When the queue is empty the SMS pill hides.
4. Spent capsule: "Spent · N days left", spent amount "of 80k"; up to three category bubbles in their colours plus "+N". Tap opens Budgets.
5. White sheet "Transactions": filter and search buttons, latest 6 rows of the month. Row = icon or avatar, intent dot on its corner, title, "time · source · intent", amount (income in `--positive`). Tap row opens Transaction detail. Drag the sheet up past 60 px opens Ledger.
6. If a bill is due within 3 days it shows as the first row with its due date and amount in grey.

**Ledger** — back button, title, CSV pill. Search field (merchant, note, category, account, intent). Chips: month picker, Expense, Income, UPI, Bank, Card, Cash, Avoidable. Summary strip: entries, out, in (mint), avoidable (yellow). List grouped by day with a day total; "Unplanned" tag on unplanned rows.

**Transaction detail** — merchant icon in its category colour, signed amount, date · time · source. Pills: Split, Edit, Delete. Rows: Account, Category, Intent (with dot), Worth it ("Not rated ›" opens a small picker), Note. If it came from SMS, a grey box shows the original SMS text. Delete returns to the previous screen and shows the Undo toast for 4 s.

**Log sheet** — segmented Expense / Income. Line under it: merchant · account (tap to change both). Hero amount 72 px; "Left ₹…" under it. Quick chips +₹100 / +₹500 appear when the amount is 0. Intent chips: Planned, Necessity, Convenience, Impulsive, + Split (more drivers behind a "More" chip: Social, Optional, Regrettable). Picking Impulsive shows the black "Pause" strip with the count of impulsive spends this week. Calculator row + − × ÷, keypad 3 × 4 with backspace. "Swipe right to log →" pulses; a horizontal drag of 110 px on the upper sheet confirms. Category is guessed from the merchant (learned rules first, then keywords) and shown as a chip the user can change.

**Logged** — full screen in the intent colour (Convenience yellow, Necessity mint, Social blue, Impulsive coral), check mark, amount, "Logged · Category · Intent", one nudge line from the data ("3rd delivery this week · ₹1,720"). Tap anywhere closes to Home, where the new row slides in and the hero amount counts down.

**Scan & Pay** — camera full screen with the QR frame and a mint scan line. Buttons: Upload QR, Enter UPI ID; torch top right. On a read: the payee name appears under the frame, then the Pay sheet slides up.

**Pay sheet** — same as Log with Pay / Request, payee icon beside the amount, "Swipe right to pay". On confirm: save the transaction (status `pending_payment`), copy nothing, open the `upi://pay` link with the chosen app. When the bank SMS for it arrives, match by amount, VPA and time, and mark it paid.

**SMS review** — "N new payments", "Last 30 days · x OTPs and y promos skipped". Each row: checkbox, icon, merchant, bank ••last4 · date, amount, a category chip and an intent chip (each opens a picker). Duplicates show greyed with "Duplicate · same UPI ref" and unchecked. Button "Import N · ₹total" (black, full width). Scan button re-reads the inbox.

**Insights** — title, month pill. Donut (top categories, rounded segment ends, 5 px gaps), total spent, change versus last month. Category chips with share. White sheet: "Why you spent" segmented bar of intents + Habit score; "Could have saved ₹…" card with "Rate N" (opens Worth it); Compare months bars, income light and spend dark, this month black with a tooltip; three question cards.

**Budgets** — yellow glossy card "Safe to spend today" with days left and overall left. List of caps: name, spent / cap, bar (black, red when over), note line ("₹1,100 left · ₹61/day" or "Over by ₹400 · warned at 80%"). Add opens a sheet: category, cap, warn percent.

**Worth it** — header with "x of 5". "Rate this week ₹… to look back on". Deck: front card = glossy band in the category colour with icon, merchant, time · account, amount; dark lower half with "\<category> this week · count · total", seven day bars (the spend's day highlighted), intent and planned chips. Two dark cards peek behind with coloured top bands. Track at the bottom: left "Not worth it", white knob, right "Worth it". Dots show progress.

**Worth-it summary** — "This week, next time you'd skip ₹…", one sentence naming the pattern ("2 of 5 weren't worth it. Both were late-night food orders"), dark rows with a left strip (yellow worth, grey not worth with strike-through), buttons "Set \<pattern> limit" (creates a budget) and Done.

**Wallet** — title and Add pill change per segment (Add account / New goal / Add bill). Accounts: glossy cards in yellow, mint, blue (cycle for more), name, •••• last4, live balance, three action bubbles (Log here, History, Settings) and a small "spent this month" line. Goals: glossy cards with target date, destination, saved of target, progress bar, + button ("Mark saved" sheet: amount, from account). Bills: "Due in next 7 days" total, list with date tiles, Paid (logs the transaction and moves the due date), Done, Paused.

**People** — grid of up to 6 people with the biggest balances: avatar 86 px, name, "owes ₹…" in mint or yellow, "you owe ₹…" in blue, "settled" in grey. Sheet: They owe / I owe, search, rows with reason · age and Remind. Remind opens WhatsApp with a prefilled message and a `upi://pay` link for the amount. Tap a person opens Person detail: history, Settle (asks whether to record a transaction).

**Add split** — They owe me / I owe, "\<title> · total ₹…", per-person amount large, avatars to pick (selected = black ring), Equal / Custom / 50%, due date, reminder cadence, "Log my share" account. Slider "Swipe to save split" (drag past 75%).

**Profile** — back, title, gear. Avatar 104 px, name, "@handle · since \<month>", Share December pill (renders the month wrap card as a PNG and opens the share sheet). Three dark stat tiles: Tracked, Habit, Streak. Settings sheet rows: Accounts & UPI, Read bank SMS, Savings goal, Categories & intents, Backup & restore.

**First launch** — no onboarding screen. Open on Home with sample-free empty states, then show the Android SMS permission dialog after 1 s with a one-line rationale above it. Allow → scan the last 30 days and show "Found N payments" with the SMS badge. Deny → Home works manually; the SMS pill explains how to enable it.

## Motion and gestures

One easing for everything that moves into place: `cubic-bezier(.32,.72,0,1)` (iOS sheet curve). Use `motion` springs for anything the finger lets go of. Animate transform and opacity only. Respect reduced motion: swap travel for a 150 ms fade.

| Interaction | Behaviour | Timing |
| --- | --- | --- |
| Tab switch | Old screen fades out, new fades in from 10 px lower at 99% scale; nav pill stays put | 320 ms |
| Push screen | New slides in from the right; old moves 28% left and dims to 60% | 460 ms in, 420 ms back |
| Sheet open | Slides up; screen behind scales to 93% and dims to 55% | 520 ms; spring on release when dragged (stiffness 380, damping 38) |
| Sheet close | Drag the handle down past 25% of height or flick down, else spring back | spring |
| Home sheet to Ledger | Drag up follows the finger at half speed; past 60 px opens Ledger as a sheet | spring |
| Press | Every tappable shrinks to 94% while pressed | 180 ms |
| Hero amounts | Count from old to new with ease-out quart; first launch counts from 0 | 700 ms, 1100 ms first time |
| Lists on enter | Rows rise 14 px and fade in, 60 ms apart | 500 ms each |
| Keypad key | Key tint to #EDEDF0 while pressed; amount pops to 104% | 180 ms |
| Swipe right to log or pay | Only a horizontal drag on the upper sheet counts; the amount follows at 55% of the finger; past 110 px it turns black and release confirms; a tap only nudges the hint 14 px | spring back 420 ms |
| Confirm reveal | A circle in the intent colour grows from the finger to cover the phone, then the Logged screen content rises in | 560 ms + 500 ms |
| Slider (split) | Knob follows the finger, label fades; release past 75% snaps to the end and saves; below it springs back; a tap nudges the knob 18 px | 250 ms snap |
| Worth-it drag | Card follows the finger with rotateY up to 14° and rotate up to 7°; right shows the yellow border and the "Worth it" stamp, left greys the band and shows "Not worth it"; the card behind grows toward full size | live |
| Worth-it release | Past 90 px the card flies 520 px out with 22° rotation and fades; the next card springs forward from 93% | 450 ms |
| Worth-it track | Dragging the knob drives the same card; release past 70 px decides; a tap shakes the knob | 520 ms shake |
| Toast | Rises from below the nav, stays 2.6 s (4 s with Undo) | 500 ms |
| Wallet and goal cards | Rise 40 px from 96% scale, 80 ms apart | 600 ms |
| Donut and bars | Donut turns in from −90° at 80%; bars grow from the baseline 40 ms apart | 700 ms / 600 ms |
| Scan line | Moves top to bottom of the frame and back | 1.6 s loop |
| SMS pill badge | Pops to 112% when new SMS arrive | 500 ms |

Haptics (Capacitor Haptics): light on key press, medium on confirm and on worth-it decision, success on Logged.

## Data model and logic

Keep every type in `src/types/finance.ts`; add fields as optional so old IndexedDB data still loads, and bump the DB version with a migration in `src/services/storage.ts`.

**Changes to existing types**

```ts
// Transaction: add
source: 'manual' | 'sms' | 'qr' | 'recurring' | 'split';   // default 'manual' on migrate
sourceIds?: string[];        // RawMessage ids merged into this transaction
upiRef?: string;             // UPI / bank reference number from SMS
merchantKey?: string;        // normalised merchant used for learning
status?: 'done' | 'pending_payment';
personId?: string;           // for splits and transfers to people
confidence?: number;         // 0..1 from the parser

// DebtEntry: add
personId: string;            // migrate: create a Person per distinct personName
lastRemindedAt?: string;
remindEveryDays?: number;

// AppPreferences: add (theme stays but is fixed to 'dark-top')
smsAutoCapture: boolean;
weeklyReviewDay: 0..6;       // default 0 = Sunday
firstLaunchDone: boolean;
```

**New types**

```ts
interface Person { id: string; name: string; phone?: string; upiVpa?: string; avatarSeed: number; createdAt: string }
interface RawMessage { id: string; sender: string; body: string; receivedAt: string; parserVersion: number;
  status: 'parsed' | 'skipped_otp' | 'skipped_promo' | 'duplicate' | 'imported' | 'ignored';
  transactionId?: string; reason?: string }
interface MerchantRule { id: string; match: string; categoryId: string; intent?: IntentType; hits: number }
```

New object stores: `people`, `rawMessages`, `merchantRules`.

**Formulas**

- Left this month = overall budget cap − expenses this month (no cap: income this month − expenses).
- Safe to spend today = max(0, left this month) ÷ days left including today.
- Planned = intent in {necessity, planned}; the old `isPlanned` is set from the intent on save.
- Avoidable amount (keep `calculateAvoidableAmount`): convenience 50%, optional 50%, impulsive 100%, regrettable 100%, else 0; worth-it "no" makes it 100%.
- Could have saved = sum of avoidable amounts this month.
- Habit score (0–100) = 100 − round(60 × avoidable ÷ expenses + 25 × unplanned count ÷ expense count + 15 × over-budget categories ÷ categories with caps), clamped. Show the change versus last month.
- Streak = consecutive days, ending today, on which every expense has an intent other than the category default or was reviewed.
- Worth-it queue = this week's expenses with worth-it unset and intent in {convenience, optional, impulsive, social}, biggest first, max 5.
- Nudge line on Logged = count and total of same-category expenses this week ("3rd delivery this week · ₹1,720").
- Pause strip = count of impulsive expenses in the last 7 days.
- Summary pattern = the most common hour band (morning, afternoon, evening, late night after 10 pm) and category among "not worth it" answers; the action creates a budget for that category.
- Person balance = sum over open debts of (total − paid), signed by direction.

**Reuse what exists:** `computeMonthlyAnalytics`, `generateSevenDiagnosticAnswers` (show the top 3), `buildTransactionsCsv`, `advanceDueDate`, `formatINR`, `buildUpiPaymentUri`, `parseUpiQrPayload`.

## SMS pipeline and Android work

Every SMS, from the inbox scan or the live receiver, goes through the same pipeline in `src/ingestion/`, and every step writes the RawMessage status so nothing is lost or counted twice. The full module plan is in `docs/ARCHITECTURE.md` committed with this brief.

**Pipeline (one function, `ingest(messages)`)**

1. **Store raw**: save each message as a RawMessage (`sender`, `body`, `receivedAt`, `parserVersion`).
2. **Filter**: skip OTPs, promos, loan offers, failed and declined payments, mandate and "scheduled" notices, balance-only alerts. Keep the reason.
3. **Parse**: a base Indian bank parser plus per-sender overrides (HDFC, SBI, ICICI, Axis, Kotak, PhonePe, GPay, Paytm). Extract amount, debit or credit, last 4 digits, VPA or merchant, UPI reference, balance, date. Unknown sender with a valid amount still parses at low confidence.
4. **Deduplicate**: score against transactions within ±30 min: same UPI ref = 1.0; same amount + same last4 = 0.5; same merchant = 0.2; time within 5 min = 0.2. Score ≥ 0.75 merges (add to `sourceIds`); 0.5–0.75 marks "possible duplicate" in review, unchecked.
5. **Self-transfer**: a debit and a credit of the same amount between the user's own accounts within 10 min become one transfer, not spend.
6. **Categorise**: MerchantRule first (learned from the user's corrections: every time they change a category in review or detail, upsert the rule for that `merchantKey`), then keyword lists in `defaults.ts`, then "Uncategorised". The category's default intent sets the intent.
7. **Queue**: parsed, non-duplicate messages land in the SMS review queue; the Home badge shows the count. With "auto-import trusted merchants" on, rows whose merchant rule has ≥ 3 hits import directly.
8. **Match pending payments**: a debit that matches a `pending_payment` transaction (amount, VPA, within 15 min) marks it done instead of creating a new one.

Bump `parserVersion` when parser rules change; RawMessages with an older version can be re-parsed from Settings › Advanced.

**Android native (Capacitor 7, `android/app`)**

- Permissions in `AndroidManifest.xml`: keep `READ_SMS`, `CAMERA`, `INTERNET`; add `RECEIVE_SMS`, `POST_NOTIFICATIONS` (Android 13+), `VIBRATE`.
- Extend `SmsReaderPlugin.java`: `checkPermission()`, `requestPermission()` (shows the system dialog), `readInbox(daysBack, limit)` (exists), and an `smsReceived` event the web layer listens to.
- New `SmsReceiver.java` (BroadcastReceiver on `android.provider.Telephony.SMS_RECEIVED`): if the sender looks like a bank or UPI short code (e.g. `XX-HDFCBK`), pass the message to the plugin event when the app is running, and post a local notification "₹640 to Swiggy · tap to tag" either way. Store it in a small native queue so the web layer picks it up on next launch.
- Local notifications (`@capacitor/local-notifications`): new SMS payment, bill due tomorrow at 9 am, weekly worth-it on Sunday 8 pm. Tapping opens the right screen (SMS review, Bills, Worth it) through a route in the notification extra.
- Add `@capacitor/haptics`, `@capacitor/share` (month wrap card), `@capacitor/app` (back button closes the top sheet first, then pops a screen, then exits from Home).
- Status bar and nav bar colour #1B1B1D, light icons; `capacitor.config.json` `backgroundColor` to #1B1B1D, `appName` "Intent".
- Google Play policy: READ\_SMS and RECEIVE\_SMS are restricted permissions. Sideloaded APK builds are fine; a Play Store release needs the SMS permissions declaration form. Keep the APK path in the GitHub Action as the main channel for now.

**Privacy and storage**

- All data in IndexedDB on the device. SMS bodies are kept so parsing can improve; Settings › Data has "Delete stored SMS text" which keeps the transactions.
- Backup = JSON download of every store (exists); restore validates with `validateBackupPayload` and migrates older versions.
- Optional app lock with the device biometric prompt on launch.

## Build order and AI Studio prompts

Seven milestones, each one AI Studio session that ends with `npm run lint`, `npm run build` and a commit to the branch `redesign-v2` (CI builds the APK only from main, so the redesign never breaks the live APK). Merge to main after milestone 7 passes the checklist.

**Target file structure**

```text
src/
  app/            App.tsx (router + tab state), routes.ts, sheets.tsx (sheet stack)
  design/         tokens.css, Pill, Chip, Segmented, IconCircle, Row, GlossyCard, Sheet,
                  Keypad, SwipeToConfirm, SwipeDeck, Toast, Avatar, NavPill, Icon
  screens/        Home, Ledger, TransactionDetail, LogSheet, Logged, ScanPay, PaySheet,
                  SmsReview, Insights, Budgets, WorthIt, WorthItSummary, Wallet (Accounts,
                  Goals, Bills), People, PersonDetail, SplitSheet, Profile, Settings
  ingestion/      sources/, filters.ts, parsers/, dedup.ts, selfTransfer.ts, categorize.ts, pipeline.ts
  services/       storage.ts (migrations), androidBridge.ts, notifications.ts, share.ts
  utils/          financeIntelligence.ts (+ habit, safe-to-spend, nudges)
  types/          finance.ts
```

Old view files (DashboardView, LedgerView, IntentLabView, BudgetsView, SettingsView, TransactionSheet, QrPaySheet, SmsImportSheet, Navigation) are replaced screen by screen; delete each one only when its replacement covers all of its features (section 3 table).

**Milestones**

1. **Foundation**: tokens, Inter in assets, the design components, sheet stack and router with all transitions, empty screens wired to the nav. Done when the shell matches the prototype's navigation and motion.
2. **Home, Ledger, Transaction detail** on real data, with undo toast.
3. **Log and Logged**: keypad with calculator, intent chips, pause strip, swipe to confirm, reveal, nudge line.
4. **Insights, Budgets, Worth it, Summary**: analytics on real data, the swipe deck with drag physics, habit score.
5. **Wallet and People**: accounts, goals, bills with Paid and Pause; Person model and migration, people grid, remind via WhatsApp, split sheet.
6. **SMS pipeline and Android**: `src/ingestion`, SMS review sheet, permission on first launch, SmsReceiver, notifications, haptics, back button, icon and splash.
7. **Profile, Settings, polish**: month wrap share, settings, backups, app lock, empty states, reduced motion, performance pass.

**Prompt to paste for milestone 1** (change the milestone and scope for the others)

```text
You are working on the existing Intent repo (React 19 + Vite + Tailwind 4 + Capacitor 7 + idb + motion).
Attached: the clickable prototype HTML, 19 screen renders, the app icon, and the build brief.

Goal for this session: Milestone 1, Foundation.
- Create src/design/tokens.css with the colour, type, radius and spacing tokens from the brief (section 4) and wire them into Tailwind.
- Bundle Inter in the app (no CDN).
- Build these components in src/design to match the prototype exactly: Pill, Chip, Segmented, IconCircle, Row, GlossyCard, Sheet, Keypad, SwipeToConfirm, SwipeDeck, Toast, Avatar, NavPill.
- Build src/app with a router: 4 tabs (People, Home, Insights, Wallet) in the floating nav, pushed screens and a sheet stack, with the transitions and timings in section 6.
- Create empty screen files for every screen in section 3 and wire every route.

Rules: change only src/app, src/design, src/screens and src/index.css. Keep src/services, src/utils and src/types working and untouched. No new UI libraries. Every swipe control needs a real drag; a tap only nudges it.
Done when: npm run lint and npm run build pass, and tapping through the shell matches the prototype's navigation and motion.
After each step, list the files you changed.
```

For milestones 2 to 7 keep the same frame; replace the goal with that milestone's line plus the matching screen specs from section 5 and the logic from sections 7 and 8.

## Acceptance checklist

The redesign ships to main when every box below is ticked on a real Android phone (Android 10 and 14) with the release APK.

**Looks**

- [ ] Each screen matches its render side by side: colours, sizes, radii, spacing.
- [ ] Only yellow, mint, blue (and coral dots) carry colour; no gradients except the glossy card circles and glows.
- [ ] Text never wraps a pill or truncates an amount at 360 px width.
- [ ] Nothing is hidden behind the floating nav; sheets fade under it.

**Gestures and motion**

- [ ] Log and Pay confirm only with a drag past 110 px; a tap never confirms.
- [ ] Split slider saves only past 75%; a tap only nudges.
- [ ] Worth-it cards follow the finger with tilt and stamps; release under 90 px springs back.
- [ ] Android back closes the top sheet, then pops the screen, then exits from Home.
- [ ] All transitions run at 60 fps on a mid-range phone; reduced motion turns travel into fades.

**Data and logic**

- [ ] Old IndexedDB data from main loads after the upgrade with nothing lost; debts gain Person records.
- [ ] Left this month, safe to spend today, could have saved, habit score and streak match hand calculations on the sample data.
- [ ] Delete, import and settle each show Undo, and Undo restores exactly.
- [ ] Backup then restore on a clean install gives the same app state.

**SMS and Android**

- [ ] First launch shows the system SMS dialog over Home; deny leaves the app fully usable.
- [ ] The inbox scan skips OTPs, promos, failed payments and mandates (test with the sample batch in `smsParser.ts` plus 20 real messages).
- [ ] The same payment from SMS and from manual entry merges into one transaction.
- [ ] A new bank SMS with the app closed posts the notification; tapping it opens SMS review with that row.
- [ ] A Pay through GPay marks the pending transaction done when its SMS arrives.
- [ ] Bill and weekly worth-it notifications fire at their times and open the right screen.
- [ ] Launcher shows the new adaptive icon (round and squircle masks) and the themed monochrome icon.

**Privacy**

- [ ] No network request carries user data (check with the network inspector during a full session).
- [ ] "Delete stored SMS text" removes bodies and keeps transactions.
