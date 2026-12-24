import { useMemo, useState } from 'react';
import { Share } from '@capacitor/share';
import { Avatar, DockedSheet, Field, FormSheet, IconCircle, Pill, Row, TextInput } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { profileStats } from '../app/profileStats';
import { ageLabel } from '../app/domain';
import { DarkHeader } from './ScreenFrame';
import { computeMonthlyAnalytics, formatINR, getMonthKey } from '../utils/financeIntelligence';
import { getShortCategoryName } from '../utils/financeHelpers';
import { isNativeAndroidApp } from '../services/androidBridge';

export function ProfileScreen() {
  const { pop, push, openSheet, resetToTab, setWalletSegment, showToast } = useNavigation();
  const { state, mutate, smsQueue, smsMeta } = useStore();
  const [nameOpen, setNameOpen] = useState(false);
  const [draftName, setDraftName] = useState('');

  const stats = useMemo(() => (state ? profileStats(state) : null), [state]);
  const name = state?.preferences.userName?.trim();
  const monthName = new Date().toLocaleDateString('en-IN', { month: 'long' });
  const goal = state?.preferences.monthlySavingsGoal ?? 0;
  const saved = stats ? Math.max(0, stats.monthIncome - stats.monthSpent) : 0;
  const savedPct = goal > 0 ? Math.min(100, Math.round((saved / goal) * 100)) : 0;

  const shareMonth = async () => {
    if (!state || !stats) return;
    if (stats.monthSpent <= 0) {
      showToast(`Nothing logged in ${monthName} yet`);
      return;
    }
    const a = computeMonthlyAnalytics(state.transactions, state.categories, state.accounts, state.budgets, getMonthKey(new Date()));
    const top = a.categoryBreakdown[0];
    const topName = top ? getShortCategoryName(state.categories.find((c) => c.id === top.categoryId)) : '';
    const text = [
      `My ${monthName} on Intent`,
      `Spent ${formatINR(a.expenses)}${top ? `, most on ${topName} (${top.sharePercent}%)` : ''}.`,
      a.avoidableSpend > 0 ? `Could have saved ${formatINR(a.avoidableSpend)}.` : 'Every rupee had a reason.',
      stats.habit !== null ? `Habit score ${stats.habit}/100.` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      if (isNativeAndroidApp()) await Share.share({ text, dialogTitle: `Share ${monthName}` });
      else if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        showToast('Copied. Paste it anywhere');
      }
    } catch {
      /* share sheet closed */
    }
  };

  const tiles: Array<{ dot: string; label: string; value: string }> = [
    { dot: 'var(--blue)', label: 'Tracked', value: stats ? formatINR(stats.tracked, { compact: true }) : '—' },
    { dot: 'var(--yellow)', label: 'Habit', value: stats?.habit !== null && stats?.habit !== undefined ? String(stats.habit) : '—' },
    { dot: 'var(--mint)', label: 'Streak', value: stats ? `${stats.streak}d` : '—' },
  ];

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title="Profile"
        onBack={pop}
        rightSlot={
          <IconCircle icon="settings" size={42} iconSize={21} tone="dark" onClick={() => push('settings')} ariaLabel="Settings" />
        }
      />

      <div className="text-center mt-[20px] px-[24px]">
        <div className="flex justify-center">
          <Avatar name={name || 'Me'} seed={0} size={104} ring="card" />
        </div>
        <button
          type="button"
          onClick={() => {
            setDraftName(name ?? '');
            setNameOpen(true);
          }}
          className="intent-press bg-transparent border-0 p-0 cursor-pointer text-[var(--white)]"
        >
          <div className="text-[26px] font-semibold tracking-[-0.5px] mt-[14px] leading-tight">
            {name || 'Add your name'}
          </div>
        </button>
        <div className="text-[15px] text-[var(--grey)] mt-[3px]">
          {stats?.since
            ? `Tracking since ${new Date(stats.since).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`
            : 'Your first payment starts the story'}
        </div>

        <div className="inline-flex mt-[18px]">
          <Pill variant="light" leadingIcon="arrowRight" onClick={() => void shareMonth()}>
            Share {monthName}
          </Pill>
        </div>
      </div>

      <div className="flex gap-[8px] mx-[16px] mt-[22px]">
        {tiles.map((t) => (
          <div key={t.label} className="flex-1 h-[84px] rounded-[24px] bg-[var(--card)] pt-[14px] px-[14px]">
            <div className="flex items-center gap-[7px] text-[13.5px] text-[var(--grey)]">
              <span className="w-[8px] h-[8px] rounded-full" style={{ backgroundColor: t.dot }} />
              <span>{t.label}</span>
            </div>
            <div className="text-[24px] font-semibold tracking-[-0.5px] mt-[8px] tabular-nums">{t.value}</div>
          </div>
        ))}
      </div>

      <DockedSheet top="clamp(444px, 54.7dvh, 462px)" hasFade={false}>
        <div className="flex items-center justify-between px-[20px] pt-[14px] pb-[6px]">
          <span className="intent-section-title">Your setup</span>
          <button
            type="button"
            onClick={() => push('settings')}
            className="intent-press min-h-[36px] px-[4px] text-[14.5px] font-semibold text-[var(--grey-2)] bg-transparent border-0 cursor-pointer"
          >
            All settings ›
          </button>
        </div>

        <div className="pb-[36px]">
          <Row
            index={0}
            icon="wallet"
            iconTone="soft"
            intentDot="blue"
            title="Accounts"
            subtitle={
              state
                ? `${state.accounts.length} ${state.accounts.length === 1 ? 'account' : 'accounts'}${
                    stats?.unknownBalances ? ` · ${stats.unknownBalances} without balance` : ''
                  }`
                : ''
            }
            rightSlot={
              <span className="text-[15px] text-[var(--grey-2)] whitespace-nowrap tabular-nums">
                {stats ? formatINR(stats.knownBalance, { compact: true }) : ''}
              </span>
            }
            onClick={() => {
              resetToTab('wallet');
              setWalletSegment('accounts');
            }}
          />
          <Row
            index={1}
            icon="sms"
            iconTone="soft"
            intentDot="mint"
            title="Bank SMS"
            subtitle={smsMeta.lastScanAt ? `Last checked ${ageLabel(smsMeta.lastScanAt)}` : 'Not checked yet'}
            rightSlot={
              <span className="text-[15px] text-[var(--grey-2)] whitespace-nowrap">
                {smsQueue.length ? `${smsQueue.length} new` : '›'}
              </span>
            }
            onClick={() => openSheet('sms-review')}
          />
          <Row
            index={2}
            icon="goal"
            iconTone="soft"
            intentDot="yellow"
            title={`Saved in ${monthName}`}
            subtitle={goal > 0 ? `${formatINR(saved)} of ${formatINR(goal)} target` : `${formatINR(saved)} · set a target in Settings`}
            rightSlot={
              <span className="text-[15px] text-[var(--grey-2)] whitespace-nowrap tabular-nums">{goal > 0 ? `${savedPct}%` : ''}</span>
            }
            onClick={() => push('settings')}
          />
          <Row
            index={3}
            icon="download"
            iconTone="soft"
            title="Backup"
            subtitle={state?.preferences.lastBackupAt ? `Last saved ${ageLabel(state.preferences.lastBackupAt)}` : 'Never backed up'}
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => push('settings')}
          />
        </div>
      </DockedSheet>

      <FormSheet
        open={nameOpen}
        title="Your name"
        onClose={() => setNameOpen(false)}
        onSave={() => {
          mutate((prev) => ({ ...prev, preferences: { ...prev.preferences, userName: draftName.trim() || undefined } }));
          setNameOpen(false);
        }}
        saveLabel="Save"
        topOffset={360}
      >
        <Field label="Name" hint="also spots transfers to yourself">
          <TextInput value={draftName} onChange={setDraftName} placeholder="Your name" autoFocus />
        </Field>
      </FormSheet>
    </div>
  );
}
