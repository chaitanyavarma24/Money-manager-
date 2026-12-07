# IntentSpend — Smart Money Manager

IntentSpend is a local-first personal money management application for **Android (via Capacitor)** and web that helps users understand not only *where* their money went, but **why** they spent it and **how much** they could have saved.

## Core Capabilities

- **Money Management (INR & UPI Ready)**: Track income and expenses across UPI apps, bank accounts, credit/debit cards, and cash, with custom categories, monthly/category budgets, and recurring bill reminders.
- **Spending Intent Intelligence**: Classify every expense by behavioral driver (`Necessity`, `Planned`, `Convenience`, `Social Influence`, `Optional`, `Impulsive`, `Regrettable`), `Planned` vs. `Unplanned`, and post-purchase `"Worth It?"` reflection.
- **Financial Insights**: Quantifies avoidable outflows, `"Could Have Saved"` totals, Habit Discipline Score trends, and answers 7 core financial diagnostic questions.
- **Local-First Privacy & Portability**: All data lives on-device in IndexedDB with one-tap CSV export and full JSON backup/restore.
- **Adaptive Light & Dark Theme**: Responsive mobile bottom-navigation ergonomics and full multi-column desktop dashboard.

## Local Development

```bash
npm install
npm run dev
```

## Android APK & CI/CD

See [`docs/ANDROID_CI_CD_GUIDE.md`](docs/ANDROID_CI_CD_GUIDE.md) for setting up release signing secrets, triggering GitHub Actions APK builds, and installing updates on your Android device.
