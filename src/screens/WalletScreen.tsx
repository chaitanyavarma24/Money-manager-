import { Chip, DockedSheet, GlossyCard, Icon, Pill, Segmented } from '../design';
import { useNavigation } from '../app/sheets';
import type { WalletSegment } from '../app/routes';

const ACCOUNT_CARDS = [
  { color: 'yellow' as const, name: 'HDFC · UPI', num: '•••• 7642', whole: '24,310', dec: '.50' },
  { color: 'mint' as const, name: 'SBI Savings', num: '•••• 5123', whole: '62,940', dec: '.00' },
  { color: 'blue' as const, name: 'Cash', num: 'Wallet', whole: '3,200', dec: '.00' },
];

const GOAL_CARDS = [
  { color: 'yellow' as const, title: 'IPO reserve', due: 'by 10 Jan', sub: 'Zerodha ASBA', saved: '₹18,000', target: 'of ₹25,000', pct: 72 },
  { color: 'mint' as const, title: 'MacBook Air', due: 'by Jun', sub: 'Planned buy · HDFC', saved: '₹22,500', target: 'of ₹1,20,000', pct: 19 },
  { color: 'blue' as const, title: 'Emergency fund', due: 'monthly', sub: 'SBI RD', saved: '₹6,000', target: 'of ₹60,000', pct: 10 },
];

const BILLS = [
  { id: 'b1', mon: 'Mon', day: '15', title: 'Airtel postpaid', sub: 'Monthly · HDFC UPI', amt: '₹499', state: 'paid-cta' as const },
  { id: 'b2', mon: 'Wed', day: '17', title: 'Netflix', sub: 'Monthly · ICICI card', amt: '₹199', state: 'paid-cta' as const },
  { id: 'b3', mon: 'Jan', day: '1', title: 'Room rent', sub: 'Monthly · SBI', amt: '₹12,000', state: 'paid-cta' as const },
  { id: 'b4', mon: 'Dec', day: '10', title: 'Electricity', sub: 'Monthly · paid 10 Dec', amt: '₹1,140', state: 'done' as const },
  { id: 'b5', mon: 'Dec', day: '20', title: 'Gym', sub: 'Paused till Jan', amt: '₹1,500', state: 'paused' as const },
];

export function WalletScreen() {
  const { walletSegment, setWalletSegment, openSheet, push, showToast } = useNavigation();

  const headerCta =
    walletSegment === 'accounts'
      ? 'Add account'
      : walletSegment === 'goals'
        ? 'New goal'
        : 'Add bill';

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden flex flex-col">
      {/* Header */}
      <div
        style={{ paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' }}
        className="flex items-center justify-between px-[24px] mb-[20px] shrink-0"
      >
        <h1 className="intent-screen-title">Wallet</h1>
        <Pill variant="header" onClick={() => showToast(`${headerCta} sheet`)}>
          {headerCta}
        </Pill>
      </div>

      {/* Segment switch */}
      <div className="px-[24px] mb-[18px] shrink-0">
        <Segmented<WalletSegment>
          surface="dark"
          value={walletSegment}
          onChange={setWalletSegment}
          options={[
            { value: 'accounts', label: 'Accounts' },
            { value: 'goals', label: 'Goals' },
            { value: 'bills', label: 'Bills' },
          ]}
        />
      </div>

      {/* Segment 1: Accounts */}
      {walletSegment === 'accounts' && (
        <div className="overflow-y-auto no-scrollbar pb-[120px] flex-1 min-h-0">
          {ACCOUNT_CARDS.map((card, i) => (
            <div key={card.name} className="mx-[24px] mb-[26px]">
              <GlossyCard color={card.color} index={i} height={150} radius={24} overflowVisible>
                <div className="p-[18px_20px] h-full flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between text-[17px] font-medium">
                      <span>{card.name}</span>
                      <span>{card.num}</span>
                    </div>
                    <div className="text-[30px] font-semibold tracking-[-0.8px] mt-[14px] leading-none tabular-nums">
                      ₹{card.whole}
                      <small className="text-[17px] opacity-55">{card.dec}</small>
                    </div>
                  </div>

                  {/* Three action bubbles hanging over bottom edge */}
                  <div className="absolute left-[12px] bottom-[-14px] flex gap-[10px] z-20">
                    {(['plus', 'list', 'settings'] as const).map((icon) => (
                      <button
                        key={icon}
                        type="button"
                        onClick={() => {
                          if (icon === 'plus') openSheet('log');
                          else if (icon === 'list') openSheet('ledger');
                          else push('settings');
                        }}
                        aria-label={icon}
                        style={{
                          backgroundColor:
                            card.color === 'yellow'
                              ? 'var(--yellow)'
                              : card.color === 'mint'
                                ? 'var(--mint)'
                                : 'var(--blue)',
                          filter: 'brightness(0.88)',
                          boxShadow:
                            'inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 10px rgba(0,0,0,0.18)',
                        }}
                        className="intent-press w-[44px] h-[44px] rounded-full grid place-items-center border-0 cursor-pointer"
                      >
                        <Icon name={icon} size={19} />
                      </button>
                    ))}
                  </div>

                  {/* Overlapping circles card emblem */}
                  <svg
                    viewBox="0 0 46 28"
                    className="absolute right-[18px] bottom-[20px] w-[46px] h-[28px] pointer-events-none"
                    aria-hidden="true"
                  >
                    <circle cx="14" cy="14" r="12" fill="currentColor" opacity="0.35" />
                    <circle cx="30" cy="14" r="12" fill="currentColor" opacity="0.18" />
                  </svg>
                </div>
              </GlossyCard>
            </div>
          ))}
        </div>
      )}

      {/* Segment 2: Goals */}
      {walletSegment === 'goals' && (
        <div className="overflow-y-auto no-scrollbar pb-[120px] flex-1 min-h-0">
          <div className="px-[24px] pb-[18px] text-[15px] text-[var(--grey)]">
            Set aside <b className="text-[var(--white)] text-[17px]">₹46,500</b> across 3 goals
          </div>
          {GOAL_CARDS.map((goal, i) => (
            <div key={goal.title} className="mx-[16px] mb-[22px]">
              <GlossyCard color={goal.color} index={i} height={176} radius={28}>
                <div className="p-[18px_20px] h-full flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between text-[16.5px] font-semibold">
                      <span>{goal.title}</span>
                      <span className="opacity-60 font-medium">{goal.due}</span>
                    </div>
                    <div className="text-[14px] opacity-60 mt-[2px]">{goal.sub}</div>
                    <div className="text-[30px] font-bold tracking-[-0.8px] mt-[14px] leading-none tabular-nums">
                      {goal.saved}
                      <span className="text-[16px] opacity-50 font-semibold"> {goal.target}</span>
                    </div>
                  </div>

                  <div
                    className="h-[8px] rounded-[4px] overflow-hidden"
                    style={{ backgroundColor: 'rgba(0,0,0,0.14)' }}
                  >
                    <div
                      className="h-full rounded-[4px]"
                      style={{ width: `${goal.pct}%`, backgroundColor: 'currentColor' }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => showToast(`Added ₹1,000 to ${goal.title}`)}
                    aria-label={`Add to ${goal.title}`}
                    style={{
                      backgroundColor:
                        goal.color === 'blue'
                          ? 'var(--white)'
                          : goal.color === 'mint'
                            ? 'var(--mint-ink)'
                            : 'var(--ink)',
                      color:
                        goal.color === 'blue'
                          ? 'var(--blue)'
                          : goal.color === 'mint'
                            ? 'var(--mint)'
                            : 'var(--yellow)',
                    }}
                    className="intent-press absolute right-[16px] top-[58px] w-[44px] h-[44px] rounded-full grid place-items-center border-0 cursor-pointer"
                  >
                    <Icon name="plus" size={20} />
                  </button>
                </div>
              </GlossyCard>
            </div>
          ))}
        </div>
      )}

      {/* Segment 3: Bills */}
      {walletSegment === 'bills' && (
        <>
          <div className="px-[24px] pt-[6px]">
            <div className="text-[17px] font-medium text-[var(--grey)]">Due in next 7 days</div>
            <div className="intent-hero !text-[46px] mt-[8px]">
              ₹13,198<small className="intent-hero-decimals">.00</small>
            </div>
            <div className="text-[15px] text-[var(--grey)] mt-[10px]">
              4 bills · ₹1,450 a month in subscriptions
            </div>
          </div>

          <DockedSheet top="clamp(296px, 37.7dvh, 318px)">
            <div className="pb-[120px]">
              <div className="flex justify-between px-[20px] pt-[14px] pb-[2px] text-[14px] font-semibold text-[var(--grey-2)]">
                <span>This week</span>
                <span>Auto-logs when paid</span>
              </div>

              {BILLS.map((bill) => {
                const isInactive = bill.state !== 'paid-cta';
                return (
                  <div
                    key={bill.id}
                    style={{ opacity: bill.state === 'paused' ? 0.45 : 1 }}
                    className="flex items-center gap-[14px] px-[20px] py-[10px]"
                  >
                    <div
                      className={`w-[52px] h-[56px] rounded-[16px] text-center pt-[7px] shrink-0 ${
                        isInactive
                          ? 'bg-[var(--soft)] text-[var(--ink-2)]'
                          : 'bg-[var(--ink)] text-[var(--white)]'
                      }`}
                    >
                      <div className="text-[12px] opacity-70">{bill.mon}</div>
                      <div className="text-[20px] font-bold leading-[1.1]">{bill.day}</div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-[17px] font-medium text-[var(--ink-2)] truncate">
                        {bill.title}
                      </div>
                      <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px] truncate">
                        {bill.sub}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-medium text-[var(--ink-2)] tabular-nums">
                        {bill.amt}
                      </div>
                      <div className="mt-[6px]">
                        {bill.state === 'paid-cta' && (
                          <Chip
                            active
                            onClick={() => showToast(`Logged ${bill.title} · next due date moved`)}
                          >
                            Paid
                          </Chip>
                        )}
                        {bill.state === 'done' && (
                          <Chip className="!bg-[var(--soft)] !text-[var(--grey-icon)]">
                            <Icon name="check" size={14} />
                            Done
                          </Chip>
                        )}
                        {bill.state === 'paused' && (
                          <Chip>
                            <Icon name="pause" size={14} />
                            Paused
                          </Chip>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </DockedSheet>
        </>
      )}
    </div>
  );
}
