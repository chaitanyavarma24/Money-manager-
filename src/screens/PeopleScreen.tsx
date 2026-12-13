import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Avatar, Chip, DockedSheet, IconCircle, Pill, Segmented } from '../design';
import { useNavigation } from '../app/sheets';
import type { IntentDotTone } from '../design';

interface PersonPreview {
  id: string;
  name: string;
  seed: number;
  statusText: string;
  statusColor: string;
  direction: 'they-owe' | 'i-owe' | 'settled';
  reason: string;
  age: string;
  dot?: IntentDotTone;
  amount: number;
}

const PEOPLE_GRID: PersonPreview[] = [
  {
    id: 'kiran',
    name: 'Kiran',
    seed: 2,
    statusText: 'owes ₹2,400',
    statusColor: 'var(--yellow)',
    direction: 'they-owe',
    reason: 'Goa trip split',
    age: '12 days',
    dot: 'yellow',
    amount: 2400,
  },
  {
    id: 'ravi',
    name: 'Ravi',
    seed: 3,
    statusText: 'owes ₹1,600',
    statusColor: 'var(--mint)',
    direction: 'they-owe',
    reason: 'Cab to airport',
    age: '2 days',
    dot: 'mint',
    amount: 1600,
  },
  {
    id: 'sai',
    name: 'Sai',
    seed: 4,
    statusText: 'owes ₹650',
    statusColor: 'var(--mint)',
    direction: 'they-owe',
    reason: 'Biryani night',
    age: '4 days',
    dot: 'mint',
    amount: 650,
  },
  {
    id: 'anu',
    name: 'Anu',
    seed: 5,
    statusText: 'you owe ₹300',
    statusColor: 'var(--blue)',
    direction: 'i-owe',
    reason: 'Movie tickets',
    age: '3 days',
    dot: 'blue',
    amount: 300,
  },
  {
    id: 'vamsi',
    name: 'Vamsi',
    seed: 0,
    statusText: 'settled',
    statusColor: 'var(--grey)',
    direction: 'settled',
    reason: 'All clear',
    age: 'last week',
    amount: 0,
  },
  {
    id: 'meghana',
    name: 'Meghana',
    seed: 1,
    statusText: 'you owe ₹900',
    statusColor: 'var(--blue)',
    direction: 'i-owe',
    reason: 'Dinner split',
    age: '5 days',
    dot: 'blue',
    amount: 900,
  },
];

export function PeopleScreen() {
  const { openSheet, push, showToast } = useNavigation();
  const reduced = useReducedMotion();
  const [segment, setSegment] = useState<'they-owe' | 'i-owe'>('they-owe');

  const rows = PEOPLE_GRID.filter((p) => p.direction === segment);

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      {/* Header */}
      <div
        style={{ paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' }}
        className="flex items-center justify-between px-[24px]"
      >
        <h1 className="intent-screen-title">People</h1>
        <Pill variant="header" onClick={() => openSheet('split')}>
          Split
        </Pill>
      </div>

      {/* 3x2 person balance grid */}
      <div className="grid grid-cols-3 gap-y-[20px] px-[12px] pt-[22px] text-center">
        {PEOPLE_GRID.map((person) => (
          <button
            key={person.id}
            type="button"
            onClick={() => push('person-detail', { personId: person.id })}
            className="intent-press flex flex-col items-center bg-transparent border-0 p-0 cursor-pointer"
          >
            <Avatar seed={person.seed} size={86} />
            <div className="text-[17px] font-semibold text-[var(--white)] mt-[9px] leading-tight">
              {person.name}
            </div>
            <div
              className="text-[13.5px] font-semibold mt-[2px] tabular-nums"
              style={{ color: person.statusColor }}
            >
              {person.statusText}
            </div>
          </button>
        ))}
      </div>

      {/* Docked White Sheet */}
      <DockedSheet top="clamp(368px, 52.6dvh, 444px)">
        <div className="flex items-center justify-between px-[16px] pt-[12px] pb-[8px]">
          <Segmented<'they-owe' | 'i-owe'>
            value={segment}
            onChange={setSegment}
            options={[
              { value: 'they-owe', label: 'They owe' },
              { value: 'i-owe', label: 'I owe' },
            ]}
          />
          <IconCircle
            icon="search"
            size={38}
            iconSize={18}
            tone="soft"
            className="!text-[var(--grey-icon)]"
            onClick={() => showToast('Search people by name or split')}
            ariaLabel="Search people"
          />
        </div>

        <div className="pb-[120px]">
          {rows.map((person, idx) => (
            <motion.div
              key={person.id}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: reduced ? 0.15 : 0.5,
                delay: idx * 0.06,
                ease: [0.2, 0.8, 0.2, 1],
              }}
              className="flex items-center gap-[14px] px-[20px] py-[10px]"
            >
              <button
                type="button"
                onClick={() => push('person-detail', { personId: person.id })}
                className="intent-press flex-1 min-w-0 flex items-center gap-[14px] bg-transparent border-0 p-0 text-left cursor-pointer"
              >
                <Avatar seed={person.seed} size={46} intentDot={person.dot} />
                <div className="flex-1 min-w-0">
                  <div className="text-[17px] font-medium text-[var(--ink-2)] truncate">
                    {person.name}
                  </div>
                  <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px] truncate">
                    {person.reason} · {person.age}
                  </div>
                </div>
              </button>

              {segment === 'they-owe' ? (
                <Chip
                  active={idx === 0}
                  onClick={() =>
                    showToast(`WhatsApp reminder ready for ${person.name} (₹${person.amount.toLocaleString('en-IN')})`)
                  }
                >
                  Remind
                </Chip>
              ) : (
                <Chip
                  active={idx === 0}
                  onClick={() =>
                    showToast(`Pay ₹${person.amount.toLocaleString('en-IN')} to ${person.name} via UPI`)
                  }
                >
                  Pay
                </Chip>
              )}
            </motion.div>
          ))}
        </div>
      </DockedSheet>
    </div>
  );
}
