import { useMemo, useState } from 'react';
import { AmountInput, ChoiceChips, Chip, Field, FormSheet, Icon, TextInput, parseAmount } from '../design';
import { useNavigation } from '../app/sheets';
import { newId, useStore } from '../app/store';
import { advanceDueDate, daysUntil, monthlyEquivalent, shortDate, sortedBills } from '../app/domain';
import { formatINR } from '../utils/financeIntelligence';
import { getShortCategoryName, guessCategoryForMerchant, toLocalYmd } from '../utils/financeHelpers';
import type { RecurringCadence, RecurringExpense } from '../types/finance';

/*
 * Bills you pay every month (rent, phone, OTT, EMIs): the list, Paid, and the editor.
 * Lives next to splits on the People page, so everything you owe or are owed is in one place.
 */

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

export function billsSummary(bills: RecurringExpense[]) {
  const active = bills.filter((b) => b.isActive);
  const dueSoonTotal = active.filter((b) => daysUntil(b.nextDueDate) <= 7).reduce((s, b) => s + b.amount, 0);
  const monthlyTotal = active.reduce((s, b) => s + monthlyEquivalent(b), 0);
  return { active, dueSoonTotal, monthlyTotal };
}

export function BillsPanel() {
  const { showToast } = useNavigation();
  const { state, mutate, addTransaction, deleteTransaction } = useStore();
  const accounts = state?.accounts ?? [];
  const bills = useMemo(() => (state ? sortedBills(state) : []), [state]);
  const expenseCategories = (state?.categories ?? []).filter((c) => c.type === 'expense');
  const { active: activeBills, dueSoonTotal, monthlyTotal } = billsSummary(bills);

  const [editor, setEditor] = useState<{ kind: 'bill'; item?: RecurringExpense } | null>(null);
  const [dName, setDName] = useState('');
  const [dAmount, setDAmount] = useState('');
  const [dDate, setDDate] = useState('');
  const [dCadence, setDCadence] = useState<RecurringCadence>('monthly');
  const [dAccountId, setDAccountId] = useState('');
  const [dCategoryId, setDCategoryId] = useState('');
  const [catTouched, setCatTouched] = useState(false);

  const openEditor = (next: { kind: 'bill'; item?: RecurringExpense }) => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    setDName(next.item?.title ?? '');
    setDAmount(next.item ? String(next.item.amount) : '');
    setDCadence(next.item?.cadence ?? 'monthly');
    setDDate(next.item?.nextDueDate ?? toLocalYmd(d));
    setDAccountId(next.item?.accountId ?? accounts[0]?.id ?? '');
    setDCategoryId(
      next.item?.categoryId ?? expenseCategories.find((c) => c.id === 'cat-utilities')?.id ?? expenseCategories[0]?.id ?? ''
    );
    setCatTouched(Boolean(next.item));
    setEditor(next);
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

  return (
    <>
    <div>
      <div className="flex items-center justify-between px-[20px] pt-[6px] pb-[4px]">
        <div className="text-[13.5px] text-[var(--grey-2)] tabular-nums">
          {activeBills.length === 0
            ? 'Rent, phone, OTT, EMIs'
            : `${formatINR(dueSoonTotal)} this week · ${formatINR(Math.round(monthlyTotal), { compact: true })}/month`}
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

    </div>
    <FormSheet
        open={editor !== null}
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
    </>
  );
}
