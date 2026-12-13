import { DockedSheet, Row } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { DarkHeader } from './ScreenFrame';

export function SettingsScreen() {
  const { pop, push, openSheet, resetToTab, setWalletSegment, showToast } = useNavigation();
  const { state, loadSampleData, clearSampleData } = useStore();
  const hasSample = Boolean(state?.preferences.isSampleData);

  const handleToggleSample = async () => {
    if (hasSample) {
      await clearSampleData();
      showToast('Sample data cleared');
    } else {
      await loadSampleData();
      showToast('Loaded sample data for testing');
    }
  };

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader title="Settings" onBack={pop} />

      <div className="px-[24px] pt-[12px] text-[14.5px] text-[var(--grey)]">
        Private by default · all data stays on this phone
      </div>

      <DockedSheet top={148} hasFade={false}>
        <div className="pt-[10px] pb-[44px]">
          <Row
            index={0}
            icon="wallet"
            iconTone="soft"
            intentDot="blue"
            title="Accounts & UPI"
            subtitle="Manage banks, cards, cash and balances"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => {
              resetToTab('wallet');
              setWalletSegment('accounts');
            }}
          />
          <Row
            index={1}
            icon="grid"
            iconTone="soft"
            title="Categories & default intents"
            subtitle="9 categories · 7 intent drivers"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => showToast('Category & intent defaults open in Milestone 7')}
          />
          <Row
            index={2}
            icon="sms"
            iconTone="soft"
            intentDot="mint"
            title="SMS reading"
            subtitle="Auto-capture · live notifications · trusted merchants"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => openSheet('sms-review')}
          />
          <Row
            index={3}
            icon="goal"
            iconTone="soft"
            intentDot="yellow"
            title="Monthly budget & savings goal"
            subtitle="₹80,000 budget · ₹15,000 savings target"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => push('budgets')}
          />
          <Row
            index={4}
            icon="download"
            iconTone="soft"
            title="Backup & restore"
            subtitle="Export JSON · delete stored SMS text · start fresh"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => showToast('JSON backup & restore opens in Milestone 7')}
          />
          <Row
            index={5}
            icon="refresh"
            iconTone="soft"
            title="App version & updates"
            subtitle="v2.0.0-alpha · check GitHub APK release"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => showToast('Latest APK check')}
          />
          <Row
            index={6}
            icon="settings"
            iconTone="soft"
            title={hasSample ? 'Advanced · Clear sample data' : 'Advanced · Load sample data'}
            subtitle={
              hasSample
                ? 'Testing sample dataset active · tap to reset empty'
                : 'Load demo transactions, budgets & splits for testing'
            }
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => {
              void handleToggleSample();
            }}
          />
          <Row
            index={7}
            icon="bolt"
            iconTone="soft"
            title="Advanced · Design system showcase"
            subtitle="Inspect all tokens, cards, swipes and keypad primitives"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => push('design-showcase')}
          />
        </div>
      </DockedSheet>
    </div>
  );
}
