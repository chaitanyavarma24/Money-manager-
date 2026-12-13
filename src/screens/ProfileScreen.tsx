import { Avatar, DockedSheet, IconCircle, Pill, Row } from '../design';
import { useNavigation } from '../app/sheets';
import { DarkHeader } from './ScreenFrame';

export function ProfileScreen() {
  const { pop, push, openSheet, resetToTab, setWalletSegment, showToast } = useNavigation();

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title="Profile"
        onBack={pop}
        rightSlot={
          <IconCircle
            icon="settings"
            size={42}
            iconSize={21}
            tone="dark"
            onClick={() => push('settings')}
            ariaLabel="Settings"
          />
        }
      />

      {/* Centered identity */}
      <div className="text-center mt-[20px] px-[24px]">
        <div className="flex justify-center">
          <Avatar seed={0} size={104} ring="card" />
        </div>
        <div className="text-[26px] font-semibold tracking-[-0.5px] mt-[14px] leading-tight">
          Teja
        </div>
        <div className="text-[15px] text-[var(--grey)] mt-[3px]">
          @teja.intent · since Aug 2026
        </div>

        <div className="inline-flex mt-[18px]">
          <Pill
            variant="light"
            leadingIcon="arrowRight"
            onClick={() => showToast('December wrap card ready to share')}
          >
            Share December
          </Pill>
        </div>
      </div>

      {/* 3 dark stat tiles */}
      <div className="flex gap-[8px] mx-[16px] mt-[22px]">
        <div className="flex-1 h-[84px] rounded-[24px] bg-[var(--card)] pt-[14px] px-[14px]">
          <div className="flex items-center gap-[7px] text-[13.5px] text-[var(--grey)]">
            <span className="w-[8px] h-[8px] rounded-full bg-[var(--blue)]" />
            <span>Tracked</span>
          </div>
          <div className="text-[24px] font-semibold tracking-[-0.5px] mt-[8px] tabular-nums">
            ₹2.1L
          </div>
        </div>

        <div className="flex-1 h-[84px] rounded-[24px] bg-[var(--card)] pt-[14px] px-[14px]">
          <div className="flex items-center gap-[7px] text-[13.5px] text-[var(--grey)]">
            <span className="w-[8px] h-[8px] rounded-full bg-[var(--yellow)]" />
            <span>Habit</span>
          </div>
          <div className="text-[24px] font-semibold tracking-[-0.5px] mt-[8px] tabular-nums">
            72
          </div>
        </div>

        <div className="flex-1 h-[84px] rounded-[24px] bg-[var(--card)] pt-[14px] px-[14px]">
          <div className="flex items-center gap-[7px] text-[13.5px] text-[var(--grey)]">
            <span className="w-[8px] h-[8px] rounded-full bg-[var(--mint)]" />
            <span>Streak</span>
          </div>
          <div className="text-[24px] font-semibold tracking-[-0.5px] mt-[8px] tabular-nums">
            38d
          </div>
        </div>
      </div>

      {/* Docked White Sheet: Settings rows */}
      <DockedSheet top="clamp(444px, 54.7dvh, 462px)" hasFade={false}>
        <div className="flex items-center justify-between px-[18px] pt-[12px] pb-[6px]">
          <IconCircle
            icon="grid"
            size={38}
            iconSize={17}
            tone="soft"
            className="!text-[var(--grey-icon)]"
            onClick={() => push('settings')}
            ariaLabel="Open settings"
          />
          <button
            type="button"
            onClick={() => push('settings')}
            className="intent-press text-[19px] font-semibold text-[var(--ink-2)] bg-transparent border-0 cursor-pointer"
          >
            Settings
          </button>
          <IconCircle
            icon="search"
            size={38}
            iconSize={17}
            tone="soft"
            className="!text-[var(--grey-icon)]"
            onClick={() => push('settings')}
            ariaLabel="Search settings"
          />
        </div>

        <div className="pb-[36px]">
          <Row
            index={0}
            icon="wallet"
            iconTone="soft"
            intentDot="blue"
            title="Accounts & UPI"
            subtitle="3 accounts · live balances"
            rightSlot={
              <span className="text-[15px] text-[var(--grey-2)] whitespace-nowrap tabular-nums">
                ₹90.4k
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
            title="Read bank SMS"
            subtitle="On · last scan 9:42 pm"
            rightSlot={
              <span className="text-[15px] text-[var(--grey-2)] whitespace-nowrap">
                5 new
              </span>
            }
            onClick={() => openSheet('sms-review')}
          />
          <Row
            index={2}
            icon="goal"
            iconTone="soft"
            intentDot="yellow"
            title="Savings goal"
            subtitle="₹4,200 of ₹15,000"
            rightSlot={
              <span className="text-[15px] text-[var(--grey-2)] whitespace-nowrap tabular-nums">
                28%
              </span>
            }
            onClick={() => {
              resetToTab('wallet');
              setWalletSegment('goals');
            }}
          />
          <Row
            index={3}
            icon="grid"
            iconTone="soft"
            title="Categories & intents"
            subtitle="9 categories · 7 drivers"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => push('settings')}
          />
          <Row
            index={4}
            icon="download"
            iconTone="soft"
            title="Backup & restore"
            subtitle="JSON · 2 days ago"
            rightSlot={<span className="text-[17px] text-[var(--grey-2)]">›</span>}
            onClick={() => push('settings')}
          />
        </div>
      </DockedSheet>
    </div>
  );
}
