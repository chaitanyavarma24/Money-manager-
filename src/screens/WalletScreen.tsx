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
  cardColor,
  goalPercent,
  shortDate,
} from '../app/domain';
import { CatEmptyState, formatRupeesParts } from './ScreenFrame';
import { formatINR } from '../utils/financeIntelligence';

import type {
  PaymentAccount,
  PaymentKind,
  SavingsGoal,
} from '../types/finance';

type Editor =
  | { kind: 'account'; item?: PaymentAccount }
  | { kind: 'goal'; item?: SavingsGoal }
  | { kind: 'goal-add'; item: SavingsGoal }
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
  const { state, mutate } = useStore();
  const [editor, setEditor] = useState<Editor>(null);

  // Draft fields shared by the three forms
  const [dName, setDName] = useState('');
  const [dKind, setDKind] = useState<PaymentKind>('bank');
  const [dTag, setDTag] = useState('');
  const [dAmount, setDAmount] = useState('');
  const [dAmount2, setDAmount2] = useState('');
  const [dDate, setDDate] = useState('');
  const [dNote, setDNote] = useState('');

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

  const openEditor = (next: NonNullable<Editor>) => {
    setDName('');
    setDTag('');
    setDAmount('');
    setDAmount2('');
    setDNote('');
    setDDate('');
    setDKind('bank');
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

  /* ---------- Derived numbers ---------- */

  const goalsSaved = goals.reduce((s, g) => s + g.savedAmount, 0);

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
              {/* Goals (bills moved to the People page, next to splits) */}
              <div className="flex items-center justify-between px-[20px] pt-[16px] pb-[6px]">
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

    </div>
  );
}
