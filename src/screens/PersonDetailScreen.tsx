import { useMemo, useState } from 'react';
import { Avatar, DockedSheet, IconCircle, Pill, Row } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { buildPeople, firstName, remaining, shortDate, personPhone, whatsappReminder } from '../app/domain';
import { CatEmptyState, DarkHeader } from './ScreenFrame';
import { formatINR } from '../utils/financeIntelligence';
import type { DebtEntry } from '../types/finance';

export function PersonDetailScreen({ personId }: { personId?: string }) {
  const { pop, push, openSheet, showToast } = useNavigation();
  const { state, mutate } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);

  const person = useMemo(
    () => (state ? buildPeople(state).find((p) => p.id === personId) : undefined),
    [state, personId]
  );

  if (!person) {
    return (
      <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
        <DarkHeader title="Person" onBack={pop} />
        <CatEmptyState surface="dark" icon="people" message="Nothing open with this person" actionLabel="Back" onAction={pop} />
      </div>
    );
  }

  const open = person.entries.filter((e) => e.status === 'open' && remaining(e) > 0);
  const net = person.net;

  const settleAll = () => {
    const before = open;
    mutate((prev) => ({
      ...prev,
      debts: prev.debts.map((d) =>
        before.some((b) => b.id === d.id) ? { ...d, paidAmount: d.totalAmount, status: 'settled' } : d
      ),
    }));
    showToast(`Settled ${formatINR(Math.abs(net))} with ${firstName(person.name)}`, () =>
      mutate((prev) => ({
        ...prev,
        debts: prev.debts.map((d) => before.find((b) => b.id === d.id) ?? d),
      }))
    );
  };

  const settleOne = (entry: DebtEntry) => {
    mutate((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => (d.id === entry.id ? { ...d, paidAmount: d.totalAmount, status: 'settled' } : d)),
    }));
    showToast(`${entry.title} settled`, () =>
      mutate((prev) => ({ ...prev, debts: prev.debts.map((d) => (d.id === entry.id ? entry : d)) }))
    );
  };

  const deleteEntry = (entry: DebtEntry) => {
    mutate((prev) => ({ ...prev, debts: prev.debts.filter((d) => d.id !== entry.id) }));
    showToast(`${entry.title} deleted`, () => mutate((prev) => ({ ...prev, debts: [...prev.debts, entry] })));
  };

  const removePerson = () => {
    const all = person.entries;
    setMenuOpen(false);
    mutate((prev) => ({ ...prev, debts: prev.debts.filter((d) => !all.some((a) => a.id === d.id)) }));
    pop();
    showToast(`${firstName(person.name)} removed`, () => mutate((prev) => ({ ...prev, debts: [...prev.debts, ...all] })));
  };

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title={firstName(person.name)}
        onBack={pop}
        rightSlot={
          <IconCircle
            icon="more"
            size={42}
            iconSize={21}
            tone="dark"
            onClick={() => setMenuOpen((v) => !v)}
            ariaLabel="Person options"
          />
        }
      />

      {menuOpen && (
        <div className="absolute right-[18px] top-[calc(70px+env(safe-area-inset-top,0px))] z-30 rounded-[18px] bg-[var(--card-2)] p-[6px] min-w-[200px] shadow-[0_12px_30px_rgba(0,0,0,0.4)]">
          <button
            type="button"
            onClick={removePerson}
            className="intent-press w-full text-left px-[14px] py-[11px] rounded-[12px] bg-transparent border-0 text-[15px] font-medium text-[var(--danger)] cursor-pointer"
          >
            Remove {firstName(person.name)} and history
          </button>
        </div>
      )}

      <div className="text-center px-[24px] pt-[18px]">
        <div className="flex justify-center">
          <Avatar seed={person.seed} size={86} ring="card" />
        </div>
        <div className="text-[15px] font-medium text-[var(--grey)] mt-[12px]">
          {net > 0 ? `${firstName(person.name)} owes you` : net < 0 ? 'You owe' : 'All settled'}
        </div>
        <div className="intent-hero mt-[8px]">{formatINR(Math.abs(net))}</div>

        <div className="flex items-center justify-center gap-[8px] mt-[20px]">
          {net > 0 && (
            <Pill variant="light" leadingIcon="sms" onClick={() => whatsappReminder(person.name, net, person.latest?.title, personPhone(person.entries))}>
              Remind
            </Pill>
          )}
          {net < 0 && (
            <Pill variant="light" leadingIcon="qr" onClick={() => openSheet('pay', { payeeName: person.name, demoAmount: -net })}>
              Pay
            </Pill>
          )}
          {net !== 0 && (
            <Pill variant="dark" leadingIcon="check" onClick={settleAll}>
              Settle
            </Pill>
          )}
          <Pill variant="dark" leadingIcon="split" onClick={() => openSheet('split', { personId: person.id })}>
            Split
          </Pill>
        </div>
      </div>

      <DockedSheet top={398}>
        <div className="flex items-center justify-between px-[20px] pt-[14px] pb-[6px]">
          <span className="intent-section-title">Shared history</span>
          <span className="text-[13.5px] font-medium text-[var(--grey-2)]">
            {person.entries.length} {person.entries.length === 1 ? 'entry' : 'entries'} · hold to delete
          </span>
        </div>

        <div className="pb-[100px]">
          {person.entries.map((item, idx) => {
            const isOpen = item.status === 'open' && remaining(item) > 0;
            const toMe = item.direction === 'owed_to_me';
            const sub = [
              shortDate(item.createdAt.slice(0, 10)),
              isOpen ? (toMe ? 'they owe' : 'you owe') : 'settled',
              item.dueDate && isOpen ? `due ${shortDate(item.dueDate)}` : '',
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <Row
                key={item.id}
                index={idx}
                icon="split"
                iconTone="soft"
                intentDot={isOpen ? (toMe ? 'yellow' : 'blue') : undefined}
                title={item.title}
                subtitle={sub}
                amount={`${isOpen ? (toMe ? '+' : '−') : ''}${formatINR(isOpen ? remaining(item) : item.totalAmount)}`}
                amountTone={isOpen ? (toMe ? 'positive' : 'default') : 'muted'}
                onHoldDelete={() => deleteEntry(item)}
                onClick={() => {
                  if (isOpen) settleOne(item);
                  else if (item.linkedTransactionId && state?.transactions.some((t) => t.id === item.linkedTransactionId)) {
                    push('transaction-detail', { transactionId: item.linkedTransactionId });
                  }
                }}
              />
            );
          })}
          {open.length > 0 && (
            <p className="px-[20px] pt-[10px] text-[13px] text-[var(--grey-2)]">
              Tap an open entry once it's paid back.
            </p>
          )}
        </div>
      </DockedSheet>
    </div>
  );
}
