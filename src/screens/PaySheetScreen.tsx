import { useEffect, useMemo, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { INTENT_META } from '../data/defaults';
import {
  Chip,
  Icon,
  Keypad,
  ModalSheet,
  Segmented,
  SheetSwipeConfirm,
  type KeypadOperator,
} from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { buildUpiPaymentUri, isNativeAndroidApp, payWithUpiApp, pickPhoneContact, tenDigitMobile } from '../services/androidBridge';
import { newId } from '../app/store';
import { personId, whatsappReminder } from '../app/domain';
import { hapticLight } from '../services/haptics';
import type { IntentType } from '../types/finance';
import {
  appendKeypadOperator,
  appendKeypadToken,
  backspaceKeypadExpr,
  evaluateCalculatorExpression,
  formatExpressionDisplay,
  getShortCategoryName,
  getWeeklyImpulsiveSummary,
  guessCategoryForMerchant,
  leftThisMonth,
  mapCategoryToIcon,
  mapIntentToDotTone,
} from '../utils/financeHelpers';
import { getMonthKey } from '../utils/financeIntelligence';
import { formatRupeesParts } from './ScreenFrame';

type PayMode = 'pay' | 'request';

const PAY_PRIMARY_INTENTS: Array<{
  id: IntentType;
  label: string;
  dot: 'mint' | 'yellow' | 'coral';
}> = [
  { id: 'necessity', label: 'Necessity', dot: 'mint' },
  { id: 'convenience', label: 'Convenience', dot: 'yellow' },
  { id: 'impulsive', label: 'Impulsive', dot: 'coral' },
];

const PAY_MORE_INTENTS: Array<{
  id: IntentType;
  label: string;
  dot?: 'mint' | 'blue' | 'yellow' | 'coral';
}> = [
  { id: 'planned', label: 'Planned' },
  { id: 'social', label: 'Social', dot: 'blue' },
  { id: 'optional', label: 'Optional', dot: 'yellow' },
  { id: 'regrettable', label: 'Regrettable', dot: 'coral' },
];

/** The scanned QR link, only if it is still for the UPI ID being paid (the user may have edited it). */
function qrFor(qr: string | undefined, vpa: string): string | undefined {
  if (!qr) return undefined;
  try {
    return new URL(qr).searchParams.get('pa')?.trim().toLowerCase() === vpa.trim().toLowerCase() ? qr : undefined;
  } catch {
    return undefined;
  }
}

interface PaySheetProps {
  payeeName?: string;
  payeeVpa?: string;
  payeeVpaGuess?: boolean;
  payeeQr?: string;
  demoAmount?: number;
}

export function PaySheetScreen({
  payeeName: payeeNameProp = '',
  payeeVpa: payeeVpaProp = '',
  payeeVpaGuess = false,
  payeeQr,
  demoAmount,
}: PaySheetProps) {
  const { pop, openSheet, triggerLoggedReveal, showToast } = useNavigation();
  const { state, addTransaction, updateTransaction, deleteTransaction, mutate } = useStore();
  const [nameInput, setNameInput] = useState(payeeNameProp);
  const knownVpa = useMemo(() => {
    if (payeeVpaProp || !state || !payeeNameProp) return '';
    const n = payeeNameProp.trim().toLowerCase();
    return state.transactions.find((t) => t.upiVpa && t.title.trim().toLowerCase() === n)?.upiVpa ?? '';
  }, [state, payeeVpaProp, payeeNameProp]);
  const [vpaInput, setVpaInput] = useState(payeeVpaProp);
  const payeeName = nameInput.trim() || (vpaInput.includes('@') ? vpaInput.split('@')[0] : '');
  const payeeVpa = (vpaInput || knownVpa).trim().toLowerCase();
  const hasVpa = /^[a-z0-9._-]+@[a-z][a-z0-9]+$/i.test(payeeVpa);
  const reduced = useReducedMotion();

  const defaultUpiAccount = useMemo(() => {
    if (!state) return undefined;
    return state.accounts.find((a) => a.kind === 'upi') ?? state.accounts[0];
  }, [state]);

  const guessedCategory = useMemo(() => {
    if (!state) return undefined;
    return guessCategoryForMerchant(payeeName, 'expense', state.categories);
  }, [state, payeeName]);

  const [mode, setMode] = useState<PayMode>('pay');
  const [expr, setExpr] = useState<string>(() =>
    demoAmount && demoAmount > 0 ? String(demoAmount) : '0'
  );
  const [accountId, setAccountId] = useState<string>(() => defaultUpiAccount?.id ?? '');
  const [categoryId, setCategoryId] = useState<string>(() => guessedCategory?.id ?? '');
  // Start from what the category usually is; never assume a payment was impulsive.
  const [intent, setIntent] = useState<IntentType>(() => guessedCategory?.defaultIntent ?? 'optional');
  const [intentOverridden, setIntentOverridden] = useState(false);
  const [showMoreIntents, setShowMoreIntents] = useState(false);
  const [pickerOpen, setPickerOpen] = useState<'account' | 'category' | null>(null);
  const [popScale, setPopScale] = useState(false);
  const shakeX = useMotionValue(0);

  useEffect(() => {
    if (!state) return;
    if (!accountId && defaultUpiAccount) setAccountId(defaultUpiAccount.id);
    if (!categoryId && guessedCategory) setCategoryId(guessedCategory.id);
  }, [state, accountId, categoryId, defaultUpiAccount, guessedCategory]);

  const currentMonthKey = useMemo(() => getMonthKey(new Date()), []);
  const leftSummary = useMemo(() => {
    if (!state) return { left: 0 };
    return leftThisMonth(state.transactions, state.budgets, currentMonthKey);
  }, [state, currentMonthKey]);

  const evaluated = useMemo(() => evaluateCalculatorExpression(expr), [expr]);
  const displayAmount = useMemo(() => formatExpressionDisplay(expr), [expr]);

  const activeOperator: KeypadOperator | null = useMemo(() => {
    const last = expr.slice(-1);
    if (last === '+' || last === '−' || last === '×' || last === '÷') return last;
    return null;
  }, [expr]);

  const selectedAccount = useMemo(
    () => state?.accounts.find((a) => a.id === accountId) ?? defaultUpiAccount,
    [state?.accounts, accountId, defaultUpiAccount]
  );

  const selectedCategory = useMemo(
    () =>
      state?.categories.find((c) => c.id === categoryId) ??
      guessedCategory ??
      state?.categories.find((c) => c.type === 'expense'),
    [state?.categories, categoryId, guessedCategory]
  );

  const expenseCategories = useMemo(
    () => (state?.categories ?? []).filter((c) => c.type === 'expense'),
    [state?.categories]
  );

  const weeklyImpulsive = useMemo(
    () => (state ? getWeeklyImpulsiveSummary(state.transactions) : { count: 0, total: 0 }),
    [state]
  );

  const leftParts = formatRupeesParts(Math.max(0, leftSummary.left));

  const triggerPop = () => {
    setPopScale(true);
    window.setTimeout(() => setPopScale(false), 180);
  };

  const triggerBlockedShake = () => {
    if (!reduced) {
      animate(shakeX, [0, -10, 10, -7, 7, 0], { duration: 0.36 });
    }
    showToast('Enter an amount first');
  };

  const handleDigit = (d: string) => {
    triggerPop();
    setExpr((prev) => appendKeypadToken(prev, d));
  };

  const handleBackspace = () => {
    triggerPop();
    setExpr((prev) => backspaceKeypadExpr(prev));
  };

  const handleOperator = (op: KeypadOperator) => {
    triggerPop();
    setExpr((prev) => appendKeypadOperator(prev, op));
  };

  const handleQuickAdd = (delta: number) => {
    hapticLight();
    triggerPop();
    setExpr((prev) => {
      const curr = evaluateCalculatorExpression(prev).value;
      return String(Math.round((curr + delta) * 100) / 100);
    });
  };

  const handleConfirmPay = (origin: { clientX: number; clientY: number }) => {
    if (!state || !evaluated.valid || evaluated.value <= 0) {
      triggerBlockedShake();
      return;
    }

    const finalCatId = selectedCategory?.id ?? 'cat-dining';
    const finalAccId = selectedAccount?.id ?? state?.accounts[0]?.id ?? 'acc-cash';
    const finalIntent: IntentType = mode === 'request' ? 'planned' : intent;
    const intentLabel = INTENT_META[finalIntent]?.shortLabel ?? finalIntent;

    if (!payeeName) {
      triggerBlockedShake();
      showToast('Who is this for? Add a name or UPI ID');
      return;
    }
    const pid = personId(payeeName);

    if (mode === 'request') {
      // Asking for money is not income yet: it is someone who owes you.
      mutate((prev) => ({
        ...prev,
        debts: [
          {
            id: newId('debt'),
            direction: 'owed_to_me',
            personName: payeeName,
            title: 'Requested',
            totalAmount: evaluated.value,
            paidAmount: 0,
            status: 'open',
            notes: hasVpa ? `UPI · ${payeeVpa}` : '',
            createdAt: new Date().toISOString(),
          },
          ...prev.debts,
        ],
      }));
      whatsappReminder(payeeName, evaluated.value);
    } else {
      const tx = addTransaction(
        {
          type: 'expense',
          amount: evaluated.value,
          title: payeeName,
          categoryId: finalCatId,
          accountId: finalAccId,
          intent: finalIntent,
          source: hasVpa ? 'qr' : 'manual',
          upiVpa: hasVpa ? payeeVpa : undefined,
          // Waits for the bank SMS only when a UPI app actually handles it.
          status: hasVpa ? 'pending_payment' : 'done',
          notes: hasVpa ? `UPI · ${payeeVpa}` : '',
        },
        (err) => showToast(err)
      );
      // Paying back a friend clears what you owed them, oldest first.
      const debtsBefore = state?.debts ?? [];
      if (state) {
        let left = evaluated.value;
        const owed = state.debts
          .filter((d) => d.status === 'open' && d.direction === 'i_owe' && personId(d.personName) === pid)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        if (owed.length) {
          const updates = new Map<string, number>();
          for (const d of owed) {
            if (left <= 0) break;
            const due = d.totalAmount - d.paidAmount;
            const pay = Math.min(due, left);
            updates.set(d.id, d.paidAmount + pay);
            left -= pay;
          }
          mutate((prev) => ({
            ...prev,
            debts: prev.debts.map((d) =>
              updates.has(d.id)
                ? {
                    ...d,
                    paidAmount: updates.get(d.id)!,
                    status: updates.get(d.id)! >= d.totalAmount - 0.01 ? 'settled' : 'open',
                  }
                : d
            ),
          }));
        }
      }
      if (hasVpa) {
        const uri = buildUpiPaymentUri({
          pa: payeeVpa,
          pn: payeeName,
          am: evaluated.value,
          tn: `Intent: ${intentLabel}`,
          // keep the merchant's own QR fields when paying the same UPI ID that was scanned
          base: qrFor(payeeQr, payeeVpa),
        });
        // The UPI app tells us how it went; the bank SMS still confirms later if it says "pending".
        if (evaluated.value > 100000) showToast('Most banks cap UPI at ₹1,00,000 a payment');
        void payWithUpiApp(uri).then((outcome) => {
          if (!tx) return;
          if (outcome === 'success') {
            updateTransaction(tx.id, { status: 'done' });
            showToast(`Paid ${payeeName}`);
          } else if (outcome === 'failed' || outcome === 'cancelled' || outcome === 'no-app') {
            deleteTransaction(tx.id);
            mutate((prev) => ({ ...prev, debts: prev.debts.map((d) => debtsBefore.find((b) => b.id === d.id) ?? d) }));
            showToast(
              outcome === 'no-app'
                ? 'No UPI app found on this phone'
                : outcome === 'failed'
                  ? "Didn't go through. Try another UPI app, or pay there and the bank SMS logs it"
                  : 'Payment cancelled. Nothing was logged'
            );
          }
        });
      }
    }

    triggerLoggedReveal(origin, {
      amount: evaluated.value,
      subtitle: `${mode === 'pay' ? 'Paid to' : 'Requested from'} ${payeeName} · ${intentLabel}`,
      nudgeLine: mode === 'pay' ? (hasVpa ? 'Confirms when the bank SMS lands' : 'Logged as paid') : `${payeeName} owes you now`,
      tone: mode === 'request' ? 'mint' : mapIntentToDotTone(finalIntent),
    });
  };

  const showPauseStrip = mode === 'pay' && (intent === 'impulsive' || intent === 'regrettable');
  const pauseNumber = weeklyImpulsive.count + 1;
  const pauseOrdinal =
    pauseNumber === 1
      ? '1st'
      : pauseNumber === 2
        ? '2nd'
        : pauseNumber === 3
          ? '3rd'
          : `${pauseNumber}th`;

  const payeeIconName = /chai|coffee|cafe|starbucks/i.test(payeeName)
    ? 'coffee'
    : mapCategoryToIcon(selectedCategory);

  return (
    <ModalSheet onClose={pop} showPeekCard topOffset={62}>
      <div className="relative flex-1 flex flex-col min-h-0">
        <SheetSwipeConfirm
          label={mode === 'pay' ? 'Swipe right to pay →' : 'Swipe right to log request →'}
          canConfirm={evaluated.valid && evaluated.value > 0}
          onBlockedConfirm={triggerBlockedShake}
          onConfirm={handleConfirmPay}
        >
          {({ amountX, pastThreshold }) => (
            <>
              <div className="text-center mt-[6px]">
                <Segmented<PayMode>
                  surface="transparent"
                  value={mode}
                  onChange={(next) => {
                    hapticLight();
                    setMode(next);
                  }}
                  options={[
                    { value: 'pay', label: 'Pay' },
                    { value: 'request', label: 'Request' },
                  ]}
                />
              </div>

              <div className="text-center mt-[8px]" data-swipe-ignore>
                <div className={`flex items-center gap-[8px] px-[18px] ${mode === 'pay' ? 'justify-between' : 'justify-center'}`}>
                  <button
                    type="button"
                    onClick={() => setPickerOpen((p) => (p === 'account' ? null : 'account'))}
                    className="intent-press min-h-[36px] min-w-0 px-[4px] bg-transparent border-0 text-[15px] font-medium text-[var(--grey-icon)] cursor-pointer truncate text-left"
                  >
                    {payeeName || 'New payment'} · {mode === 'pay' ? 'from' : 'to'}{' '}
                    {selectedAccount?.name ?? 'UPI'} ⌄
                  </button>
                  {mode === 'pay' && <button
                    type="button"
                    onClick={() => setPickerOpen((p) => (p === 'category' ? null : 'category'))}
                    aria-label="Change category"
                    className="intent-press h-[32px] px-[11px] rounded-full bg-[var(--soft)] text-[13px] font-semibold text-[var(--ink-chip)] inline-flex items-center gap-[5px] border-0 cursor-pointer shrink-0"
                  >
                    <Icon name={payeeIconName} size={13} />
                    <span>{getShortCategoryName(selectedCategory)} ⌄</span>
                  </button>}
                </div>
                {(!payeeNameProp || payeeVpaGuess || (!payeeVpaProp && !knownVpa)) && (
                  <div className="flex gap-[6px] justify-center mt-[8px] px-[18px]">
                    {!payeeNameProp && isNativeAndroidApp() && (
                      <button
                        type="button"
                        onClick={async () => {
                          const c = await pickPhoneContact();
                          if (!c) return;
                          setNameInput(c.name || c.phone);
                          const mob = tenDigitMobile(c.phone);
                          const prior = state?.transactions.find(
                            (t) => t.upiVpa && t.title.trim().toLowerCase() === (c.name || '').trim().toLowerCase()
                          )?.upiVpa;
                          setVpaInput(prior ?? (mob ? `${mob}@upi` : ''));
                        }}
                        aria-label="Pick a contact"
                        className="intent-press w-[36px] h-[36px] rounded-full bg-[var(--ink)] text-[var(--white)] grid place-items-center border-0 cursor-pointer shrink-0"
                      >
                        <Icon name="people" size={16} />
                      </button>
                    )}
                    {!payeeNameProp && (
                      <input
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="Name"
                        maxLength={30}
                        className="flex-1 min-w-0 max-w-[140px] h-[36px] rounded-full bg-[var(--soft)] px-[14px] border-0 outline-none text-[14px] text-[var(--ink)]"
                      />
                    )}
                    {mode === 'pay' && (
                      <input
                        value={vpaInput}
                        onChange={(e) => setVpaInput(e.target.value.replace(/\s/g, ''))}
                        placeholder="UPI ID, or leave for cash"
                        autoCapitalize="off"
                        className="flex-[1.6] min-w-0 max-w-[230px] h-[36px] rounded-full bg-[var(--soft)] px-[14px] border-0 outline-none text-[14px] text-[var(--ink)]"
                      />
                    )}
                  </div>
                )}
              </div>

              <motion.div style={{ x: shakeX }} className="intent-calc-hero relative text-center mt-[26px]">
                <motion.div animate={{ scale: popScale ? 1.04 : 1 }} transition={{ duration: 0.18 }}>
                  <motion.div
                    style={{
                      x: amountX,
                      color: pastThreshold ? 'var(--ink)' : 'var(--ink-2)',
                    }}
                    className="intent-hero-xl px-[20px] truncate"
                  >
                    ₹{displayAmount}
                  </motion.div>
                </motion.div>
                {evaluated.hasOperator && evaluated.valid && (
                  <div className="text-[14px] font-semibold text-[var(--grey-2)] mt-[4px] tabular-nums">
                    = ₹{evaluated.value.toLocaleString('en-IN')}
                  </div>
                )}

              </motion.div>

              <div className="intent-calc-left text-center mt-[10px] text-[15px] text-[var(--grey-2)] tabular-nums">
                Left{' '}
                <span className="text-[var(--ink-chip)] font-semibold border-b-[1.5px] border-dotted border-[var(--grey-bar)]">
                  {leftSummary.left < 0 ? '−' : ''}₹{leftParts.whole}.{leftParts.decimals}
                </span>
              </div>

              {evaluated.value === 0 && (
                <div
                  className="intent-calc-quick flex justify-center gap-[8px] mt-[12px]"
                  data-swipe-ignore
                >
                  <Chip onClick={() => handleQuickAdd(100)}>+₹100</Chip>
                  <Chip onClick={() => handleQuickAdd(500)}>+₹500</Chip>
                </div>
              )}

              {mode === 'pay' ? (
                <div
                  className="intent-calc-chips flex gap-[7px] justify-center flex-wrap mt-[16px] mx-[18px]"
                  data-swipe-ignore
                >
                  {PAY_PRIMARY_INTENTS.map((item) => (
                    <Chip
                      key={item.id}
                      dot={item.dot}
                      active={intent === item.id}
                      onClick={() => {
                        hapticLight();
                        setIntent(item.id);
                        setIntentOverridden(true);
                      }}
                    >
                      {item.label}
                    </Chip>
                  ))}
                  <Chip onClick={() => openSheet('split')}>＋ Split</Chip>
                  <Chip
                    active={showMoreIntents && PAY_MORE_INTENTS.some((e) => e.id === intent)}
                    onClick={() => {
                      hapticLight();
                      setShowMoreIntents((p) => !p);
                    }}
                  >
                    More {showMoreIntents ? '⌃' : '⌄'}
                  </Chip>
                  {showMoreIntents &&
                    PAY_MORE_INTENTS.map((item) => (
                      <Chip
                        key={item.id}
                        dot={item.dot}
                        active={intent === item.id}
                        onClick={() => {
                          hapticLight();
                          setIntent(item.id);
                          setIntentOverridden(true);
                        }}
                      >
                        {item.label}
                      </Chip>
                    ))}
                </div>
              ) : (
                <div
                  className="intent-calc-chips flex gap-[7px] justify-center flex-wrap mt-[16px] mx-[18px]"
                  data-swipe-ignore
                >
                  <Chip active>Planned</Chip>
                  <Chip onClick={() => openSheet('split')}>＋ Split</Chip>
                </div>
              )}

              {showPauseStrip && (
                <div className="intent-pause-strip mx-[18px] mt-[12px] h-[52px] rounded-[26px] bg-[var(--ink)] text-[var(--white)] flex items-center gap-[10px] px-[8px] text-[14.5px]">
                  <span className="w-[38px] h-[38px] rounded-full bg-[var(--yellow)] text-[var(--ink)] grid place-items-center font-extrabold shrink-0">
                    5
                  </span>
                  <span>
                    <b>Pause.</b>{' '}
                    <span className="opacity-70">{pauseOrdinal} impulsive spend this week</span>
                  </span>
                </div>
              )}
            </>
          )}
        </SheetSwipeConfirm>

        {pickerOpen && (
          <div
            data-swipe-ignore
            data-no-sheet-drag
            className="mx-[14px] mb-[10px] p-[14px] rounded-[24px] bg-[var(--soft-2)] border border-[var(--hairline)] space-y-[8px]"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[var(--grey-2)]">
                {pickerOpen === 'account' ? 'Pay from account' : 'Category'}
              </span>
              <Chip active onClick={() => setPickerOpen(null)}>
                Done
              </Chip>
            </div>
            <div className="flex gap-[6px] flex-wrap">
              {pickerOpen === 'account'
                ? state?.accounts.map((acc) => (
                    <Chip
                      key={acc.id}
                      active={acc.id === selectedAccount?.id}
                      onClick={() => {
                        hapticLight();
                        setAccountId(acc.id);
                        setPickerOpen(null);
                      }}
                    >
                      {acc.name}
                    </Chip>
                  ))
                : expenseCategories.map((cat) => (
                    <Chip
                      key={cat.id}
                      active={cat.id === selectedCategory?.id}
                      onClick={() => {
                        hapticLight();
                        setCategoryId(cat.id);
                        if (!intentOverridden) setIntent(cat.defaultIntent);
                        setPickerOpen(null);
                      }}
                    >
                      {getShortCategoryName(cat)}
                    </Chip>
                  ))}
            </div>
          </div>
        )}

        <div className="intent-keypad-wrap mt-auto pb-[16px]">
          <Keypad
            onDigit={handleDigit}
            onBackspace={handleBackspace}
            activeOperator={activeOperator}
            onOperator={handleOperator}
          />
        </div>
      </div>
    </ModalSheet>
  );
}
