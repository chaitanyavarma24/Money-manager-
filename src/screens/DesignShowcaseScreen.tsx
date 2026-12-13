import { useState } from 'react';
import {
  Avatar,
  CatMascot,
  Chip,
  GlossyCard,
  IconCircle,
  Keypad,
  Pill,
  Row,
  Segmented,
  SwipeToConfirm,
  type KeypadOperator,
} from '../design';
import { useNavigation } from '../app/sheets';
import { DarkHeader } from './ScreenFrame';

export function DesignShowcaseScreen() {
  const { pop, showToast } = useNavigation();
  const [seg, setSeg] = useState<'a' | 'b'>('a');
  const [activeOp, setActiveOp] = useState<KeypadOperator | null>(null);
  const [val, setVal] = useState('640');

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-y-auto no-scrollbar pb-[44px]">
      <DarkHeader title="Design System" onBack={pop} />

      <div className="px-[24px] pt-[18px] space-y-[22px]">
        {/* Mascot & Pills */}
        <section>
          <div className="text-[13.5px] text-[var(--grey)] mb-[10px]">
            Mascot &amp; Pills (light / dark)
          </div>
          <div className="flex items-center gap-[12px] flex-wrap">
            <div className="rounded-[20px] bg-[var(--cream)] px-[10px] pt-[6px] overflow-hidden">
              <CatMascot tone="dark" size={64} crop="full" />
            </div>
            <div className="rounded-[20px] bg-[var(--card)] px-[10px] pt-[6px] overflow-hidden">
              <CatMascot tone="light" size={64} crop="full" />
            </div>
            <Pill variant="light" leadingIcon="plus" onClick={() => showToast('Light pill')}>
              Log
            </Pill>
            <Pill variant="dark" badge={3} onClick={() => showToast('Dark pill with badge')}>
              SMS
            </Pill>
          </div>
        </section>

        {/* GlossyCards */}
        <section className="space-y-[16px]">
          <div className="text-[13.5px] text-[var(--grey)]">GlossyCard (yellow, mint, blue)</div>
          <GlossyCard color="yellow" height={98} radius={24}>
            <div className="p-[16px_18px] flex justify-between items-center h-full">
              <div>
                <div className="text-[14px] opacity-65 font-medium">Primary · Yellow</div>
                <div className="text-[26px] font-bold tracking-[-0.8px]">₹24,310.50</div>
              </div>
              <IconCircle icon="food" size={42} tone="ink" />
            </div>
          </GlossyCard>
          <GlossyCard color="mint" height={98} radius={24}>
            <div className="p-[16px_18px] flex justify-between items-center h-full">
              <div>
                <div className="text-[14px] opacity-70 font-medium">Secondary · Mint</div>
                <div className="text-[26px] font-bold tracking-[-0.8px]">₹62,940.00</div>
              </div>
              <IconCircle icon="goal" size={42} tone="ink" />
            </div>
          </GlossyCard>
          <GlossyCard color="blue" height={98} radius={24}>
            <div className="p-[16px_18px] flex justify-between items-center h-full">
              <div>
                <div className="text-[14px] opacity-75 font-medium">Third · Blue</div>
                <div className="text-[26px] font-bold tracking-[-0.8px]">₹3,200.00</div>
              </div>
              <IconCircle icon="wallet" size={42} tone="ink" />
            </div>
          </GlossyCard>
        </section>

        {/* White card showcasing light primitives */}
        <section className="rounded-[30px] bg-[var(--sheet)] text-[var(--ink)] p-[18px] space-y-[18px]">
          <div className="flex items-center justify-between">
            <Segmented<'a' | 'b'>
              value={seg}
              onChange={setSeg}
              options={[
                { value: 'a', label: 'Expense' },
                { value: 'b', label: 'Income' },
              ]}
            />
            <div className="flex gap-[8px]">
              <Avatar seed={0} size={38} intentDot="yellow" />
              <Avatar seed={2} size={38} intentDot="mint" />
              <Avatar seed={4} size={38} intentDot="blue" />
            </div>
          </div>

          <div className="flex gap-[7px] flex-wrap">
            <Chip>Planned</Chip>
            <Chip dot="mint">Necessity</Chip>
            <Chip active dot="yellow">
              Convenience
            </Chip>
            <Chip dot="coral">Impulsive</Chip>
          </div>

          <div className="mx-[-18px]">
            <Row
              icon="food"
              iconTone="ink"
              intentDot="yellow"
              title="Swiggy"
              tag="Unplanned"
              subtitle="9:42 pm · HDFC UPI · Convenience"
              amount="−₹640"
              onClick={() => showToast('Row pressed')}
            />
          </div>

          <SwipeToConfirm
            label="Swipe to confirm"
            onConfirm={() => showToast('Confirmed via full drag!')}
          />

          <div className="text-center text-[24px] font-bold tabular-nums">₹{val || '0'}</div>
          <div className="mx-[-14px]">
            <Keypad
              activeOperator={activeOp}
              onOperator={(op) => setActiveOp(op)}
              onDigit={(d) => setVal((prev) => (prev === '0' ? d : prev + d))}
              onBackspace={() => setVal((prev) => (prev.length > 1 ? prev.slice(0, -1) : '0'))}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
