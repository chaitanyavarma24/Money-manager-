import { useEffect, useMemo, useState } from 'react';
import {
  ChoiceChips,
  Chip,
  DockedSheet,
  Field,
  FormSheet,
  Icon,
  IconCircle,
  TextInput,
  toneToVar,
  IntentChips,
  tagText,
} from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { CatEmptyState, DarkHeader } from './ScreenFrame';
import { defaultSelected, skippedSummary, type PendingSms } from '../ingestion';
import { isNativeAndroidApp } from '../services/androidBridge';
import { getShortCategoryName, mapCategoryToIcon, mapIntentToDotTone } from '../utils/financeHelpers';
import { formatINR } from '../utils/financeIntelligence';
import { ageLabel } from '../app/domain';
import type { IntentType } from '../types/finance';


function whenLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function SmsReviewScreen() {
  const { pop, showToast } = useNavigation();
  const { state, smsQueue, smsMeta, scanSms, importSms, dismissSms } = useStore();
  const [scanning, setScanning] = useState(false);
  const [edits, setEdits] = useState<Record<string, Partial<PendingSms>>>({});
  const [checked, setChecked] = useState<Set<string>>(() => new Set(smsQueue.filter(defaultSelected).map((q) => q.hash)));
  const [editing, setEditing] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCat, setDraftCat] = useState('');
  const [draftIntent, setDraftIntent] = useState<IntentType>('optional');
  const [draftReason, setDraftReason] = useState('');

  // New items arriving while the screen is open get their default selection.
  useEffect(() => {
    setChecked((prev) => {
      const next = new Set([...prev].filter((h) => smsQueue.some((q) => q.hash === h)));
      for (const q of smsQueue) if (!prev.has(q.hash) && defaultSelected(q) && !(q.hash in edits)) next.add(q.hash);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smsQueue]);

  const items = useMemo(() => smsQueue.map((q) => ({ ...q, ...edits[q.hash] })), [smsQueue, edits]);
  const catMap = useMemo(() => new Map((state?.categories ?? []).map((c) => [c.id, c])), [state?.categories]);
  const accMap = useMemo(() => new Map((state?.accounts ?? []).map((a) => [a.id, a])), [state?.accounts]);
  const selected = items.filter((i) => checked.has(i.hash));
  const net = selected.reduce((s, i) => s + (i.type === 'expense' ? i.amount : 0), 0);
  const incomeCount = selected.filter((i) => i.type === 'income').length;

  const toggle = (hash: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(hash)) next.delete(hash);
      else next.add(hash);
      return next;
    });

  const runScan = async () => {
    if (!isNativeAndroidApp()) {
      showToast('SMS reading works in the Android app');
      return;
    }
    setScanning(true);
    const res = await scanSms(30, true);
    setScanning(false);
    if (!res.granted) showToast('SMS access is off. Turn it on in Settings › Apps › Intent');
    else showToast(res.added ? `${res.added} new from SMS` : 'Nothing new in the last 30 days');
  };

  const openEdit = (item: PendingSms) => {
    setDraftTitle(item.merchant);
    setDraftCat(item.categoryId);
    setDraftIntent(item.intent);
    setDraftReason(item.reason ?? '');
    setEditing(item.hash);
  };

  const saveEdit = () => {
    if (!editing) return;
    setEdits((prev) => ({
      ...prev,
      [editing]: { merchant: draftTitle.trim() || 'Payment', categoryId: draftCat, intent: draftIntent, reason: draftReason.trim() || undefined },
    }));
    setChecked((prev) => new Set(prev).add(editing));
    setEditing(null);
  };

  const doImport = () => {
    const rest = items.filter((i) => !checked.has(i.hash)).map((i) => i.hash);
    const undoImport = importSms(selected);
    if (rest.length) dismissSms(rest);
    pop();
    showToast(`Imported ${selected.length} from SMS`, undoImport);
  };

  const editingItem = items.find((i) => i.hash === editing);
  const catOptions = (state?.categories ?? [])
    .filter((c) => c.type === (editingItem?.type ?? 'expense'))
    .map((c) => ({ value: c.id, label: getShortCategoryName(c) }));
  const lastScan = smsMeta.lastScanAt ? `Scanned ${ageLabel(smsMeta.lastScanAt)}` : 'Not scanned yet';
  const skipped = skippedSummary(smsMeta.skipped);

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title="From SMS"
        closeIcon
        onBack={pop}
        rightSlot={
          <Chip tone="dark" onClick={runScan}>
            <Icon name="refresh" size={16} className={scanning ? 'animate-spin' : ''} />
            <span>{scanning ? 'Scanning' : 'Scan'}</span>
          </Chip>
        }
      />

      <div className="px-[24px] pt-[22px]">
        <div className="text-[30px] font-semibold tracking-[-0.8px]">
          {items.length === 0 ? 'All caught up' : `${items.length} new ${items.length === 1 ? 'payment' : 'payments'}`}
        </div>
        <div className="text-[15px] text-[var(--grey)] mt-[6px] truncate">
          {[lastScan === 'Scanned today' ? 'Scanned just now' : lastScan, skipped].filter(Boolean).join(' · ')}
        </div>
      </div>

      <DockedSheet top={196} hasFade={false}>
        {items.length === 0 ? (
          <CatEmptyState
            icon="sms"
            message="No new bank SMS"
            hint="New debits and credits land here for a quick check before they count."
            actionLabel={isNativeAndroidApp() ? 'Scan last 30 days' : undefined}
            onAction={isNativeAndroidApp() ? runScan : undefined}
            className="pt-[28px] px-[24px]"
          />
        ) : (
          <div className="px-[18px] pb-[110px]">
            {items.map((row) => {
              const isChecked = checked.has(row.hash);
              const cat = catMap.get(row.categoryId);
              const acc = row.newAccount ?? accMap.get(row.accountId);
              const tag = row.selfTransfer
                ? 'Your own transfer'
                : row.duplicateOf
                  ? 'Already logged by you'
                  : row.confirmsPendingId
                    ? 'Confirms your Scan & Pay'
                    : row.newAccount
                      ? 'New account'
                      : undefined;
              return (
                <div
                  key={row.hash}
                  style={{ opacity: isChecked ? 1 : 0.45 }}
                  className="flex gap-[12px] items-start py-[12px] border-b border-[var(--soft)]"
                >
                  <button
                    type="button"
                    onClick={() => toggle(row.hash)}
                    aria-label={`Select ${row.merchant}`}
                    className={`intent-press mt-[8px] w-[30px] h-[30px] rounded-[10px] grid place-items-center shrink-0 cursor-pointer ${
                      isChecked ? 'bg-[var(--ink)] border-0 text-[var(--white)]' : 'bg-[var(--sheet)] border-2 border-[var(--grey-border)]'
                    }`}
                  >
                    {isChecked && <Icon name="check" size={16} className="stroke-[3]" />}
                  </button>

                  <IconCircle icon={row.type === 'income' ? 'wallet' : mapCategoryToIcon(cat)} size={46} tone="soft" />

                  <button
                    type="button"
                    onClick={() => openEdit(row)}
                    className="flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer"
                  >
                    <div className="flex items-baseline justify-between gap-[10px]">
                      <span className="text-[17px] font-medium text-[var(--ink-2)] truncate">{row.merchant}</span>
                      <span
                        className={`text-[17px] font-medium whitespace-nowrap tabular-nums ${
                          row.type === 'income' ? 'text-[var(--positive)]' : 'text-[var(--ink-2)]'
                        }`}
                      >
                        {row.type === 'income' ? '+' : '−'}
                        {formatINR(row.amount)}
                      </span>
                    </div>
                    <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px] truncate">
                      {[acc ? `${acc.name}${row.accountTail ? ` ••${row.accountTail}` : ''}` : row.bank, whenLabel(row.dateIso)]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    <div className="flex gap-[6px] mt-[8px] flex-wrap">
                      {tag && (
                        <span className="h-[28px] rounded-[14px] px-[10px] text-[13px] font-semibold inline-flex items-center bg-[var(--tag-bg)] text-[var(--tag-ink)]">
                          {tag}
                        </span>
                      )}
                      <span className="h-[28px] rounded-[14px] bg-[var(--soft)] text-[var(--ink-muted)] text-[13px] font-semibold px-[10px] inline-flex items-center">
                        {getShortCategoryName(cat)} ⌄
                      </span>
                      {row.type === 'expense' && (
                        <span className="h-[28px] rounded-[14px] bg-[var(--soft)] text-[var(--ink-muted)] text-[13px] font-semibold px-[10px] inline-flex items-center gap-[6px]">
                          <span className="w-[7px] h-[7px] rounded-full" style={{ backgroundColor: toneToVar(mapIntentToDotTone(row.intent)) }} />
                          {tagText(row.intent, row.reason)} ⌄
                        </span>
                      )}
                    </div>
                  </button>

                </div>
              );
            })}
            <p className="pt-[12px] text-[13px] text-[var(--grey-2)]">
              Tap a payment to fix its name or category. Intent remembers it for next time. Unticked ones are skipped.
            </p>
          </div>
        )}

        {items.length > 0 && (
          <div className="absolute left-[14px] right-[14px] bottom-[20px]">
            <button
              type="button"
              disabled={selected.length === 0}
              onClick={doImport}
              className="intent-press w-full h-[60px] rounded-[30px] bg-[var(--ink)] text-[var(--white)] flex items-center justify-center gap-[10px] text-[17px] font-semibold border-0 cursor-pointer tabular-nums disabled:opacity-40"
            >
              <span>
                {selected.length === 0
                  ? 'Skip all'
                  : `Import ${selected.length}${net ? ` · ${formatINR(net)} spent` : ''}${incomeCount ? ` · ${incomeCount} in` : ''}`}
              </span>
              <span className="w-[28px] h-[28px] rounded-full bg-[var(--yellow)] text-[var(--ink)] grid place-items-center">
                <Icon name="arrowRight" size={15} />
              </span>
            </button>
          </div>
        )}
      </DockedSheet>

      <FormSheet
        open={Boolean(editingItem)}
        title="Fix this payment"
        onClose={() => setEditing(null)}
        onSave={saveEdit}
        saveLabel="Done"
        topOffset={90}
      >
        {editingItem && (
          <>
            <p className="-mt-[8px] text-[13px] leading-[1.45] text-[var(--grey-2)] line-clamp-3">{editingItem.body}</p>
            <Field label="Name">
              <TextInput value={draftTitle} onChange={setDraftTitle} />
            </Field>
            <Field label="Category">
              <ChoiceChips<string> value={draftCat} onChange={setDraftCat} options={catOptions} />
            </Field>
            {editingItem.type === 'expense' && (
              <Field label="Why">
<IntentChips
                  align="start"
                  intent={draftIntent}
                  reason={draftReason}
                  onChange={(i, r) => {
                    setDraftIntent(i);
                    setDraftReason(r);
                  }}
                />
              </Field>
            )}
          </>
        )}
      </FormSheet>
    </div>
  );
}
