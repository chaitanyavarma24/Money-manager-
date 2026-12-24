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
import { hapticLight } from '../services/haptics';
import type { IntentType, TransactionType } from '../types/finance';
import {
  appendKeypadOperator,
  appendKeypadToken,
  backspaceKeypadExpr,
  computeLoggedNudgeLine,
  evaluateCalculatorExpression,
  formatExpressionDisplay,
  getRecentMerchants,
  getShortCategoryName,
  getWeeklyImpulsiveSummary,
  guessCategoryForMerchant,
  leftThisMonth,
  mapCategoryToIcon,
  mapIntentToDotTone,
} from '../utils/financeHelpers';
import { getMonthKey } from '../utils/financeIntelligence';
import { formatRupeesParts } from './ScreenFrame';

const PRIMARY_EXPENSE_INTENTS: Array<{
  id: IntentType;
  label: string;
  dot?: 'mint' | 'yellow' | 'coral';
}> = [
  { id: 'planned', label: 'Planned' },
  { id: 'necessity', label: 'Necessity', dot: 'mint' },
  { id: 'convenience', label: 'Convenience', dot: 'yellow' },
  { id: 'impulsive', label: 'Impulsive', dot: 'coral' },
];

const EXTRA_EXPENSE_INTENTS: Array<{
  id: IntentType;
  label: string;
  dot: 'blue' | 'yellow' | 'coral';
}> = [
  { id: 'social', label: 'Social', dot: 'blue' },
  { id: 'optional', label: 'Optional', dot: 'yellow' },
  { id: 'regrettable', label: 'Regrettable', dot: 'coral' },
];

export function LogSheetScreen({ transactionId }: { transactionId?: string }) {
  const { pop, openSheet, triggerLoggedReveal, showToast, logDraft, setLogDraft } = useNavigation();
  const { state, addTransaction, updateTransaction } = useStore();
  const reduced = useReducedMotion();

  const editingTx = useMemo(
    () =>
      transactionId && state
        ? state.transactions.find((t) => t.id === transactionId)
        : undefined,
    [state, transactionId]
  );

  const defaultAccount = useMemo(() => {
    if (!state) return undefined;
    return state.accounts.find((a) => a.kind === 'upi') ?? state.accounts[0];
  }, [state]);

  const initialCategory = useMemo(() => {
    if (!state) return undefined;
    return (
      state.categories.find((c) => c.id === 'cat-dining') ??
      state.categories.find((c) => c.type === 'expense') ??
      state.categories[0]
    );
  }, [state]);

  const [kind, setKind] = useState<TransactionType>(() =>
    editingTx ? editingTx.type : logDraft?.kind ?? 'expense'
  );
  const [expr, setExpr] = useState<string>(() =>
    editingTx ? String(editingTx.amount) : logDraft?.expr ?? '0'
  );
  const [merchant, setMerchant] = useState<string>(() =>
    editingTx ? editingTx.title : logDraft?.merchant ?? ''
  );
  const [accountId, setAccountId] = useState<string>(() =>
    editingTx ? editingTx.accountId : logDraft?.accountId ?? defaultAccount?.id ?? ''
  );
  const [categoryId, setCategoryId] = useState<string>(() =>
    editingTx ? editingTx.categoryId : logDraft?.categoryId ?? initialCategory?.id ?? ''
  );
  const [intent, setIntent] = useState<IntentType>(() =>
    editingTx
      ? editingTx.intent
      : logDraft?.intent ?? initialCategory?.defaultIntent ?? 'convenience'
  );
  const [categoryOverridden, setCategoryOverridden] = useState<boolean>(
    () => Boolean(editingTx) || Boolean(logDraft?.categoryOverridden)
  );
  const [intentOverridden, setIntentOverridden] = useState<boolean>(
    () => Boolean(editingTx) || Boolean(logDraft?.intentOverridden)
  );

  const [pickerOpen, setPickerOpen] = useState<'details' | 'category' | null>(null);
  const [showMoreIntents, setShowMoreIntents] = useState<boolean>(() =>
    EXTRA_EXPENSE_INTENTS.some((e) => e.id === (editingTx?.intent ?? logDraft?.intent))
  );
  const [popScale, setPopScale] = useState(false);
  const shakeX = useMotionValue(0);

  // Fill defaults once IndexedDB finishes loading if initial state had empty ids
  useEffect(() => {
    if (!state) return;
    if (!accountId && defaultAccount) setAccountId(defaultAccount.id);
    if (!categoryId && initialCategory) setCategoryId(initialCategory.id);
  }, [state, accountId, categoryId, defaultAccount, initialCategory]);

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
    () => state?.accounts.find((a) => a.id === accountId) ?? defaultAccount,
    [state?.accounts, accountId, defaultAccount]
  );

  const selectedCategory = useMemo(
    () =>
      state?.categories.find((c) => c.id === categoryId) ??
      state?.categories.find((c) => c.type === kind) ??
      initialCategory,
    [state?.categories, categoryId, kind, initialCategory]
  );

  const sameTypeCategories = useMemo(
    () => (state?.categories ?? []).filter((c) => c.type === kind),
    [state?.categories, kind]
  );

  const recentMerchants = useMemo(
    () => (state ? getRecentMerchants(state.transactions, kind, 6) : []),
    [state, kind]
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

  const handleKindChange = (nextKind: TransactionType) => {
    hapticLight();
    setKind(nextKind);
    setCategoryOverridden(false);
    setIntentOverridden(false);
    if (state) {
      const guessed = guessCategoryForMerchant(merchant, nextKind, state.categories);
      if (guessed) {
        setCategoryId(guessed.id);
        setIntent(nextKind === 'income' ? 'planned' : guessed.defaultIntent);
      }
    }
  };

  const handleMerchantChange = (nextName: string) => {
    setMerchant(nextName);
    if (state && !categoryOverridden) {
      const guessed = guessCategoryForMerchant(nextName, kind, state.categories);
      if (guessed) {
        setCategoryId(guessed.id);
        if (!intentOverridden && kind === 'expense') {
          setIntent(guessed.defaultIntent);
        }
      }
    }
  };

  const handleCategorySelect = (catId: string) => {
    hapticLight();
    setCategoryId(catId);
    setCategoryOverridden(true);
    const cat = state?.categories.find((c) => c.id === catId);
    if (cat && !intentOverridden && kind === 'expense') {
      setIntent(cat.defaultIntent);
    }
    setPickerOpen(null);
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

  const handleOpenSplit = () => {
    setLogDraft({
      kind,
      expr,
      merchant,
      accountId: selectedAccount?.id ?? '',
      categoryId: selectedCategory?.id ?? '',
      intent,
      categoryOverridden,
      intentOverridden,
    });
    openSheet('split', { transactionId: editingTx?.id });
  };

  const handleConfirmLog = (origin: { clientX: number; clientY: number }) => {
    if (!state || !evaluated.valid || evaluated.value <= 0) {
      triggerBlockedShake();
      return;
    }

    const cat = selectedCategory;
    const acc = selectedAccount;
    const finalCatId = cat?.id ?? 'cat-dining';
    const finalAccId = acc?.id ?? state?.accounts[0]?.id ?? 'acc-cash';
    const finalTitle =
      merchant.trim() ||
      (kind === 'income' ? getShortCategoryName(cat) : getShortCategoryName(cat) || 'Payment');
    const finalIntent: IntentType = kind === 'income' ? 'planned' : intent;
    const shortCat = getShortCategoryName(cat);
    const intentLabel = INTENT_META[finalIntent]?.shortLabel ?? finalIntent;

    let savedTx = editingTx;
    if (editingTx) {
      updateTransaction(editingTx.id, {
        type: kind,
        amount: evaluated.value,
        title: finalTitle,
        categoryId: finalCatId,
        accountId: finalAccId,
        intent: finalIntent,
      });
      savedTx = {
        ...editingTx,
        type: kind,
        amount: evaluated.value,
        title: finalTitle,
        categoryId: finalCatId,
        accountId: finalAccId,
        intent: finalIntent,
      };
    } else {
      const created = addTransaction(
        {
          type: kind,
          amount: evaluated.value,
          title: finalTitle,
          categoryId: finalCatId,
          accountId: finalAccId,
          intent: finalIntent,
          source: 'manual',
        },
        (err) => showToast(err)
      );
      if (created) savedTx = created;
    }

    setLogDraft(null);

    const nudgeLine = savedTx
      ? computeLoggedNudgeLine({
          transactions: state.transactions,
          newTx: savedTx,
          category: cat,
        })
      : `Logged to ${shortCat}`;

    triggerLoggedReveal(origin, {
      amount: evaluated.value,
      subtitle: `${editingTx ? 'Updated' : 'Logged'} · ${shortCat} · ${intentLabel}`,
      nudgeLine,
      tone: kind === 'income' ? 'mint' : mapIntentToDotTone(finalIntent),
    });
  };

  const showPauseStrip = kind === 'expense' && (intent === 'impulsive' || intent === 'regrettable');
  const pauseNumber = weeklyImpulsive.count + 1;
  const pauseOrdinal =
    pauseNumber === 1
      ? '1st'
      : pauseNumber === 2
        ? '2nd'
        : pauseNumber === 3
          ? '3rd'
          : `${pauseNumber}th`;

  return (
    <ModalSheet
      onClose={() => {
        setLogDraft(null);
        pop();
      }}
      showPeekCard
      topOffset={62}
    >
      <div className="relative flex-1 flex flex-col min-h-0">
        <SheetSwipeConfirm
          label={editingTx ? 'Swipe right to save →' : 'Swipe right to log →'}
          canConfirm={evaluated.valid && evaluated.value > 0}
          onBlockedConfirm={triggerBlockedShake}
          onConfirm={handleConfirmLog}
        >
          {({ amountX, pastThreshold }) => (
            <>
              <div className="text-center mt-[6px]">
                <Segmented<TransactionType>
                  surface="transparent"
                  value={kind}
                  onChange={handleKindChange}
                  options={[
                    { value: 'expense', label: 'Expense' },
                    { value: 'income', label: 'Income' },
                  ]}
                />
              </div>

              {/* Merchant · Account & Category trigger row */}
              <div
                className="flex items-center justify-center gap-[8px] mt-[6px] px-[18px]"
                data-swipe-ignore
              >
                <button
                  type="button"
                  onClick={() => setPickerOpen((p) => (p === 'details' ? null : 'details'))}
                  className="intent-press min-h-[36px] px-[4px] bg-transparent border-0 text-[15px] font-medium text-[var(--grey-icon)] cursor-pointer truncate max-w-[230px]"
                >
                  {merchant.trim() || (kind === 'income' ? 'Add source' : 'Add merchant')} ·{' '}
                  {selectedAccount?.name ?? 'Account'} ⌄
                </button>

                <button
                  type="button"
                  onClick={() => setPickerOpen((p) => (p === 'category' ? null : 'category'))}
                  className="intent-press h-[32px] px-[11px] rounded-full bg-[var(--soft)] text-[13px] font-semibold text-[var(--ink-chip)] inline-flex items-center gap-[5px] border-0 cursor-pointer shrink-0"
                >
                  <Icon name={mapCategoryToIcon(selectedCategory)} size={13} />
                  <span>{getShortCategoryName(selectedCategory)} ⌄</span>
                </button>
              </div>

              {/* Hero amount */}
              <motion.div
                style={{ x: shakeX }}
                animate={{ scale: popScale ? 1.04 : 1 }}
                transition={{ duration: 0.18 }}
                className="intent-calc-hero text-center mt-[22px] px-[20px]"
              >
                <motion.div
                  style={{
                    x: amountX,
                    color: pastThreshold ? 'var(--ink)' : 'var(--ink-2)',
                  }}
                  className="intent-hero-xl truncate"
                >
                  ₹{displayAmount}
                </motion.div>
                {evaluated.hasOperator && evaluated.valid && (
                  <div className="text-[14px] font-semibold text-[var(--grey-2)] mt-[4px] tabular-nums">
                    = ₹{evaluated.value.toLocaleString('en-IN')}
                  </div>
                )}
              </motion.div>

              {/* Left this month + quick chips when 0 */}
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

              {/* Intent chips */}
              {kind === 'expense' ? (
                <div
                  className="intent-calc-chips flex gap-[7px] justify-center flex-wrap mt-[18px] mx-[16px]"
                  data-swipe-ignore
                >
                  {PRIMARY_EXPENSE_INTENTS.map((item) => (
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

                  <Chip onClick={handleOpenSplit}>＋ Split</Chip>

                  <Chip
                    active={showMoreIntents && EXTRA_EXPENSE_INTENTS.some((e) => e.id === intent)}
                    onClick={() => {
                      hapticLight();
                      setShowMoreIntents((prev) => !prev);
                    }}
                  >
                    More {showMoreIntents ? '⌃' : '⌄'}
                  </Chip>

                  {showMoreIntents &&
                    EXTRA_EXPENSE_INTENTS.map((item) => (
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
                  className="intent-calc-chips flex gap-[7px] justify-center flex-wrap mt-[18px] mx-[16px]"
                  data-swipe-ignore
                >
                  <Chip active>Planned</Chip>
                  <Chip onClick={handleOpenSplit}>＋ Split</Chip>
                </div>
              )}

              {/* Impulsive pause warning strip */}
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

        {/* Inline Merchant / Account / Category Picker Drawer */}
        {pickerOpen && (
          <div
            data-swipe-ignore
            data-no-sheet-drag
            className="mx-[14px] mb-[10px] p-[14px] rounded-[24px] bg-[var(--soft-2)] border border-[var(--hairline)] space-y-[10px]"
          >
            {pickerOpen === 'details' ? (
              <>
                <div className="flex items-center gap-[8px]">
                  <input
                    type="text"
                    value={merchant}
                    onChange={(e) => handleMerchantChange(e.target.value)}
                    placeholder={
                      kind === 'income' ? 'Source (Salary, Refund…)' : 'Merchant (Swiggy, Metro…)'
                    }
                    className="flex-1 min-w-0 h-[40px] rounded-[20px] bg-[var(--sheet)] px-[14px] text-[14.5px] text-[var(--ink)] border border-[var(--hairline)] outline-none"
                  />
                  <Chip active onClick={() => setPickerOpen(null)}>
                    Done
                  </Chip>
                </div>

                {recentMerchants.length > 0 && (
                  <div className="flex gap-[6px] flex-wrap">
                    {recentMerchants.map((name) => (
                      <Chip
                        key={name}
                        active={merchant.trim().toLowerCase() === name.toLowerCase()}
                        onClick={() => handleMerchantChange(name)}
                      >
                        {name}
                      </Chip>
                    ))}
                  </div>
                )}

                <div className="pt-[2px]">
                  <div className="text-[12px] font-semibold text-[var(--grey-2)] mb-[6px]">
                    Account
                  </div>
                  <div className="flex gap-[6px] flex-wrap">
                    {state?.accounts.map((acc) => (
                      <Chip
                        key={acc.id}
                        active={acc.id === selectedAccount?.id}
                        onClick={() => {
                          hapticLight();
                          setAccountId(acc.id);
                        }}
                      >
                        {acc.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-[var(--grey-2)]">
                    Category
                  </span>
                  <Chip active onClick={() => setPickerOpen(null)}>
                    Done
                  </Chip>
                </div>
                <div className="flex gap-[6px] flex-wrap">
                  {sameTypeCategories.map((cat) => (
                    <Chip
                      key={cat.id}
                      active={cat.id === selectedCategory?.id}
                      onClick={() => handleCategorySelect(cat.id)}
                    >
                      {getShortCategoryName(cat)}
                    </Chip>
                  ))}
                </div>
              </>
            )}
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
