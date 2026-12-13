import { Icon, toneToVar, type IconName, type IntentDotTone } from './Icon';

interface IconCircleProps {
  icon: IconName;
  size?: number;
  iconSize?: number;
  tone?: 'soft' | 'dark' | 'ink' | 'yellow' | 'mint' | 'blue' | 'glass';
  intentDot?: IntentDotTone;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

export function IconCircle({
  icon,
  size = 46,
  iconSize,
  tone = 'soft',
  intentDot,
  onClick,
  ariaLabel,
  className = '',
}: IconCircleProps) {
  const computedIconSize = iconSize ?? Math.round(size * 0.46);

  const toneClasses: Record<NonNullable<IconCircleProps['tone']>, string> = {
    soft: 'bg-[var(--soft)] text-[var(--ink)]',
    dark: 'bg-[var(--card)] text-[var(--white)]',
    ink: 'bg-[var(--ink)] text-[var(--white)]',
    yellow: 'bg-[var(--yellow)] text-[var(--ink)]',
    mint: 'bg-[var(--mint)] text-[var(--mint-ink)]',
    blue: 'bg-[var(--blue)] text-[var(--white)]',
    glass: 'bg-white/12 text-[var(--white)]',
  };

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick, 'aria-label': ariaLabel } : {})}
      style={{ width: size, height: size }}
      className={`relative rounded-full grid place-items-center shrink-0 border-0 ${
        onClick ? 'intent-press cursor-pointer' : ''
      } ${toneClasses[tone]} ${className}`}
    >
      <Icon name={icon} size={computedIconSize} />
      {intentDot && (
        <span
          aria-hidden="true"
          className="absolute right-[-1px] bottom-[-1px] w-[14px] h-[14px] rounded-full border-[2.5px] border-[var(--sheet)]"
          style={{ backgroundColor: toneToVar(intentDot) }}
        />
      )}
    </Tag>
  );
}
