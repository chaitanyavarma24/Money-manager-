import { useMemo, useState } from 'react';
import { Avatar, Icon, ModalSheet, Segmented, SwipeToConfirm } from '../design';
import { useNavigation } from '../app/sheets';
import { newId, useStore } from '../app/store';
import { buildPeople, firstName, nameSeed, personId as toPersonId, shortDate } from '../app/domain';
import { isNativeAndroidApp, pickPhoneContact, tenDigitMobile } from '../services/androidBridge';
import { formatINR } from '../utils/financeIntelligence';
import { toLocalYmd } from '../utils/financeHelpers';
import type { DebtEntry } from '../types/finance';

type Direction = 'they-owe' | 'i-owe';
type Mode = 'equal' | 'custom' | 'half';

interface Candidate {
  id: string;
  name: string;
  seed: number;
}

const DUE_OPTIONS = [0, 3, 7, 14] as const;

export function SplitSheetScreen({ personId, transactionId }: { personId?: string; transactionId?: string }) {
  const { pop, showToast } = useNavigation();
  const { state, mutate, addTransaction } = useStore();

  const linkedTx = transactionId ? state?.transactions.find((t) => t.id === transactionId) : undefined;
  const known = useMemo<Candidate[]>(
    () => (state ? buildPeople(state).map((p) => ({ id: p.id, name: p.name, seed: p.seed })) : []),
    [state]
  );

  const [extra, setExtra] = useState<Candidate[]>([]);
  // Numbers of people picked from contacts, so Remind can open their own WhatsApp chat
  const [phones, setPhones] = useState<Record<string, string>>({});
  const candidates = useMemo(() => {
    const seen = new Set<string>();
    const all = [...known, ...extra].filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
    const pinned = all.find((c) => c.id === personId);
    const rest = all.filter((c) => c.id !== personId);
    return pinned ? [pinned, ...rest] : all;
  }, [known, extra, personId]);

  const [direction, setDirection] = useState<Direction>('they-owe');
  const [mode, setMode] = useState<Mode>('equal');
  const [selectedIds, setSelectedIds] = useState<string[]>(personId ? [personId] : []);
  const [title, setTitle] = useState(linkedTx?.title ?? '');
  const [totalText, setTotalText] = useState(linkedTx ? String(linkedTx.amount) : '');
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [dueIdx, setDueIdx] = useState(2);
  const [logShare, setLogShare] = useState(!linkedTx);
  const [accountIdx, setAccountIdx] = useState(0);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const accounts = state?.accounts ?? [];
  const account = accounts[accountIdx % Math.max(1, accounts.length)];
  const total = Number.parseFloat(totalText) || 0;
  const selected = candidates.filter((c) => selectedIds.includes(c.id));
  const payer = direction === 'i-owe' ? selected[0] : undefined;

  /** What each selected person owes (they-owe) or what I owe the payer (i-owe). */
  const shares = useMemo(() => {
    const out: Record<string, number> = {};
    if (!total || selected.length === 0) return out;
    if (direction === 'i-owe') {
      const groupSize = Math.max(2, selected.length + 1);
      const mine = mode === 'half' ? total / 2 : mode === 'custom' ? Number.parseFloat(custom[selected[0].id] ?? '') || 0 : total / groupSize;
      out[selected[0].id] = Math.round(mine * 100) / 100;
      return out;
    }
    for (const c of selected) {
      if (mode === 'custom') out[c.id] = Number.parseFloat(custom[c.id] ?? '') || 0;
      else if (mode === 'half') out[c.id] = total / 2 / selected.length;
      else out[c.id] = total / (selected.length + 1);
      out[c.id] = Math.round(out[c.id] * 100) / 100;
    }
    return out;
  }, [total, selected, direction, mode, custom]);

  const othersTotal = Object.values(shares).reduce((s, v) => s + v, 0);
  const myShare = direction === 'i-owe' ? othersTotal : Math.max(0, total - othersTotal);
  const heroAmount =
    direction === 'i-owe' ? myShare : mode === 'custom' ? othersTotal : (Object.values(shares)[0] ?? 0);
  const overAllocated = direction === 'they-owe' && othersTotal > total + 0.5;
  const canSave = total > 0 && selected.length > 0 && othersTotal > 0 && !overAllocated;

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      if (direction === 'i-owe') return prev[0] === id ? [] : [id, ...prev.filter((x) => x !== id)];
      return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const addFromContacts = async () => {
    const c = await pickPhoneContact();
    if (!c) return;
    const mobile = tenDigitMobile(c.phone);
    const name = (c.name || mobile || c.phone).trim().replace(/\s+/g, ' ');
    if (!name) return;
    const id = toPersonId(name);
    if (mobile) setPhones((prev) => ({ ...prev, [id]: mobile }));
    if (!candidates.some((x) => x.id === id)) setExtra((prev) => [...prev, { id, name, seed: nameSeed(name) }]);
    setSelectedIds((prev) => (prev.includes(id) ? prev : direction === 'i-owe' ? [id, ...prev] : [...prev, id]));
  };

  const addPerson = () => {
    const name = newName.trim().replace(/\s+/g, ' ');
    if (!name) return;
    const id = toPersonId(name);
    if (!candidates.some((c) => c.id === id)) setExtra((prev) => [...prev, { id, name, seed: nameSeed(name) }]);
    setSelectedIds((prev) => (prev.includes(id) ? prev : direction === 'i-owe' ? [id, ...prev] : [...prev, id]));
    setNewName('');
    setAdding(false);
  };

  const dueDays = DUE_OPTIONS[dueIdx];
  const dueYmd = (() => {
    if (!dueDays) return undefined;
    const d = new Date();
    d.setDate(d.getDate() + dueDays);
    return toLocalYmd(d);
  })();

  const save = () => {
    if (!canSave) return;
    const what = title.trim() || (direction === 'i-owe' ? `${firstName(payer!.name)} paid` : 'Split');
    let txId = linkedTx?.id;
    if (logShare && myShare > 0 && state) {
      const fallbackCat =
        state.categories.find((c) => c.id === 'cat-social') ??
        state.categories.find((c) => c.type === 'expense');
      const tx = addTransaction({
        type: 'expense',
        amount: myShare,
        title: what,
        categoryId: fallbackCat?.id ?? '',
        accountId: account?.id ?? 'acc-cash',
        intent: 'social',
        source: 'split',
        notes: direction === 'they-owe' ? `My share of ${formatINR(total)}` : `Paid by ${payer!.name}`,
      });
      txId = tx?.id ?? txId;
    }
    const nowIso = new Date().toISOString();
    const entries: DebtEntry[] = Object.entries(shares)
      .filter(([, amt]) => amt > 0)
      .map(([id, amt]) => ({
        id: newId('debt'),
        direction: direction === 'they-owe' ? 'owed_to_me' : 'i_owe',
        personName: candidates.find((c) => c.id === id)!.name,
        phone: phones[id],
        title: what,
        totalAmount: amt,
        paidAmount: 0,
        dueDate: dueYmd,
        status: 'open',
        linkedTransactionId: txId,
        notes: `${mode === 'equal' ? 'Equal' : mode === 'half' ? '50%' : 'Custom'} split of ${formatINR(total)}`,
        createdAt: nowIso,
      }));
    mutate((prev) => ({ ...prev, debts: [...entries, ...prev.debts] }));
    pop();
    const msg =
      direction === 'they-owe'
        ? `${formatINR(othersTotal)} to collect from ${entries.length} ${entries.length === 1 ? 'person' : 'people'}`
        : `You owe ${firstName(payer!.name)} ${formatINR(myShare)}`;
    showToast(msg, () => mutate((prev) => ({ ...prev, debts: prev.debts.filter((d) => !entries.some((e) => e.id === d.id)) })));
  };

  const rowCls =
    'intent-press w-full flex justify-between items-center gap-3 px-[18px] py-[13px] text-[15.5px] bg-transparent border-0 cursor-pointer';

  return (
    <ModalSheet onClose={pop} showPeekCard topOffset={72}>
      <div className="flex-1 flex flex-col">
        <div className="text-center mt-[10px]">
          <Segmented<Direction>
            surface="transparent"
            value={direction}
            onChange={(d) => {
              setDirection(d);
              if (d === 'i-owe') setSelectedIds((prev) => prev.slice(0, 1));
            }}
            options={[
              { value: 'they-owe', label: 'They owe me' },
              { value: 'i-owe', label: 'I owe' },
            ]}
          />
        </div>

        {/* What + total */}
        <div className="mx-[18px] mt-[12px] flex gap-[8px]">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What for · Goa trip"
            maxLength={40}
            className="flex-1 min-w-0 h-[46px] rounded-full bg-[var(--soft)] px-[16px] border-0 outline-none text-[15px] font-medium text-[var(--ink)] placeholder:text-[var(--grey-2)]"
          />
          <div className="w-[128px] h-[46px] rounded-full bg-[var(--soft)] px-[14px] flex items-center">
            <span className="text-[15px] font-semibold text-[var(--grey-icon)] mr-[4px]">₹</span>
            <input
              value={totalText}
              inputMode="decimal"
              onChange={(e) => setTotalText(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="Total"
              aria-label="Total amount"
              className="w-full min-w-0 h-full bg-transparent border-0 outline-none text-[16px] font-semibold text-[var(--ink)] tabular-nums placeholder:text-[var(--grey-2)] placeholder:font-medium"
            />
          </div>
        </div>

        <div
          className={`text-center mt-[22px] text-[60px] font-bold tracking-[-2.2px] leading-none tabular-nums ${
            heroAmount ? 'text-[var(--ink-2)]' : 'text-[var(--grey-bar)]'
          }`}
        >
          {formatINR(heroAmount)}
        </div>
        <div className={`text-center mt-[10px] text-[15px] ${overAllocated ? 'text-[var(--danger)]' : 'text-[var(--grey-2)]'}`}>
          {overAllocated
            ? `That's more than the ${formatINR(total)} total`
            : selected.length === 0
              ? direction === 'they-owe'
                ? 'Pick who was with you'
                : 'Pick who paid'
              : direction === 'i-owe'
                ? `you owe ${firstName(payer!.name)} · they paid ${total ? formatINR(total) : ''}`
                : mode === 'custom'
                  ? `to collect · your share ${formatINR(myShare)}`
                  : `each from ${selected.length} ${selected.length === 1 ? 'person' : 'people'} · you paid`}
        </div>

        {/* People */}
        <div className="flex gap-[8px] mt-[20px] px-[16px] overflow-x-auto no-scrollbar justify-start">
          {candidates.map((c) => {
            const isSel = selectedIds.includes(c.id);
            return (
              <div key={c.id} className="w-[62px] shrink-0 text-center">
                <div className="flex justify-center">
                  <Avatar seed={c.seed} size={56} ring={isSel ? 'dark' : 'none'} dimmed={!isSel} onClick={() => toggle(c.id)} ariaLabel={`Toggle ${c.name}`} />
                </div>
                <div className={`text-[13px] font-semibold mt-[7px] truncate ${isSel ? 'text-[var(--ink)]' : 'text-[var(--grey-2)]'}`}>
                  {firstName(c.name)}
                </div>
              </div>
            );
          })}
          {adding ? (
            <div className="flex items-start gap-[6px] shrink-0 pt-[6px]">
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addPerson()}
                placeholder="Name"
                maxLength={30}
                className="w-[130px] h-[44px] rounded-full bg-[var(--soft)] px-[14px] border-0 outline-none text-[15px] text-[var(--ink)]"
              />
              <button
                type="button"
                onClick={addPerson}
                aria-label="Add person"
                className="intent-press w-[44px] h-[44px] rounded-full bg-[var(--ink)] text-[var(--white)] grid place-items-center border-0 cursor-pointer"
              >
                <Icon name="check" size={18} />
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="intent-press w-[62px] shrink-0 text-center bg-transparent border-0 p-0 cursor-pointer">
              <span className="w-[56px] h-[56px] mx-auto rounded-full border-2 border-dashed border-[var(--grey-bar)] grid place-items-center text-[var(--grey-icon)]">
                <Icon name="plus" size={20} />
              </span>
              <span className="block text-[13px] text-[var(--grey-2)] mt-[7px]">Add</span>
            </button>
          )}
          {!adding && isNativeAndroidApp() && (
            <button type="button" onClick={() => void addFromContacts()} className="intent-press w-[62px] shrink-0 text-center bg-transparent border-0 p-0 cursor-pointer">
              <span className="w-[56px] h-[56px] mx-auto rounded-full bg-[var(--soft)] grid place-items-center text-[var(--ink-2)]">
                <Icon name="people" size={20} />
              </span>
              <span className="block text-[13px] text-[var(--grey-2)] mt-[7px]">Contacts</span>
            </button>
          )}
        </div>

        <div className="text-center mt-[20px]">
          <Segmented<Mode>
            value={mode}
            onChange={setMode}
            options={[
              { value: 'equal', label: 'Equal' },
              { value: 'custom', label: 'Custom' },
              { value: 'half', label: '50%' },
            ]}
          />
        </div>

        {mode === 'custom' && selected.length > 0 && (
          <div className="mx-[18px] mt-[14px] flex flex-col gap-[8px]">
            {(direction === 'i-owe' ? selected.slice(0, 1) : selected).map((c) => (
              <div key={c.id} className="flex items-center gap-[10px] h-[48px] rounded-[16px] bg-[var(--soft-2)] px-[14px]">
                <span className="flex-1 text-[15px] font-medium text-[var(--ink-2)] truncate">
                  {direction === 'i-owe' ? `My share to ${firstName(c.name)}` : firstName(c.name)}
                </span>
                <span className="text-[15px] text-[var(--grey-icon)]">₹</span>
                <input
                  inputMode="decimal"
                  value={custom[c.id] ?? ''}
                  onChange={(e) => setCustom((prev) => ({ ...prev, [c.id]: e.target.value.replace(/[^\d.]/g, '') }))}
                  placeholder="0"
                  className="w-[90px] bg-transparent border-0 outline-none text-right text-[16px] font-semibold text-[var(--ink)] tabular-nums"
                />
              </div>
            ))}
          </div>
        )}

        <div className="mx-[18px] mt-[18px] rounded-[22px] bg-[var(--soft-2)] overflow-hidden">
          <button type="button" onClick={() => setDueIdx((i) => (i + 1) % DUE_OPTIONS.length)} className={rowCls}>
            <span className="text-[var(--ink-muted)]">Pay back by</span>
            <span className="font-semibold text-[var(--ink-3)]">
              {dueYmd ? `${shortDate(dueYmd)} · ${dueDays} days` : 'No date'}
            </span>
          </button>
          {!linkedTx && (
            <button type="button" onClick={() => setLogShare((v) => !v)} className={`${rowCls} border-t border-[var(--hairline)]`}>
              <span className="text-[var(--ink-muted)] text-left">Log my share {myShare ? `(${formatINR(myShare)})` : ''}</span>
              <span className={`font-semibold ${logShare ? 'text-[var(--ink-3)]' : 'text-[var(--grey-2)]'}`}>{logShare ? 'Yes' : 'No'}</span>
            </button>
          )}
          {!linkedTx && logShare && accounts.length > 0 && (
            <button type="button" onClick={() => setAccountIdx((i) => i + 1)} className={`${rowCls} border-t border-[var(--hairline)]`}>
              <span className="text-[var(--ink-muted)]">From</span>
              <span className="font-semibold text-[var(--ink-3)]">{account?.name}</span>
            </button>
          )}
          {linkedTx && (
            <div className={`${rowCls} border-t border-[var(--hairline)] cursor-default`}>
              <span className="text-[var(--ink-muted)]">Linked payment</span>
              <span className="font-semibold text-[var(--ink-3)] truncate">{linkedTx.title}</span>
            </div>
          )}
        </div>

        <div className="mt-auto px-[14px] pt-[18px] pb-[28px]">
          {canSave ? (
            <SwipeToConfirm label="Swipe to save split" onConfirm={save} />
          ) : (
            <div className="h-[62px] rounded-full bg-[var(--soft)] grid place-items-center text-[15px] font-medium text-[var(--grey-2)]">
              Add a total and pick who was with you
            </div>
          )}
        </div>
      </div>
    </ModalSheet>
  );
}
