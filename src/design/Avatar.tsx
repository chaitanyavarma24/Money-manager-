import { toneToVar, type IntentDotTone } from './Icon';

const HAIR_PATHS = [
  'M14 22c0-8 6-12 12-12s12 4 12 12c-3-4-7-5-12-5s-9 1-12 5Z',
  'M13 25c0-10 6-15 13-15s13 5 13 15c-2-3-3-7-5-8-2 2-8 3-14 2-3 1-5 3-7 6Z',
  'M12 28c0-12 6-18 14-18s14 6 14 18v8c-2 0-3-2-3-6V24c-4 1-10 0-14-4-3 3-6 5-8 6v4c0 4-1 6-3 6Z',
  'M15 21c1-7 6-10 11-10s10 3 11 10c-3-2-8-3-11-3s-8 1-11 3Z',
  'M14 24c0-9 5-14 12-14 4 0 7 1 9 4 2 1 4 4 4 10-4-1-6-4-7-6-4 3-11 4-18 6Z',
  'M13 26c-1-10 5-16 13-16s14 6 13 16c-2-5-4-7-6-7-5 0-6 3-14 3-2 0-4 1-6 4Z',
];

const BG_VARS = [
  'var(--av-bg-0)',
  'var(--av-bg-1)',
  'var(--av-bg-2)',
  'var(--av-bg-3)',
  'var(--av-bg-4)',
  'var(--av-bg-5)',
];

const SKIN_VARS = [
  'var(--av-skin-0)',
  'var(--av-skin-1)',
  'var(--av-skin-2)',
  'var(--av-skin-3)',
  'var(--av-skin-4)',
  'var(--av-skin-5)',
];

interface AvatarProps {
  seed?: number;
  size?: number;
  intentDot?: IntentDotTone;
  ring?: 'none' | 'dark' | 'card';
  dimmed?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

export function Avatar({
  seed = 0,
  size = 46,
  intentDot,
  ring = 'none',
  dimmed = false,
  onClick,
  ariaLabel,
  className = '',
}: AvatarProps) {
  const idx = Math.abs(seed) % 6;
  const ringStyle =
    ring === 'dark'
      ? '0 0 0 3px var(--ink)'
      : ring === 'card'
        ? '0 0 0 4px var(--card)'
        : undefined;

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick, 'aria-label': ariaLabel } : {})}
      style={{
        width: size,
        height: size,
        boxShadow: ringStyle,
        opacity: dimmed ? 0.5 : 1,
      }}
      className={`relative rounded-full shrink-0 inline-grid place-items-center border-0 p-0 bg-transparent ${
        onClick ? 'intent-press cursor-pointer' : ''
      } ${className}`}
    >
      <svg viewBox="0 0 52 52" width={size} height={size} className="block rounded-full">
        <circle cx="26" cy="26" r="26" fill={BG_VARS[idx]} />
        <path d="M12 52c1-9 7-13 14-13s13 4 14 13Z" fill="var(--ink)" />
        <rect
          x="22"
          y="31"
          width="8"
          height="9"
          rx="3"
          fill={SKIN_VARS[idx]}
          stroke="var(--ink)"
          strokeWidth="1.4"
        />
        <ellipse
          cx="26"
          cy="25"
          rx="11"
          ry="12.5"
          fill={SKIN_VARS[idx]}
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <path d={HAIR_PATHS[idx]} fill="var(--ink)" />
        <circle cx="22" cy="26" r="1.3" fill="var(--ink)" />
        <circle cx="30" cy="26" r="1.3" fill="var(--ink)" />
        <path
          d="M23 31.5c1.8 1.4 4.2 1.4 6 0"
          stroke="var(--ink)"
          strokeWidth="1.4"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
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
