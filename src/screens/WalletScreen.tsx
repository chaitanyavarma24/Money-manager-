import { useMemo, useRef, useState } from 'react';
import {
  AmountInput,
  ChoiceChips,
  Chip,
  DockedSheet,
  Field,
  FormSheet,
  GlossyCard,
  Icon,
  Pill,
  TextInput,
  parseAmount,
} from '../design';
import { useNavigation } from '../app/sheets';
import { newId, useStore } from '../app/store';
import {
  ACCOUNT_KIND_LABEL,
  accountBalance,
  accountTag,
  cardSpentThisMonth,
  advanceDueDate,
  cardColor,
  daysUntil,
  goalPercent,
  monthlyEquivalent,
  shortDate,
  sortedBills,
} from '../app/domain';
import { CatEmptyState, formatRupeesParts } from './ScreenFrame';
import { formatINR } from '../utils/financeIntelligence';
import { getShortCategoryName, guessCategoryForMerchant, toLocalYmd } from '../utils/financeHelpers';
import type {
  PaymentAccount,
  PaymentKind,
  RecurringCadence,
  RecurringExpense,
  SavingsGoal,
} from '../types/finance';

type Editor =
  | { kind: 'account'; item?: PaymentAccount }
  | { kind: 'goal'; item?: SavingsGoal }
  | { kind: 'goal-add'; item: SavingsGoal }
  | { kind: 'bill'; item?: RecurringExpense }
  | null;

const CARD_BG: Record<string, string> = {
  yellow: 'var(--yellow)',
  mint: 'var(--mint)',
  blue: 'var(--blue)',
};

function DateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="date"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-[52px] rounded-[18px] bg-[var(--soft)] px-[16px] border-0 outline-none text-[17px] font-medium text-[var(--ink)]"
    />
  );
}

export function WalletScreen() {
  const { openSheet, showToast } = useNavigation();
  const { state, mutate, addTransaction, deleteTransaction } = useStore();
  const [editor, setEditor] = useState<Editor>(null);

  // Draft fields shared by the three forms
  const [dName, setDName] = useState('');
  const [dKind, setDKind] = useState<PaymentKind>('bank');
  const [dTag, setDTag] = useState('');
  const [dAmount, setDAmount] = useState('');
  const [dAmount2, setDAmount2] = useState('');
  const [dDate, setDDate] = useState('');
  const [dCadence, setDCadence] = useState<RecurringCadence>('monthly');
  const [dAccountId, setDAccountId] = useState('');
  const [dCategoryId, setDCategoryId] = useState('');
  const [dNote, setDNote] = useState('');
  const [catTouched, setCatTouched] = useState(false);

  const accounts = state?.accounts ?? [];
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [activeCard, setActiveCard] = useState(0);
  const onCarouselScroll = () => {
    const el = carouselRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    setActiveCard(Math.round(el.scrollLeft / (first.offsetWidth + 12)));
  };
  let knownTotal = 0;
  let unknownCount = 0;
  for (const a of accounts) {
    if (!state || a.kind === 'card') continue;
    const b = accountBalance(state, a.id);
    if (b === null) unknownCount += 1;
    else knownTotal += b;
  }
  const goals = useMemo(
    () => (state?.goals ?? []).slice().sort((a, b) => (a.status === b.status ? 0 : a.status === 'active' ? -1 : 1)),
    [state?.goals]
  );
  const bills = useMemo(() => (state ? sortedBills(state) : []), [state]);
  const expenseCategories = (state?.categories ?? []).filter((c) => c.type === 'expense');

  const openEditor = (next: NonNullable<Editor>) => {
    setDName('');
    setDTag('');
    setDAmount('');
    setDAmount2('');
    setDNote('');
    setDDate('');
    setDCadence('monthly');
    setDKind('bank');
    setDAccountId(accounts[0]?.id ?? '');
    setCatTouched(false);
    setDCategoryId(
      expenseCategories.find((c) => c.id === 'cat-utilities')?.id ?? expenseCategories[0]?.id ?? ''
    );
    if (next.kind === 'account' && next.item) {
      setDName(next.item.name);
      setDKind(next.item.kind);
      setDTag(next.item.lastFourDigits ?? '');
      const cur = state ? accountBalance(state, next.item.id) : null;
      setDAmount(cur !== null && next.item.kind !== 'card' ? String(cur) : '');
    }
    if (next.kind === 'goal' && next.item) {
      setDName(next.item.title);
      setDAmount(String(next.item.targetAmount));
      setDDate(next.item.targetDate ?? '');
      setDNote(next.item.destinationLabel);
    }
    if (next.kind === 'bill') {
      const d = new Date();
      d.setDate(d.getDate() + 7);
      setDDate(toLocalYmd(d));
      if (next.item) {
        setDName(next.item.title);
        setDAmount(String(next.item.amount));
        setDCadence(next.item.cadence);
        setDDate(next.item.nextDueDate);
        setDAccountId(next.item.accountId);
        setDCategoryId(next.item.categoryId);
        setCatTouched(true);
      }
    }
    setEditor(next);
  };

  /* ---------- Save handlers ---------- */

  const saveAccount = () => {
    const name = dName.trim();
    if (!name) return;
    const item = editor?.kind === 'account' ? editor.item : undefined;
    const typed = dAmount.trim() === '' ? null : Number.parseFloat(dAmount);
    const current = item && state ? accountBalance(state, item.id) : null;
    const changed = typed !== null && Number.isFinite(typed) && typed !== current;
    const next: PaymentAccount = {
      id: item?.id ?? newId('acc'),
      name,
      kind: dKind,
      openingBalance: item?.openingBalance ?? 0,
      lastFourDigits: dKind === 'cash' ? undefined : dTag.trim() || undefined,
      balanceAnchor:
        dKind === 'card'
          ? undefined
          : changed
            ? { amount: typed as number, at: new Date().toISOString(), source: 'you' }
            : item?.balanceAnchor,
    };
    mutate((prev) => ({
      ...prev,
      accounts: item ? prev.accounts.map((a) => (a.id === item.id ? next : a)) : [...prev.accounts, next],
    }));
    setEditor(null);
    showToast(item ? `${name} updated` : `${name} added`);
  };

  const removeAccount = (acc: PaymentAccount) => {
    const used = state?.transactions.some((t) => t.accountId === acc.id);
    if (used) {
      showToast(`${acc.name} has payments logged, so it stays`);
      return;
    }
    const index = accounts.findIndex((a) => a.id === acc.id);
    mutate((prev) => ({ ...prev, accounts: prev.accounts.filter((a) => a.id !== acc.id) }));
    setEditor(null);
    showToast(`${acc.name} removed`, () =>
      mutate((prev) => {
        const next = [...prev.accounts];
        next.splice(index, 0, acc);
        return { ...prev, accounts: next };
      })
    );
  };

  const saveGoal = () => {
    const title = dName.trim();
    const target = parseAmount(dAmount);
    if (!title || !target) return;
    const item = editor?.kind === 'goal' ? editor.item : undefined;
    const saved = item ? item.savedAmount : parseAmount(dAmount2);
    const next: SavingsGoal = {
      id: item?.id ?? newId('goal'),
      title,
      goalType: item?.goalType ?? 'savings',
      targetAmount: target,
      savedAmount: saved,
      destinationLabel: dNote.trim(),
      targetDate: dDate || undefined,
      status: saved >= target ? 'completed' : 'active',
      notes: item?.notes ?? '',
      createdAt: item?.createdAt ?? new Date().toISOString(),
    };
    mutate((prev) => ({
      ...prev,
      goals: item ? prev.goals.map((g) => (g.id === item.id ? next : g)) : [...prev.goals, next],
    }));
    setEditor(null);
    showToast(item ? `${title} updated` : `${title} created`);
  };

  const removeGoal = (goal: SavingsGoal) => {
    mutate((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== goal.id) }));
    setEditor(null);
    showToast(`${goal.title} deleted`, () => mutate((prev) => ({ ...prev, goals: [...prev.goals, goal] })));
  };

  const addToGoal = () => {
    if (editor?.kind !== 'goal-add') return;
    const goal = editor.item;
    const amt = parseAmount(dAmount);
    if (!amt) return;
    const saved = Math.round((goal.savedAmount + amt) * 100) / 100;
    mutate((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goal.id
          ? { ...g, savedAmount: saved, status: saved >= g.targetAmount ? 'completed' : 'active' }
          : g
      ),
    }));
    setEditor(null);
    showToast(
      saved >= goal.targetAmount ? `${goal.title} reached` : `${formatINR(amt)} added to ${goal.title}`,
      () => mutate((prev) => ({ ...prev, goals: prev.goals.map((g) => (g.id === goal.id ? goal : g)) }))
    );
  };

  const saveBill = () => {
    const title = dName.trim();
    const amount = parseAmount(dAmount);
    if (!title || !amount || !dDate) return;
    const item = editor?.kind === 'bill' ? editor.item : undefined;
    const cat = expenseCategories.find((c) => c.id === dCategoryId);
    const next: RecurringExpense = {
      id: item?.id ?? newId('rec'),
      title,
      amount,
      type: 'expense',
      categoryId: dCategoryId,
      accountId: dAccountId,
      intent: item?.intent ?? cat?.defaultIntent ?? 'necessity',
      isPlanned: true,
      cadence: dCadence,
      nextDueDate: dDate,
      dayOfMonth: Number(dDate.slice(8, 10)),
      remindDaysBefore: item?.remindDaysBefore ?? 2,
      isActive: item?.isActive ?? true,
    };
    mutate((prev) => ({
      ...prev,
      recurring: item ? prev.recurring.map((r) => (r.id === item.id ? next : r)) : [...prev.recurring, next],
    }));
    setEditor(null);
    showToast(item ? `${title} updated` : `${title} added`);
  };

  const removeBill = (bill: RecurringExpense) => {
    mutate((prev) => ({ ...prev, recurring: prev.recurring.filter((r) => r.id !== bill.id) }));
    setEditor(null);
    showToast(`${bill.title} removed`, () =>
      mutate((prev) => ({ ...prev, recurring: [...prev.recurring, bill] }))
    );
  };

  const toggleBillPaused = (bill: RecurringExpense) => {
    mutate((prev) => ({
      ...prev,
      recurring: prev.recurring.map((r) => (r.id === bill.id ? { ...r, isActive: !r.isActive } : r)),
    }));
    setEditor(null);
    showToast(bill.isActive ? `${bill.title} paused` : `${bill.title} resumed`);
  };

  const markBillPaid = (bill: RecurringExpense) => {
    const tx = addTransaction({
      type: 'expense',
      amount: bill.amount,
      title: bill.title,
      categoryId: bill.categoryId,
      accountId: bill.accountId,
      intent: bill.intent,
      source: 'recurring',
    });
    const nextDue = advanceDueDate(bill);
    mutate((prev) => ({
      ...prev,
      transactions: tx
        ? prev.transactions.map((t) => (t.id === tx.id ? { ...t, recurringRuleId: bill.id } : t))
        : prev.transactions,
      recurring: prev.recurring.map((r) => (r.id === bill.id ? { ...r, nextDueDate: nextDue } : r)),
    }));
    showToast(`${bill.title} logged · next due ${shortDate(nextDue)}`, () => {
      if (tx) deleteTransaction(tx.id);
      mutate((prev) => ({
        ...prev,
        recurring: prev.recurring.map((r) => (r.id === bill.id ? { ...r, nextDueDate: bill.nextDueDate } : r)),
      }));
    });
  };

  /* ---------- Derived numbers ---------- */

  const goalsSaved = goals.reduce((s, g) => s + g.savedAmount, 0);
  const activeBills = bills.filter((b) => b.isActive);
  const dueSoon = activeBills.filter((b) => daysUntil(b.nextDueDate) <= 7);
  const dueSoonTotal = dueSoon.reduce((s, b) => s + b.amount, 0);
  const monthlyTotal = activeBills.reduce((s, b) => s + monthlyEquivalent(b), 0);

  const headerCta = 'Add account';
  const onHeaderCta = () => openEditor({ kind: 'account' });

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden flex flex-col">
      {/* Header */}
      <div
        style={{ paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' }}
        className="flex items-center justify-between px-[24px] mb-[20px] shrink-0"
      >
        <h1 className="intent-screen-title">Wallet</h1>
        <Pill variant="header" onClick={onHeaderCta}>
          {headerCta}
        </Pill>
      </div>

      {/* Accounts */}
      <div className="px-[24px] -mt-[6px] mb-[14px] shrink-0 flex items-baseline justify-between">
        <span className="text-[15px] text-[var(--grey)]">
          {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
          {unknownCount > 0 ? ` · ${unknownCount} need a balance` : ''}
        </span>
        <span className="text-[17px] font-semibold tabular-nums">{formatINR(knownTotal)}</span>
      </div>
      {(
        <div
          ref={carouselRef}
          onScroll={onCarouselScroll}
          className="flex gap-[12px] overflow-x-auto snap-x snap-mandatory no-scrollbar px-[24px] pb-[30px] shrink-0"
        >
          {accounts.length === 0 && (
            <CatEmptyState
              surface="dark"
              icon="card"
              hint="Add your bank, card or cash. Bank SMS can fill balances for you."
              message="No accounts yet"
              actionLabel="Add account"
              onAction={() => openEditor({ kind: 'account' })}
            />
          )}
          {state &&
            accounts.map((acc, i) => {
              const color = cardColor(i);
              const bal = acc.kind === 'card' ? null : accountBalance(state, acc.id);
              const shown = acc.kind === 'card' ? cardSpentThisMonth(state, acc.id) : bal ?? 0;
              const { whole, decimals } = formatRupeesParts(shown);
              const negative = bal !== null && bal < 0;
              const anchor = acc.balanceAnchor;
              return (
                <div key={acc.id} className="snap-center shrink-0 w-[calc(100%-28px)] max-w-[372px]">
                  <GlossyCard color={color} index={i} height={150} radius={24} overflowVisible>
                    <div className="p-[18px_20px] h-full flex flex-col justify-between">
                      <button
                        type="button"
                        onClick={() => openEditor({ kind: 'account', item: acc })}
                        className="text-left bg-transparent border-0 p-0 cursor-pointer text-inherit"
                      >
                        <div className="flex justify-between gap-3 text-[17px] font-medium">
                          <span className="truncate">
                            {acc.name}
                            {acc.name.trim().toLowerCase() !== ACCOUNT_KIND_LABEL[acc.kind].toLowerCase() && (
                              <span className="opacity-55 max-[380px]:hidden"> · {ACCOUNT_KIND_LABEL[acc.kind]}</span>
                            )}
                          </span>
                          <span className="shrink-0">{accountTag(acc)}</span>
                        </div>
                        {acc.kind !== 'card' && bal === null ? (
                          <div className="mt-[12px]">
                            <div className="text-[24px] font-semibold tracking-[-0.6px] leading-none">Set balance</div>
                            <div className="text-[13px] opacity-60 mt-[6px]">Tap to type it, or the next bank SMS fills it in</div>
                          </div>
                        ) : (
                          <>
                            <div className="text-[30px] font-semibold tracking-[-0.8px] mt-[14px] leading-none tabular-nums">
                              {negative ? '−' : ''}₹{whole}
                              <small className="text-[17px] opacity-55">.{decimals}</small>
                            </div>
                            <div className="text-[12.5px] opacity-60 mt-[6px] pr-[56px] truncate">
                              {acc.kind === 'card'
                                ? 'spent on this card this month'
                                : anchor
                                  ? `${anchor.source === 'sms' ? 'From bank SMS' : 'You set it'} · ${shortDate(anchor.at.slice(0, 10))}`
                                  : acc.kind === 'cash'
                                    ? 'cash in hand, from what you logged'
                                    : 'from the balance you set'}
                            </div>
                          </>
                        )}
                      </button>

                      <div className="absolute left-[12px] bottom-[-14px] flex gap-[10px] z-20">
                        {(
                          [
                            ['plus', 'Log payment', () => openSheet('log')],
                            ['list', 'Transactions', () => openSheet('ledger')],
                            ['edit', `Edit ${acc.name}`, () => openEditor({ kind: 'account', item: acc })],
                          ] as const
                        ).map(([icon, label, action]) => (
                          <button
                            key={icon}
                            type="button"
                            onClick={action}
                            aria-label={label}
                            style={{
                              backgroundColor: CARD_BG[color],
                              filter: 'brightness(0.88)',
                              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 10px rgba(0,0,0,0.18)',
                            }}
                            className="intent-press w-[44px] h-[44px] rounded-full grid place-items-center border-0 cursor-pointer"
                          >
                            <Icon name={icon} size={19} />
                          </button>
                        ))}
                      </div>

                      <svg
                        viewBox="0 0 46 28"
                        className="absolute right-[18px] bottom-[20px] w-[46px] h-[28px] pointer-events-none"
                        aria-hidden="true"
                      >
                        <circle cx="14" cy="14" r="12" fill="currentColor" opacity="0.35" />
                        <circle cx="30" cy="14" r="12" fill="currentColor" opacity="0.18" />
                      </svg>
                    </div>
                  </GlossyCard>
                </div>
              );
            })}
        </div>
      )}
      {accounts.length > 1 && (
        <div className="flex justify-center gap-[6px] -mt-[14px] mb-[4px] shrink-0">
          {accounts.map((a, i) => (
            <span
              key={a.id}
              className="h-[6px] rounded-full transition-all duration-300"
              style={{ width: i === activeCard ? 18 : 6, backgroundColor: i === activeCard ? 'var(--white)' : 'var(--grey-dark)' }}
            />
          ))}
        </div>
      )}

      {/* Bills and goals, always visible */}
      {(
        <>
          <DockedSheet top="clamp(316px, 41dvh, 344px)">
            <div className="pb-[120px]">
              <div className="flex items-center justify-between px-[20px] pt-[16px] pb-[4px]">
                <div>
                  <div className="intent-section-title">Bills coming up</div>
                  <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px] tabular-nums">
                    {activeBills.length === 0
                      ? 'Rent, phone, OTT, EMIs'
                      : `${formatINR(dueSoonTotal)} this week · ${formatINR(Math.round(monthlyTotal), { compact: true })}/month`}
                  </div>
                </div>
                <Chip active onClick={() => openEditor({ kind: 'bill' })}>
                  <Icon name="plus" size={14} />
                  Bill
                </Chip>
              </div>
              {bills.length === 0 && (
                <button
                  type="button"
                  onClick={() => openEditor({ kind: 'bill' })}
                  className="intent-press mx-[20px] mt-[10px] w-[calc(100%-40px)] rounded-[20px] border-2 border-dashed border-[var(--grey-border)] bg-transparent p-[16px] text-left cursor-pointer"
                >
                  <div className="text-[15.5px] font-semibold text-[var(--ink-2)]">Add your first bill</div>
                  <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px]">You get a reminder before it’s due, and Paid logs it in one tap.</div>
                </button>
              )}

              {bills.map((bill) => {
                const days = daysUntil(bill.nextDueDate);
                const due = new Date(`${bill.nextDueDate}T00:00:00`);
                const top = days >= 0 && days < 7 ? due.toLocaleDateString('en-IN', { weekday: 'short' }) : due.toLocaleDateString('en-IN', { month: 'short' });
                const payable = bill.isActive && days <= 7;
                const acc = accounts.find((a) => a.id === bill.accountId);
                const when =
                  !bill.isActive ? 'Paused' : days < 0 ? `${-days}d overdue` : days === 0 ? 'Due today' : `in ${days}d`;
                return (
                  <div
                    key={bill.id}
                    style={{ opacity: bill.isActive ? 1 : 0.45 }}
                    className="flex items-center gap-[14px] px-[20px] py-[10px]"
                  >
                    <button
                      type="button"
                      onClick={() => openEditor({ kind: 'bill', item: bill })}
                      className="intent-press flex-1 min-w-0 flex items-center gap-[14px] bg-transparent border-0 p-0 text-left cursor-pointer"
                    >
                      <div
                        className={`w-[52px] h-[56px] rounded-[16px] text-center pt-[7px] shrink-0 ${
                          payable ? 'bg-[var(--ink)] text-[var(--white)]' : 'bg-[var(--soft)] text-[var(--ink-2)]'
                        }`}
                      >
                        <div className="text-[12px] opacity-70">{top}</div>
                        <div className="text-[20px] font-bold leading-[1.1]">{due.getDate()}</div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[17px] font-medium text-[var(--ink-2)] truncate">{bill.title}</div>
                        <div
                          className={`text-[13.5px] mt-[2px] truncate ${
                            days < 0 && bill.isActive ? 'text-[var(--danger)]' : 'text-[var(--grey-2)]'
                          }`}
                        >
                          {when} · {bill.cadence === 'monthly' ? 'Monthly' : bill.cadence === 'weekly' ? 'Weekly' : 'Yearly'}
                          {acc ? ` · ${acc.name}` : ''}
                        </div>
                      </div>
                    </button>

                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-medium text-[var(--ink-2)] tabular-nums">{formatINR(bill.amount)}</div>
                      <div className="mt-[6px]">
                        {payable ? (
                          <Chip active onClick={() => markBillPaid(bill)}>
                            Paid
                          </Chip>
                        ) : !bill.isActive ? (
                          <Chip onClick={() => toggleBillPaused(bill)}>
                            <Icon name="pause" size={14} />
                            Paused
                          </Chip>
                        ) : (
                          <Chip className="!bg-[var(--soft)] !text-[var(--grey-icon)]">{shortDate(bill.nextDueDate)}</Chip>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Goals: smaller, last */}
              <div className="flex items-center justify-between px-[20px] pt-[26px] pb-[6px]">
                <div>
                  <div className="intent-section-title">Goals</div>
                  {goals.length > 0 && (
                    <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px] tabular-nums">{formatINR(goalsSaved)} set aside</div>
                  )}
                </div>
                <Chip onClick={() => openEditor({ kind: 'goal' })}>
                  <Icon name="plus" size={14} />
                  Goal
                </Chip>
              </div>
              {goals.length === 0 && (
                <p className="px-[20px] text-[13.5px] text-[var(--grey-2)]">Saving for a phone or a trip? Track it here.</p>
              )}
              {goals.map((goal, i) => {
                const pct = goalPercent(goal);
                const done = goal.status === 'completed';
                const color = cardColor(i);
                return (
                  <div key={goal.id} className="flex items-center gap-[14px] px-[20px] py-[10px]" style={{ opacity: done ? 0.55 : 1 }}>
                    <button
                      type="button"
                      onClick={() => openEditor({ kind: 'goal', item: goal })}
                      className="intent-press flex-1 min-w-0 bg-transparent border-0 p-0 text-left cursor-pointer"
                    >
                      <div className="flex items-baseline justify-between gap-[10px]">
                        <span className="text-[16.5px] font-medium text-[var(--ink-2)] truncate">{goal.title}</span>
                        <span className="text-[14px] text-[var(--grey-2)] tabular-nums whitespace-nowrap">
                          {formatINR(goal.savedAmount, { compact: true })} / {formatINR(goal.targetAmount, { compact: true })}
                        </span>
                      </div>
                      <div className="h-[8px] rounded-[4px] bg-[var(--soft)] mt-[8px] overflow-hidden">
                        <div className="h-full rounded-[4px]" style={{ width: `${pct}%`, backgroundColor: CARD_BG[color] }} />
                      </div>
                      <div className="text-[12.5px] text-[var(--grey-2)] mt-[5px]">
                        {done ? 'Reached' : `${pct}%${goal.targetDate ? ` · by ${shortDate(goal.targetDate)}` : ''}`}
                      </div>
                    </button>
                    {!done && (
                      <button
                        type="button"
                        onClick={() => openEditor({ kind: 'goal-add', item: goal })}
                        aria-label={`Add money to ${goal.title}`}
                        className="intent-press w-[40px] h-[40px] rounded-full bg-[var(--ink)] text-[var(--yellow)] grid place-items-center border-0 cursor-pointer shrink-0"
                      >
                        <Icon name="plus" size={18} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </DockedSheet>
        </>
      )}

      {/* ---------- Forms ---------- */}

      <FormSheet
        open={editor?.kind === 'account'}
        title={editor?.kind === 'account' && editor.item ? 'Edit account' : 'Add account'}
        onClose={() => setEditor(null)}
        onSave={saveAccount}
        saveLabel={editor?.kind === 'account' && editor.item ? 'Save account' : 'Add account'}
        saveDisabled={!dName.trim()}
        onRemove={editor?.kind === 'account' && editor.item ? () => removeAccount(editor.item!) : undefined}
      >
        <Field label="Name">
          <TextInput value={dName} onChange={setDName} placeholder="SBI Savings" autoFocus={!editor?.item} />
        </Field>
        <Field label="Type">
          <ChoiceChips<PaymentKind>
            value={dKind}
            onChange={setDKind}
            options={[
              { value: 'bank', label: 'Bank' },
              { value: 'upi', label: 'UPI' },
              { value: 'card', label: 'Card' },
              { value: 'cash', label: 'Cash' },
            ]}
          />
        </Field>
        {dKind !== 'cash' && (
          <Field label={dKind === 'upi' ? 'UPI handle' : 'Last 4 digits'} hint="matches bank SMS">
            <TextInput
              value={dTag}
              onChange={(v) => setDTag(dKind === 'upi' ? v.replace(/^@/, '') : v.replace(/\D/g, '').slice(0, 4))}
              placeholder={dKind === 'upi' ? 'okaxis' : '4821'}
              maxLength={dKind === 'upi' ? 20 : 4}
            />
          </Field>
        )}
        {dKind !== 'card' && (
          <Field label="Balance right now" hint={dKind === 'cash' ? 'in your wallet' : 'bank SMS keeps it updated'}>
            <AmountInput value={dAmount} onChange={setDAmount} placeholder="skip if unsure" />
          </Field>
        )}
      </FormSheet>

      <FormSheet
        open={editor?.kind === 'goal'}
        title={editor?.kind === 'goal' && editor.item ? 'Edit goal' : 'New goal'}
        onClose={() => setEditor(null)}
        onSave={saveGoal}
        saveLabel={editor?.kind === 'goal' && editor.item ? 'Save goal' : 'Create goal'}
        saveDisabled={!dName.trim() || !parseAmount(dAmount)}
        onRemove={editor?.kind === 'goal' && editor.item ? () => removeGoal(editor.item!) : undefined}
        removeLabel="Delete"
        topOffset={110}
      >
        <Field label="What for">
          <TextInput value={dName} onChange={setDName} placeholder="New phone" autoFocus={!editor?.item} />
        </Field>
        <Field label="Target">
          <AmountInput value={dAmount} onChange={setDAmount} placeholder="30000" />
        </Field>
        {!(editor?.kind === 'goal' && editor.item) && (
          <Field label="Already saved" hint="optional">
            <AmountInput value={dAmount2} onChange={setDAmount2} />
          </Field>
        )}
        <Field label="By when" hint="optional">
          <DateInput value={dDate} onChange={setDDate} />
        </Field>
        <Field label="Where it sits" hint="optional">
          <TextInput value={dNote} onChange={setDNote} placeholder="SBI RD, Zerodha, piggy bank" />
        </Field>
      </FormSheet>

      <FormSheet
        open={editor?.kind === 'goal-add'}
        title={editor?.kind === 'goal-add' ? `Add to ${editor.item.title}` : 'Add money'}
        onClose={() => setEditor(null)}
        onSave={addToGoal}
        saveLabel={parseAmount(dAmount) ? `Add ${formatINR(parseAmount(dAmount))}` : 'Add money'}
        saveDisabled={!parseAmount(dAmount)}
        topOffset={330}
      >
        <Field
          label="Amount"
          hint={
            editor?.kind === 'goal-add'
              ? `${formatINR(Math.max(0, editor.item.targetAmount - editor.item.savedAmount))} to go`
              : undefined
          }
        >
          <AmountInput value={dAmount} onChange={setDAmount} autoFocus />
        </Field>
        <div className="flex gap-[7px] -mt-[8px]">
          {[500, 1000, 2000, 5000].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setDAmount(String(v))}
              className="intent-press h-[32px] px-[12px] rounded-full bg-[var(--soft-2)] text-[var(--ink-2)] text-[13px] font-semibold border-0 cursor-pointer tabular-nums"
            >
              {formatINR(v)}
            </button>
          ))}
        </div>
      </FormSheet>

      <FormSheet
        open={editor?.kind === 'bill'}
        title={editor?.kind === 'bill' && editor.item ? 'Edit bill' : 'Add bill'}
        onClose={() => setEditor(null)}
        onSave={saveBill}
        saveLabel={editor?.kind === 'bill' && editor.item ? 'Save bill' : 'Add bill'}
        saveDisabled={!dName.trim() || !parseAmount(dAmount) || !dDate}
        onRemove={editor?.kind === 'bill' && editor.item ? () => removeBill(editor.item!) : undefined}
        topOffset={64}
      >
        <Field label="Bill">
          <TextInput
            value={dName}
            onChange={(v) => {
              setDName(v);
              // Pick the obvious category from the name (rent -> Housing) until the user chooses one.
              if (!catTouched && v.trim().length > 2) {
                const g = guessCategoryForMerchant(v, 'expense', state?.categories ?? []);
                if (g && g.id !== 'cat-groceries') setDCategoryId(g.id);
              }
            }}
            placeholder="Room rent"
            autoFocus={!editor?.item}
          />
        </Field>
        <Field label="Amount">
          <AmountInput value={dAmount} onChange={setDAmount} />
        </Field>
        <Field label="Repeats">
          <ChoiceChips<RecurringCadence>
            value={dCadence}
            onChange={setDCadence}
            options={[
              { value: 'monthly', label: 'Monthly' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'yearly', label: 'Yearly' },
            ]}
          />
        </Field>
        <Field label="Next due">
          <DateInput value={dDate} onChange={setDDate} />
        </Field>
        <Field label="Paid from">
          <ChoiceChips<string>
            value={dAccountId}
            onChange={setDAccountId}
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
          />
        </Field>
        <Field label="Category">
          <ChoiceChips<string>
            value={dCategoryId}
            onChange={(v) => {
              setCatTouched(true);
              setDCategoryId(v);
            }}
            options={expenseCategories.map((c) => ({ value: c.id, label: getShortCategoryName(c) }))}
          />
        </Field>
        {editor?.kind === 'bill' && editor.item && (
          <button
            type="button"
            onClick={() => toggleBillPaused(editor.item!)}
            className="intent-press h-[46px] rounded-full bg-[var(--soft)] text-[var(--ink-2)] text-[15px] font-semibold border-0 cursor-pointer"
          >
            {editor.item.isActive ? 'Pause this bill' : 'Resume this bill'}
          </button>
        )}
      </FormSheet>
    </div>
  );
}
