import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

interface PillProps {
  children: ReactNode;
  variant?: 'light' | 'dark' | 'header';
  leadingIcon?: IconName;
  badge?: number;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}

export function Pill({
  children,
  variant = 'dark',
  leadingIcon,
  badge,
  onClick,
  className = '',
  ariaLabel,
}: PillProps) {
  const isLight = variant === 'light';
  const isHeader = variant === 'header';

  const baseStyles = isHeader
    ? 'h-[38px] min-h-[38px] rounded-[19px] bg-[var(--light-pill)] text-[var(--ink)] text-[16px] font-semibold px-[16px]'
    : isLight
      ? `h-[44px] min-h-[44px] rounded-full bg-[var(--light-pill)] text-[var(--ink)] text-[15.5px] font-semibold ${leadingIcon ? 'pl-[6px] pr-[15px]' : 'px-[15px]'}`
      : 'h-[44px] min-h-[44px] rounded-full bg-[var(--card)] text-[var(--white)] text-[15.5px] font-semibold px-[15px]';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`intent-press inline-flex items-center justify-center gap-[9px] whitespace-nowrap shrink-0 cursor-pointer select-none border-0 ${baseStyles} ${className}`}
    >
      {leadingIcon && isLight && (
        <span className="w-[32px] h-[32px] rounded-full bg-[var(--ink)] text-[var(--white)] grid place-items-center shrink-0">
          <Icon name={leadingIcon} size={17} />
        </span>
      )}
      {leadingIcon && !isLight && <Icon name={leadingIcon} size={19} />}
      <span>{children}</span>
      {typeof badge === 'number' && badge > 0 && (
        <span className="min-w-[20px] h-[20px] rounded-[10px] bg-[var(--yellow)] text-[var(--ink)] text-[12px] font-bold grid place-items-center px-[6px] tabular-nums">
          {badge}
        </span>
      )}
    </button>
  );
}
