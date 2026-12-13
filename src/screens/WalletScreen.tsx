import { useMemo, useState } from 'react';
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
  Segmented,
  TextInput,
  parseAmount,
} from '../design';
import { useNavigation } from '../app/sheets';
import { newId, useStore } from '../app/store';
import type { WalletSegment } from '../app/routes';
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
import { getShortCategoryName, toLocalYmd } from '../utils/financeHelpers';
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
  const { walletSegment, setWalletSegment, openSheet, showToast } = useNavigation();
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

  const accounts = state?.accounts ?? [];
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
    setDCategoryId(expenseCategories[0]?.id ?? '');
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
  const dueParts = formatRupeesParts(dueSoonTotal);

  const headerCta =
    walletSegment === 'accounts' ? 'Add account' : walletSegment === 'goals' ? 'New goal' : 'Add bill';
  const onHeaderCta = () =>
    openEditor(walletSegment === 'accounts' ? { kind: 'account' } : walletSegment === 'goals' ? { kind: 'goal' } : { kind: 'bill' });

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

      {/* Segment switch */}
      <div className="px-[24px] mb-[18px] shrink-0">
        <Segmented<WalletSegment>
          surface="dark"
          value={walletSegment}
          onChange={setWalletSegment}
          options={[
            { value: 'accounts', label: 'Accounts' },
            { value: 'goals', label: 'Goals' },
            { value: 'bills', label: 'Bills' },
          ]}
        />
      </div>

      {/* Accounts */}
      {walletSegment === 'accounts' && (
        <div className="overflow-y-auto no-scrollbar pb-[120px] flex-1 min-h-0">
          {accounts.length === 0 && (
            <CatEmptyState
              surface="dark"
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
                <div key={acc.id} className="mx-[24px] mb-[26px]">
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
                            <span className="opacity-55"> · {ACCOUNT_KIND_LABEL[acc.kind]}</span>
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
                            <div className="text-[12.5px] opacity-60 mt-[6px]">
                              {acc.kind === 'card'
                                ? 'spent on this card this month'
                                : anchor
                                  ? `${anchor.source === 'sms' ? 'from bank SMS' : 'you set it'} ${shortDate(anchor.at.slice(0, 10))} · kept up to date`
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

      {/* Goals */}
      {walletSegment === 'goals' && (
        <div className="overflow-y-auto no-scrollbar pb-[120px] flex-1 min-h-0">
          {goals.length === 0 ? (
            <CatEmptyState
              surface="dark"
              message="Saving for something? Give it a goal."
              actionLabel="New goal"
              onAction={() => openEditor({ kind: 'goal' })}
            />
          ) : (
            <div className="px-[24px] pb-[18px] text-[15px] text-[var(--grey)]">
              Set aside <b className="text-[var(--white)] text-[17px]">{formatINR(goalsSaved)}</b> across{' '}
              {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
            </div>
          )}
          {goals.map((goal, i) => {
            const color = cardColor(i);
            const pct = goalPercent(goal);
            const done = goal.status === 'completed';
            return (
              <div key={goal.id} className="mx-[16px] mb-[22px]" style={{ opacity: done ? 0.7 : 1 }}>
                <GlossyCard color={color} index={i} height={176} radius={28}>
                  <div className="p-[18px_20px] h-full flex flex-col justify-between">
                    <button
                      type="button"
                      onClick={() => openEditor({ kind: 'goal', item: goal })}
                      className="text-left bg-transparent border-0 p-0 cursor-pointer text-inherit pr-[56px]"
                    >
                      <div className="flex justify-between gap-3 text-[16.5px] font-semibold">
                        <span className="truncate">{goal.title}</span>
                        <span className="opacity-60 font-medium shrink-0">
                          {done ? 'done' : goal.targetDate ? `by ${shortDate(goal.targetDate)}` : `${pct}%`}
                        </span>
                      </div>
                      <div className="text-[14px] opacity-60 mt-[2px] truncate">
                        {goal.destinationLabel || 'Tap to add where it sits'}
                      </div>
                      <div className="text-[30px] font-bold tracking-[-0.8px] mt-[14px] leading-none tabular-nums">
                        {formatINR(goal.savedAmount)}
                        <span className="text-[16px] opacity-50 font-semibold"> of {formatINR(goal.targetAmount)}</span>
                      </div>
                    </button>

                    <div className="h-[8px] rounded-[4px] overflow-hidden" style={{ backgroundColor: 'rgba(0,0,0,0.14)' }}>
                      <div className="h-full rounded-[4px]" style={{ width: `${pct}%`, backgroundColor: 'currentColor' }} />
                    </div>

                    {!done && (
                      <button
                        type="button"
                        onClick={() => {
                          openEditor({ kind: 'goal-add', item: goal });
                        }}
                        aria-label={`Add money to ${goal.title}`}
                        style={{
                          backgroundColor: color === 'blue' ? 'var(--white)' : color === 'mint' ? 'var(--mint-ink)' : 'var(--ink)',
                          color: color === 'blue' ? 'var(--blue)' : color === 'mint' ? 'var(--mint)' : 'var(--yellow)',
                        }}
                        className="intent-press absolute right-[16px] top-[58px] w-[44px] h-[44px] rounded-full grid place-items-center border-0 cursor-pointer"
                      >
                        <Icon name="plus" size={20} />
                      </button>
                    )}
                  </div>
                </GlossyCard>
              </div>
            );
          })}
        </div>
      )}

      {/* Bills */}
      {walletSegment === 'bills' && (
        <>
          <div className="px-[24px] pt-[6px]">
            <div className="text-[17px] font-medium text-[var(--grey)]">Due in next 7 days</div>
            <div className="intent-hero !text-[46px] mt-[8px]">
              ₹{dueParts.whole}
              <small className="intent-hero-decimals">.{dueParts.decimals}</small>
            </div>
            <div className="text-[15px] text-[var(--grey)] mt-[10px]">
              {activeBills.length === 0
                ? 'Add rent, phone, OTT and EMIs to see them coming'
                : `${dueSoon.length} ${dueSoon.length === 1 ? 'bill' : 'bills'} · ${formatINR(Math.round(monthlyTotal))} a month in total`}
            </div>
          </div>

          <DockedSheet top="clamp(296px, 37.7dvh, 318px)">
            <div className="pb-[120px]">
              {bills.length === 0 ? (
                <CatEmptyState
                  message="No bills yet"
                  actionLabel="Add bill"
                  onAction={() => openEditor({ kind: 'bill' })}
                  className="pt-[24px]"
                />
              ) : (
                <div className="flex justify-between px-[20px] pt-[14px] pb-[2px] text-[14px] font-semibold text-[var(--grey-2)]">
                  <span>Upcoming</span>
                  <span>Paid logs it for you</span>
                </div>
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
          <TextInput value={dName} onChange={setDName} placeholder="Room rent" autoFocus={!editor?.item} />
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
            onChange={setDCategoryId}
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
