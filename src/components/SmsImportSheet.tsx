import { Check, MessageSquareText, Smartphone, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { INTENT_META, INTENT_ORDER } from '../data/defaults';
import { isNativeAndroidApp, readNativeBankSms } from '../services/androidBridge';
import type { Category, IntentType, PaymentAccount, Transaction } from '../types/finance';
import { formatINR } from '../utils/financeIntelligence';
import {
  type ParsedSmsCandidate,
  SAMPLE_BANK_SMS_BATCH,
  parseRawSmsBlock,
  parseSmsMessageList,
} from '../utils/smsParser';

export function SmsImportSheet({
  isOpen,
  categories,
  accounts,
  existingTransactions,
  onClose,
  onImport,
}: {
  isOpen: boolean;
  categories: Category[];
  accounts: PaymentAccount[];
  existingTransactions: Transaction[];
  onClose: () => void;
  onImport: (candidates: ParsedSmsCandidate[]) => void;
}) {
  const [rawSmsText, setRawSmsText] = useState('');
  const [candidates, setCandidates] = useState<ParsedSmsCandidate[]>([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [scanningInbox, setScanningInbox] = useState(false);

  if (!isOpen) return null;

  const isAndroid = isNativeAndroidApp();

  const handleParseText = (textToParse = rawSmsText) => {
    const parsed = parseRawSmsBlock(textToParse, categories, accounts, existingTransactions);
    setCandidates(parsed);
    setStatusMessage(
      parsed.length > 0
        ? `Found ${parsed.length} new bank/UPI transaction${parsed.length > 1 ? 's' : ''}. Tag your intent below before importing.`
        : 'No new debit or credit alerts detected in this text (OTPs and already-imported SMS are skipped).'
    );
  };

  const handleLoadSample = () => {
    setRawSmsText(SAMPLE_BANK_SMS_BATCH);
    handleParseText(SAMPLE_BANK_SMS_BATCH);
  };

  const handleScanAndroidInbox = async () => {
    setScanningInbox(true);
    setStatusMessage('');
    const result = await readNativeBankSms(30);
    setScanningInbox(false);

    if (!result.supported) {
      setStatusMessage(
        'Direct SMS inbox scanning runs automatically inside the installed Android APK. In browser preview, paste SMS alerts below or load sample SMS.'
      );
      return;
    }

    if (!result.granted) {
      setStatusMessage('SMS permission was denied. Enable SMS access in Android Settings or paste messages manually below.');
      return;
    }

    const parsed = parseSmsMessageList(
      result.messages.map((m) => ({ body: m.body, sender: m.address, timestamp: m.date })),
      categories,
      accounts,
      existingTransactions
    );
    setCandidates(parsed);
    setStatusMessage(
      parsed.length > 0
        ? `Scanned last 30 days: found ${parsed.length} new transactional SMS alerts.`
        : 'Scanned last 30 days: all detected bank/UPI messages are already in your ledger.'
    );
  };

  const updateCandidate = (id: string, patch: Partial<ParsedSmsCandidate>) => {
    setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const selectedList = candidates.filter((c) => c.selected);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Parse bank and UPI SMS"
    >
      <div className="w-full sm:max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <MessageSquareText className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Bank & UPI SMS Parser
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close SMS parser"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Android Native Scan Trigger */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>On-Device Android SMS Reader</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAndroid
                  ? 'Scan your phone inbox for recent HDFC, SBI, ICICI, and UPI alerts.'
                  : 'Runs automatically on your Android phone APK; test right now by pasting SMS below.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleScanAndroidInbox}
              disabled={scanningInbox}
              className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {scanningInbox ? 'Scanning...' : isAndroid ? 'Scan SMS Inbox' : 'Check Native Bridge'}
            </button>
          </div>

          {/* Paste SMS Alerts */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Paste Bank, Card, or UPI SMS Messages
              </label>
              <button
                type="button"
                onClick={handleLoadSample}
                className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load Sample Alerts</span>
              </button>
            </div>

            <textarea
              rows={4}
              value={rawSmsText}
              onChange={(e) => setRawSmsText(e.target.value)}
              placeholder="Paste one or more SMS alerts here (e.g. Rs.640.00 debited from HDFC Bank a/c **4821 to VPA swiggy@okaxis via UPI)..."
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />

            <button
              type="button"
              onClick={() => handleParseText()}
              className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              Parse Messages
            </button>
          </div>

          {statusMessage && (
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 px-3.5 py-2.5 rounded-xl">
              {statusMessage}
            </p>
          )}

          {/* Parsed Candidates with Intent Tagging */}
          {candidates.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Review & Tag Spending Intent ({selectedList.length} selected)
              </div>

              {candidates.map((cand) => {
                const matchingCats = categories.filter((c) => c.type === cand.type);
                return (
                  <div
                    key={cand.id}
                    className={`p-4 rounded-2xl border transition-colors space-y-3 ${
                      cand.selected
                        ? 'bg-white dark:bg-slate-900 border-teal-500/60 dark:border-teal-500/50'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={cand.selected}
                          onChange={(e) => updateCandidate(cand.id, { selected: e.target.checked })}
                          className="mt-1 w-4 h-4 accent-teal-600"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {cand.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {cand.date.slice(0, 10)} · {cand.type === 'income' ? 'Credit' : 'Debit'}
                            {cand.upiVpa ? ` · ${cand.upiVpa}` : ''}
                          </div>
                        </div>
                      </label>

                      <div
                        className={`font-mono tabular-nums text-sm font-bold shrink-0 ${
                          cand.type === 'income'
                            ? 'text-teal-700 dark:text-teal-300'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {cand.type === 'income' ? '+' : '-'}
                        {formatINR(cand.amount)}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={cand.accountId}
                        onChange={(e) => updateCandidate(cand.id, { accountId: e.target.value })}
                        className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={cand.categoryId}
                        onChange={(e) => updateCandidate(cand.id, { categoryId: e.target.value })}
                        className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        {matchingCats.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>

                      {cand.type === 'expense' && (
                        <select
                          value={cand.intent}
                          onChange={(e) =>
                            updateCandidate(cand.id, {
                              intent: e.target.value as IntentType,
                              isPlanned:
                                e.target.value === 'necessity' || e.target.value === 'planned',
                            })
                          }
                          className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          {INTENT_ORDER.map((i) => (
                            <option key={i} value={i}>
                              Intent: {INTENT_META[i].label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedList.length > 0 && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 pb-safe shrink-0">
            <button
              type="button"
              onClick={() => {
                onImport(selectedList);
                setCandidates([]);
                setRawSmsText('');
                onClose();
              }}
              className="w-full h-12 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Import {selectedList.length} Transaction{selectedList.length > 1 ? 's' : ''}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
