import type { ReactNode } from 'react';
import { toneToVar, type IntentDotTone } from './Icon';

interface ChipProps {
  children: ReactNode;
  active?: boolean;
  tone?: 'light' | 'dark';
  dot?: IntentDotTone;
  onClick?: () => void;
  className?: string;
}

export function Chip({
  children,
  active = false,
  tone = 'light',
  dot,
  onClick,
  className = '',
}: ChipProps) {
  const palette =
    tone === 'dark'
      ? active
        ? 'h-[38px] rounded-[19px] px-[14px] bg-[var(--light-pill)] text-[var(--ink)]'
        : 'h-[38px] rounded-[19px] px-[14px] bg-[var(--card)] text-[var(--dark-chip-text)]'
      : active
        ? 'h-[34px] rounded-[17px] px-[13px] bg-[var(--ink)] text-[var(--white)]'
        : 'h-[34px] rounded-[17px] px-[13px] bg-[var(--soft)] text-[var(--ink-chip)]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`intent-press inline-flex items-center gap-[7px] text-[14.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer select-none border-0 ${palette} ${className}`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="w-[8px] h-[8px] rounded-full shrink-0"
          style={{ backgroundColor: toneToVar(dot) }}
        />
      )}
      <span className="inline-flex items-center gap-[6px]">{children}</span>
    </button>
  );
}
