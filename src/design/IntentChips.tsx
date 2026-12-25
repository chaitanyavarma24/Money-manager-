import { useState } from 'react';
import type { IntentType } from '../types/finance';
import { Chip } from './Chip';
import { hapticLight } from '../services/haptics';

/**
 * The one question every payment gets: why did you spend it?
 * Three plain answers, and "Other" for anything else in your own words.
 * Older, finer intents (convenience, social...) still show under the closest of the three.
 */
export type SimpleTag = 'need' | 'want' | 'impulse' | 'other';

export const SIMPLE_TAGS: Array<{ id: Exclude<SimpleTag, 'other'>; label: string; intent: IntentType; dot: 'mint' | 'yellow' | 'coral' }> = [
  { id: 'need', label: 'Need', intent: 'necessity', dot: 'mint' },
  { id: 'want', label: 'Want', intent: 'optional', dot: 'yellow' },
  { id: 'impulse', label: 'Impulse', intent: 'impulsive', dot: 'coral' },
];

export function simpleTagOf(intent: IntentType, reason?: string): SimpleTag {
  if (reason?.trim()) return 'other';
  if (intent === 'necessity' || intent === 'planned') return 'need';
  if (intent === 'impulsive' || intent === 'regrettable') return 'impulse';
  return 'want';
}

/** Short words for rows and receipts */
export function tagText(intent: IntentType, reason?: string): string {
  const r = reason?.trim();
  if (r) return r;
  return SIMPLE_TAGS.find((t) => t.id === simpleTagOf(intent))?.label ?? 'Want';
}

interface IntentChipsProps {
  intent: IntentType;
  reason?: string;
  onChange: (intent: IntentType, reason: string) => void;
  /** Extra chips after the tags (e.g. "+ Split") */
  children?: React.ReactNode;
  className?: string;
  /** 'start' lines the chips up with a form label instead of centring them */
  align?: 'center' | 'start';
}

export function IntentChips({ intent, reason = '', onChange, children, className = '', align = 'center' }: IntentChipsProps) {
  const current = simpleTagOf(intent, reason);
  const [typing, setTyping] = useState(current === 'other');

  return (
    <div className={className} data-swipe-ignore>
      <div className={`flex gap-[7px] max-[380px]:gap-[5px] flex-wrap ${align === 'start' ? 'justify-start' : 'justify-center'}`}>
        {SIMPLE_TAGS.map((t) => (
          <Chip
            key={t.id}
            dot={t.dot}
            className="max-[380px]:!px-[10px]"
            active={!typing && current === t.id}
            onClick={() => {
              hapticLight();
              setTyping(false);
              onChange(t.intent, '');
            }}
          >
            {t.label}
          </Chip>
        ))}
        <Chip
          className="max-[380px]:!px-[10px]"
          active={typing}
          onClick={() => {
            hapticLight();
            setTyping(true);
          }}
        >
          {current === 'other' && !typing ? reason : 'Other'}
        </Chip>
        {children}
      </div>
      {typing && (
        <div className={`flex mt-[10px] ${align === 'start' ? '' : 'justify-center px-[18px]'}`}>
          <input
            autoFocus
            value={reason}
            maxLength={40}
            onChange={(e) => onChange('optional', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            placeholder="Why? e.g. gift for amma"
            aria-label="Your own reason"
            className={`w-full ${align === 'start' ? '' : 'max-w-[300px] '}h-[40px] rounded-full bg-[var(--soft)] px-[16px] text-[15px] text-[var(--ink)] placeholder:text-[var(--grey-2)] border-0 outline-none ${align === 'start' ? 'text-left' : 'text-center'}`}
          />
        </div>
      )}
    </div>
  );
}
