import { useMemo, useState } from 'react';
import { INTENT_META, INTENT_ORDER } from '../data/defaults';
import { Chip, DockedSheet, Icon, IconCircle, Pill } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import type { WorthItRating } from '../types/finance';
import { formatINR } from '../utils/financeIntelligence';
import {
  formatAccountDisplay,
  formatDetailDateTime,
  getTransactionSourceLabel,
  mapCategoryToIcon,
  mapIntentToDotTone,
} from '../utils/financeHelpers';
import { CatEmptyState, DarkHeader, formatRupeesParts } from './ScreenFrame';

const WORTH_IT_OPTIONS: Array<{ value: WorthItRating; label: string }> = [
  { value: 'yes', label: 'Worth it' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'no', label: 'Not worth it' },
  { value: 'unset', label: 'Not rated' },
];

export function TransactionDetailScreen({ transactionId }: { transactionId?: string }) {
  const { pop, openSheet, showToast } = useNavigation();
  const { state, loading, updateTransaction, deleteTransaction, restoreTransaction } = useStore();

  const [openPicker, setOpenPicker] = useState<
    'account' | 'category' | 'intent' | 'worth' | 'note' | null
  >(null);
  const [noteDraft, setNoteDraft] = useState('');

  const tx = useMemo(() => {
    if (!state) return undefined;
    if (transactionId) {
      return state.transactions.find((t) => t.id === transactionId);
    }
    return [...state.transactions].sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [state, transactionId]);

  if (!tx) {
    return (
      <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
        <DarkHeader title="Transaction" onBack={pop} />
        {!loading && (
          <div className="pt-[80px]">
            <CatEmptyState
              surface="dark"
              icon="list"
              hint="It may have been deleted."
              message="Payment not found"
              actionLabel="Go back"
              onAction={pop}
            />
          </div>
        )}
      </div>
    );
  }

  const category = state?.categories.find((c) => c.id === tx.categoryId);
  const account = state?.accounts.find((a) => a.id === tx.accountId);
  const dotTone = mapIntentToDotTone(tx.intent);
  const dotVar =
    dotTone === 'mint'
      ? 'var(--mint)'
      : dotTone === 'yellow'
        ? 'var(--yellow)'
        : dotTone === 'blue'
          ? 'var(--blue)'
          : 'var(--coral)';

  const badgeTone =
    tx.type === 'income'
      ? 'blue'
      : tx.intent === 'necessity' || tx.intent === 'planned'
        ? 'mint'
        : 'yellow';

  const { whole, decimals } = formatRupeesParts(tx.amount);
  const sign = tx.type === 'income' ? '+' : '−';
  const worthLabel =
    WORTH_IT_OPTIONS.find((w) => w.value === tx.worthIt)?.label ?? 'Not rated';
  const sameTypeCategories = (state?.categories ?? []).filter((c) => c.type === tx.type);

  const handleDelete = () => {
    const snapshot = deleteTransaction(tx.id);
    pop();
    if (snapshot) {
      showToast(`Deleted ${tx.title} · ${formatINR(tx.amount)}`, () => {
        restoreTransaction(snapshot);
        showToast(`Restored ${snapshot.tx.title}`);
      });
    }
  };

  const handleSaveNote = () => {
    updateTransaction(tx.id, { notes: noteDraft.trim() });
    setOpenPicker(null);
    showToast('Note updated');
  };

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title="Transaction"
        onBack={pop}
        rightSlot={
          <IconCircle
            icon="more"
            size={42}
            iconSize={21}
            tone="dark"
            onClick={() => setOpenPicker((p) => (p === 'note' ? null : 'note'))}
            ariaLabel="Edit note"
          />
        }
      />

      <div className="text-center mt-[20px] px-[24px]">
        <div className="inline-flex">
          <IconCircle
            icon={mapCategoryToIcon(category)}
            size={64}
            iconSize={28}
            tone={badgeTone}
          />
        </div>
        <div className="text-[18px] font-semibold mt-[12px] truncate">{tx.title}</div>
        <div className="intent-hero !text-[50px] mt-[10px]">
          {sign}₹{whole}
          <small className="intent-hero-decimals">.{decimals}</small>
        </div>
        <div className="text-[14.5px] text-[var(--grey)] mt-[10px]">
          {formatDetailDateTime(tx.date)} · {getTransactionSourceLabel(tx)}
        </div>

        <div className="flex justify-center gap-[8px] mt-[18px]">
          <Pill
            variant="light"
            leadingIcon="split"
            onClick={() => openSheet('split', { transactionId: tx.id })}
          >
            Split
          </Pill>
          <Pill
            variant="dark"
            leadingIcon="edit"
            onClick={() => openSheet('log', { transactionId: tx.id })}
          >
            Edit
          </Pill>
          <Pill variant="dark" onClick={handleDelete} ariaLabel="Delete transaction">
            <Icon name="trash" size={16} />
          </Pill>
        </div>
      </div>

      <DockedSheet top="clamp(350px, 48.6dvh, 410px)" hasFade={false}>
        <div className="px-[20px] pt-[6px] pb-[44px]">
          {tx.status === 'pending_payment' && (
            <div className="mt-[10px] mb-[6px] rounded-[20px] bg-[var(--tag-bg)] p-[14px_16px]">
              <div className="text-[15px] font-semibold text-[var(--tag-ink)]">Waiting for the bank SMS</div>
              <div className="text-[13.5px] text-[var(--ink-muted)] mt-[3px]">
                It confirms itself when the SMS lands. If the UPI app showed an error, tell us.
              </div>
              <div className="flex gap-[8px] mt-[12px]">
                <Chip active onClick={() => { updateTransaction(tx.id, { status: 'done' }); showToast('Marked as paid'); }}>
                  It went through
                </Chip>
                <Chip onClick={handleDelete}>It failed</Chip>
              </div>
            </div>
          )}
          {/* Account row */}
          <button
            type="button"
            onClick={() => setOpenPicker((p) => (p === 'account' ? null : 'account'))}
            className="intent-press w-full flex items-center gap-[14px] py-[11px] bg-transparent border-0 cursor-pointer text-left"
          >
            <IconCircle
              icon="wallet"
              size={40}
              iconSize={18}
              tone="soft"
              className="!text-[var(--ink-2)]"
            />
            <span className="flex-1 text-[16px] text-[var(--grey-icon)]">Account</span>
            <span className="text-[16px] font-semibold text-[var(--ink-3)]">
              {formatAccountDisplay(account)} ›
            </span>
          </button>

          {openPicker === 'account' && state && (
            <div className="flex flex-wrap gap-[7px] pb-[10px] pl-[54px]">
              {state.accounts.map((acc) => (
                <Chip
                  key={acc.id}
                  active={acc.id === tx.accountId}
                  onClick={() => {
                    updateTransaction(tx.id, { accountId: acc.id });
                    setOpenPicker(null);
                  }}
                >
                  {acc.name}
                </Chip>
              ))}
            </div>
          )}

          {/* Category row */}
          <button
            type="button"
            onClick={() => setOpenPicker((p) => (p === 'category' ? null : 'category'))}
            className="intent-press w-full flex items-center gap-[14px] py-[11px] bg-transparent border-0 cursor-pointer text-left"
          >
            <IconCircle
              icon="grid"
              size={40}
              iconSize={18}
              tone="soft"
              className="!text-[var(--ink-2)]"
            />
            <span className="flex-1 text-[16px] text-[var(--grey-icon)]">Category</span>
            <span className="text-[16px] font-semibold text-[var(--ink-3)]">
              {category?.name ?? 'Other'} ›
            </span>
          </button>

          {openPicker === 'category' && (
            <div className="flex flex-wrap gap-[7px] pb-[10px] pl-[54px]">
              {sameTypeCategories.map((cat) => (
                <Chip
                  key={cat.id}
                  active={cat.id === tx.categoryId}
                  onClick={() => {
                    updateTransaction(tx.id, { categoryId: cat.id });
                    setOpenPicker(null);
                  }}
                >
                  {cat.name}
                </Chip>
              ))}
            </div>
          )}

          {/* Intent row */}
          <button
            type="button"
            onClick={() => setOpenPicker((p) => (p === 'intent' ? null : 'intent'))}
            className="intent-press w-full flex items-center gap-[14px] py-[11px] bg-transparent border-0 cursor-pointer text-left"
          >
            <IconCircle
              icon="heart"
              size={40}
              iconSize={18}
              tone="soft"
              className="!text-[var(--ink-2)]"
            />
            <span className="flex-1 text-[16px] text-[var(--grey-icon)]">Intent</span>
            <span className="text-[16px] font-semibold text-[var(--ink-3)] flex items-center gap-[7px]">
              <span
                className="w-[8px] h-[8px] rounded-full"
                style={{ backgroundColor: dotVar }}
              />
              {INTENT_META[tx.intent]?.label ?? tx.intent} ›
            </span>
          </button>

          {openPicker === 'intent' && (
            <div className="flex flex-wrap gap-[7px] pb-[10px] pl-[54px]">
              {INTENT_ORDER.map((intent) => (
                <Chip
                  key={intent}
                  dot={mapIntentToDotTone(intent)}
                  active={intent === tx.intent}
                  onClick={() => {
                    updateTransaction(tx.id, { intent });
                    setOpenPicker(null);
                  }}
                >
                  {INTENT_META[intent].shortLabel}
                </Chip>
              ))}
            </div>
          )}

          {/* Worth-it row */}
          <button
            type="button"
            onClick={() => setOpenPicker((p) => (p === 'worth' ? null : 'worth'))}
            className="intent-press w-full flex items-center gap-[14px] py-[11px] bg-transparent border-0 cursor-pointer text-left"
          >
            <IconCircle
              icon="check"
              size={40}
              iconSize={18}
              tone="soft"
              className="!text-[var(--ink-2)]"
            />
            <span className="flex-1 text-[16px] text-[var(--grey-icon)]">Worth it?</span>
            <span className="text-[16px] font-semibold text-[var(--ink-3)]">{worthLabel} ›</span>
          </button>

          {openPicker === 'worth' && (
            <div className="flex flex-wrap gap-[7px] pb-[10px] pl-[54px]">
              {WORTH_IT_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  active={opt.value === tx.worthIt}
                  onClick={() => {
                    updateTransaction(tx.id, { worthIt: opt.value });
                    setOpenPicker(null);
                  }}
                >
                  {opt.label}
                </Chip>
              ))}
            </div>
          )}

          {/* Note row */}
          <button
            type="button"
            onClick={() => {
              setNoteDraft(tx.notes);
              setOpenPicker((p) => (p === 'note' ? null : 'note'));
            }}
            className="intent-press w-full flex items-center gap-[14px] py-[11px] bg-transparent border-0 cursor-pointer text-left"
          >
            <IconCircle
              icon="edit"
              size={40}
              iconSize={18}
              tone="soft"
              className="!text-[var(--ink-2)]"
            />
            <span className="flex-1 text-[16px] text-[var(--grey-icon)]">Note</span>
            <span className="text-[15.5px] font-medium text-[var(--ink-3)] max-w-[190px] truncate">
              {tx.notes ? `${tx.notes} ›` : 'Add note ›'}
            </span>
          </button>

          {openPicker === 'note' && (
            <div className="flex items-center gap-[8px] pb-[10px] pl-[54px]">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveNote();
                }}
                placeholder="Write a note…"
                className="flex-1 min-w-0 h-[38px] rounded-[19px] bg-[var(--soft)] px-[14px] text-[14.5px] text-[var(--ink)] border-0 outline-none"
              />
              <Chip active onClick={handleSaveNote}>
                Save
              </Chip>
            </div>
          )}

          {/* Original SMS box (shown when imported via SMS) */}
          {tx.smsHash && (
            <div className="mt-[8px] rounded-[20px] bg-[var(--soft-2)] p-[14px_16px] text-[13.5px] leading-[1.5] text-[var(--ink-chip)]">
              <div className="flex items-center gap-[7px] font-semibold text-[var(--ink-2)] mb-[6px]">
                <Icon name="sms" size={15} />
                <span>Original SMS</span>
              </div>
              {tx.smsHash}
            </div>
          )}
        </div>
      </DockedSheet>
    </div>
  );
}
