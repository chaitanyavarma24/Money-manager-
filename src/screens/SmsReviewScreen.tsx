import { useState } from 'react';
import { Chip, DockedSheet, Icon, IconCircle, toneToVar, type IconName, type IntentDotTone } from '../design';
import { useNavigation } from '../app/sheets';
import { DarkHeader } from './ScreenFrame';

interface SmsRow {
  id: string;
  merchant: string;
  meta: string;
  amount: number;
  icon: IconName;
  category: string;
  intent: string;
  tone: IntentDotTone;
  duplicate?: boolean;
}

const SMS_ROWS: SmsRow[] = [
  { id: 's1', merchant: 'Swiggy', meta: 'HDFC ••7642 · Today', amount: 640, icon: 'food', category: 'Food', intent: 'Convenience', tone: 'yellow' },
  { id: 's2', merchant: 'Rapido', meta: 'HDFC ••7642 · Today', amount: 96, icon: 'auto', category: 'Travel', intent: 'Necessity', tone: 'mint' },
  { id: 's3', merchant: 'Amazon', meta: 'ICICI card ••3413 · Fri 12', amount: 1299, icon: 'bag', category: 'Shopping', intent: 'Impulsive', tone: 'coral' },
  { id: 's4', merchant: 'Jio recharge', meta: 'SBI ••5123 · Thu 11', amount: 299, icon: 'bill', category: 'Bills', intent: 'Necessity', tone: 'mint' },
  { id: 's5', merchant: 'Swiggy', meta: 'HDFC ••7642 · Today', amount: 640, icon: 'food', category: 'Food', intent: 'Convenience', tone: 'yellow', duplicate: true },
];

export function SmsReviewScreen() {
  const { pop, showToast } = useNavigation();
  const [checkedIds, setCheckedIds] = useState<Set<string>>(
    () => new Set(['s1', 's2', 's3', 's4'])
  );

  const toggle = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedRows = SMS_ROWS.filter((r) => checkedIds.has(r.id));
  const total = selectedRows.reduce((acc, r) => acc + r.amount, 0);

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title="From SMS"
        closeIcon
        onBack={pop}
        rightSlot={
          <Chip tone="dark" onClick={() => showToast('Scanned last 30 days')}>
            <Icon name="refresh" size={16} />
            <span>Scan</span>
          </Chip>
        }
      />

      <div className="px-[24px] pt-[22px]">
        <div className="text-[30px] font-semibold tracking-[-0.8px]">5 new payments</div>
        <div className="text-[15px] text-[var(--grey)] mt-[6px]">
          Last 30 days · 3 OTPs and 1 promo skipped
        </div>
      </div>

      <DockedSheet top={196} hasFade={false}>
        <div className="px-[18px] pb-[100px]">
          {SMS_ROWS.map((row) => {
            const isChecked = checkedIds.has(row.id);
            return (
              <div
                key={row.id}
                style={{ opacity: isChecked ? 1 : 0.45 }}
                className="flex gap-[12px] items-start py-[12px] border-b border-[var(--soft)]"
              >
                <button
                  type="button"
                  onClick={() => toggle(row.id)}
                  aria-label={`Select ${row.merchant}`}
                  className={`intent-press mt-[10px] w-[26px] h-[26px] rounded-[9px] grid place-items-center shrink-0 cursor-pointer ${
                    isChecked
                      ? 'bg-[var(--ink)] border-0 text-[var(--white)]'
                      : 'bg-[var(--sheet)] border-2 border-[var(--grey-border)]'
                  }`}
                >
                  {isChecked && <Icon name="check" size={16} className="stroke-[3]" />}
                </button>

                <IconCircle icon={row.icon} size={46} tone="soft" />

                <div className="flex-1 min-w-0">
                  <div className="text-[17px] font-medium text-[var(--ink-2)] truncate">
                    {row.merchant}
                  </div>
                  <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px] truncate">
                    {row.meta}
                  </div>
                  <div className="flex gap-[6px] mt-[8px] flex-wrap">
                    {row.duplicate ? (
                      <span className="h-[28px] rounded-[14px] px-[10px] text-[13px] font-semibold inline-flex items-center bg-[var(--tag-bg)] text-[var(--tag-ink)]">
                        Duplicate · same UPI ref
                      </span>
                    ) : (
                      <>
                        <span className="h-[28px] rounded-[14px] bg-[var(--soft)] text-[var(--ink-muted)] text-[13px] font-semibold px-[10px] inline-flex items-center">
                          {row.category} ⌄
                        </span>
                        <span className="h-[28px] rounded-[14px] bg-[var(--soft)] text-[var(--ink-muted)] text-[13px] font-semibold px-[10px] inline-flex items-center gap-[6px]">
                          <span
                            className="w-[7px] h-[7px] rounded-full"
                            style={{ backgroundColor: toneToVar(row.tone) }}
                          />
                          {row.intent} ⌄
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-[17px] font-medium text-[var(--ink-2)] mt-[2px] whitespace-nowrap tabular-nums">
                  −₹{row.amount.toLocaleString('en-IN')}
                </div>
              </div>
            );
          })}
        </div>

        <div className="absolute left-[14px] right-[14px] bottom-[20px]">
          <button
            type="button"
            onClick={() => {
              pop();
              showToast(`Imported ${selectedRows.length} payments from SMS`, () =>
                showToast('Import undone')
              );
            }}
            className="intent-press w-full h-[60px] rounded-[30px] bg-[var(--ink)] text-[var(--white)] flex items-center justify-center gap-[10px] text-[17px] font-semibold border-0 cursor-pointer tabular-nums"
          >
            <span>
              Import {selectedRows.length} · ₹{total.toLocaleString('en-IN')}
            </span>
            <span className="w-[28px] h-[28px] rounded-full bg-[var(--yellow)] text-[var(--ink)] grid place-items-center text-[14px] font-bold">
              →
            </span>
          </button>
        </div>
      </DockedSheet>
    </div>
  );
}
