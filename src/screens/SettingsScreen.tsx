import { useEffect, useRef, useState } from 'react';
import { AmountInput, DockedSheet, Field, FormSheet, ModalSheet, Row, SwipeToConfirm, parseAmount } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { ageLabel } from '../app/domain';
import { DarkHeader } from './ScreenFrame';
import { exportBackup, readBackup } from '../services/backup';
import { isNativeAndroidApp, smsPermissionGranted } from '../services/androidBridge';
import { ensureNotificationPermission } from '../services/notifications';
import { formatINR } from '../utils/financeIntelligence';
import { checkForUpdate, type UpdateInfo } from '../services/updates';
import { useUpdate } from '../app/update';
import type { IntentSpendStoreState } from '../types/finance';


function Toggle({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-block w-[46px] h-[28px] rounded-full transition-colors ${on ? 'bg-[var(--ink)]' : 'bg-[var(--grey-bar)]'}`}
    >
      <span
        className="absolute top-[3px] w-[22px] h-[22px] rounded-full bg-[var(--white)] transition-[left] duration-200"
        style={{ left: on ? 21 : 3 }}
      />
    </span>
  );
}

const chevron = <span className="text-[17px] text-[var(--grey-2)]">›</span>;

export function SettingsScreen() {
  const { pop, push, openSheet, showToast } = useNavigation();
  const { state, mutate, scanSms, startFresh, smsMeta } = useStore();
  const [smsOn, setSmsOn] = useState<boolean | null>(null);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const { showUpdate } = useUpdate();
  const [savingsOpen, setSavingsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [freshOpen, setFreshOpen] = useState(false);
  const [restoreData, setRestoreData] = useState<IntentSpendStoreState | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void smsPermissionGranted().then(setSmsOn);
    void checkForUpdate().then(setUpdate);
  }, []);

  const onVersionTap = async () => {
    if (update?.available) {
      showUpdate(update);
      return;
    }
    setChecking(true);
    const res = await checkForUpdate();
    setChecking(false);
    setUpdate(res);
    if (res.available) showUpdate(res);
    else showToast(res.error ?? "You're on the latest version");
  };

  const prefs = state?.preferences;
  const remindersOn = prefs?.billReminders !== false;
  const overall = state?.budgets.find((b) => b.categoryId === 'overall');

  const turnOnSms = async () => {
    if (!isNativeAndroidApp()) {
      showToast('SMS reading works in the Android app');
      return;
    }
    const res = await scanSms(30, true);
    setSmsOn(res.granted);
    if (!res.granted) showToast('Allow SMS in phone Settings › Apps › Intent › Permissions');
    else showToast(res.added ? `Found ${res.added} payments` : 'SMS is on. Nothing new right now');
  };

  const toggleReminders = async () => {
    const next = !remindersOn;
    if (next && isNativeAndroidApp() && !(await ensureNotificationPermission())) {
      showToast('Allow notifications for Intent in phone Settings');
      return;
    }
    mutate((prev) => ({ ...prev, preferences: { ...prev.preferences, billReminders: next } }));
    showToast(next ? 'Bill reminders on' : 'Bill reminders off');
  };

  const doBackup = async () => {
    if (!state) return;
    try {
      const how = await exportBackup(state);
      mutate((prev) => ({ ...prev, preferences: { ...prev.preferences, lastBackupAt: new Date().toISOString() } }));
      showToast(how === 'shared' ? 'Backup ready. Save it to Drive or Files' : 'Backup downloaded');
    } catch {
      showToast('Could not create the backup');
    }
  };

  const pickRestore = async (file?: File) => {
    if (!file) return;
    try {
      setRestoreData(await readBackup(file));
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not read that file');
    }
  };

  const doRestore = () => {
    if (!restoreData) return;
    const data = restoreData;
    mutate(() => data);
    setRestoreData(null);
    showToast(`Restored ${data.transactions.length} payments`);
  };

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader title="Settings" onBack={pop} />

      <div className="px-[24px] pt-[12px] text-[14.5px] text-[var(--grey)]">
        Everything stays on this phone. No account, no servers.
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          void pickRestore(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <DockedSheet top={148} hasFade={false}>
        <div className="pt-[10px] pb-[60px]">
          <div className="px-[20px] pt-[6px] pb-[2px] text-[13px] font-semibold text-[var(--grey-2)]">Money</div>
          <Row
            index={0}
            icon="goal"
            iconTone="soft"
            intentDot="yellow"
            title="Monthly budget"
            subtitle={overall ? `${formatINR(overall.monthlyCap)} a month · plus category limits` : 'Not set · Home shows what you spent'}
            rightSlot={chevron}
            onClick={() => push('budgets')}
          />
          <Row
            index={1}
            icon="wallet"
            iconTone="soft"
            title="Savings target"
            subtitle={prefs?.monthlySavingsGoal ? `${formatINR(prefs.monthlySavingsGoal)} a month` : 'Not set'}
            rightSlot={chevron}
            onClick={() => {
              setDraft(prefs?.monthlySavingsGoal ? String(prefs.monthlySavingsGoal) : '');
              setSavingsOpen(true);
            }}
          />

          <div className="px-[20px] pt-[14px] pb-[2px] text-[13px] font-semibold text-[var(--grey-2)]">Automatic</div>
          <Row
            index={2}
            icon="sms"
            iconTone="soft"
            intentDot={smsOn ? 'mint' : undefined}
            title="Read bank SMS"
            subtitle={
              smsOn
                ? `On${smsMeta.lastScanAt ? ` · checked ${ageLabel(smsMeta.lastScanAt)}` : ''}`
                : 'Off · payments won’t add themselves'
            }
            rightSlot={smsOn ? chevron : <Toggle on={false} />}
            onClick={() => (smsOn ? openSheet('sms-review') : void turnOnSms())}
          />
          <Row
            index={3}
            icon="bell"
            iconTone="soft"
            title="Bill reminders"
            subtitle="A notification before rent, phone and EMIs are due"
            rightSlot={<Toggle on={remindersOn} />}
            onClick={() => void toggleReminders()}
          />

          <div className="px-[20px] pt-[14px] pb-[2px] text-[13px] font-semibold text-[var(--grey-2)]">Your data</div>
          <Row
            index={4}
            icon="download"
            iconTone="soft"
            title="Back up now"
            subtitle={prefs?.lastBackupAt ? `Last backup ${ageLabel(prefs.lastBackupAt)}` : 'Never · save a copy to Drive or Files'}
            rightSlot={chevron}
            onClick={() => void doBackup()}
          />
          <Row
            index={5}
            icon="refresh"
            iconTone="soft"
            title="Restore from backup"
            subtitle="Pick an Intent backup file"
            rightSlot={chevron}
            onClick={() => fileRef.current?.click()}
          />
          <Row
            index={6}
            icon="close"
            iconTone="soft"
            title="Start fresh"
            subtitle="Delete everything on this phone"
            rightSlot={chevron}
            onClick={() => setFreshOpen(true)}
          />

          <div className="px-[20px] pt-[14px] pb-[2px] text-[13px] font-semibold text-[var(--grey-2)]">About</div>
          <Row
            index={7}
            icon="bolt"
            iconTone="soft"
            intentDot={update?.available ? 'yellow' : undefined}
            title={update?.available ? `Update to v${update.latest}` : 'Intent'}
            subtitle={
              !update
                ? 'Checking…'
                : update.current === 'web'
                  ? 'Web preview'
                  : update.available
                    ? `You have v${update.current}. Your data stays when you update`
                    : `v${update.current}${update.latest ? ' · latest' : ''}`
            }
            rightSlot={
              <span className="text-[14px] font-semibold text-[var(--grey-2)]">
                {checking ? 'Checking' : update?.available ? 'Install ›' : 'Check ›'}
              </span>
            }
            onClick={() => void onVersionTap()}
          />
          {import.meta.env.DEV && (
            <Row
              index={8}
              icon="grid"
              iconTone="soft"
              title="Design system (dev only)"
              subtitle="Tokens, cards, swipes and keypad"
              rightSlot={chevron}
              onClick={() => push('design-showcase')}
            />
          )}
        </div>
      </DockedSheet>

      <FormSheet
        open={savingsOpen}
        title="Savings target"
        onClose={() => setSavingsOpen(false)}
        onSave={() => {
          const v = parseAmount(draft);
          mutate((prev) => ({ ...prev, preferences: { ...prev.preferences, monthlySavingsGoal: v } }));
          setSavingsOpen(false);
        }}
        saveLabel={draft.trim() ? 'Save target' : 'Clear target'}
        topOffset={360}
      >
        <Field label="Save every month" hint="income minus spending">
          <AmountInput value={draft} onChange={setDraft} placeholder="10000" autoFocus />
        </Field>
      </FormSheet>

      {(freshOpen || restoreData) && (
        <div className="absolute inset-0 z-[60] bg-[rgba(0,0,0,0.45)]">
          <ModalSheet
            onClose={() => {
              setFreshOpen(false);
              setRestoreData(null);
            }}
            showPeekCard={false}
            topOffset={430}
          >
            <div className="px-[22px] pt-[6px] pb-[28px] flex flex-col gap-[14px]">
              <h2 className="text-[22px] font-semibold tracking-[-0.4px] text-[var(--ink)]">
                {restoreData ? 'Replace with this backup?' : 'Delete everything?'}
              </h2>
              <p className="text-[15px] leading-[1.45] text-[var(--grey-dark)]">
                {restoreData
                  ? `${restoreData.transactions.length} payments, ${restoreData.accounts.length} accounts. What is on this phone now will be replaced.`
                  : `${state?.transactions.length ?? 0} payments, accounts, bills and splits will be gone. Back up first if you might want them.`}
              </p>
              <SwipeToConfirm
                label={restoreData ? 'Swipe to restore' : 'Swipe to delete all'}
                onConfirm={() => {
                  if (restoreData) doRestore();
                  else {
                    setFreshOpen(false);
                    void startFresh().then(() => showToast('Fresh start. Everything was deleted'));
                  }
                }}
              />
            </div>
          </ModalSheet>
        </div>
      )}
    </div>
  );
}
