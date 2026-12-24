import { useId } from 'react';
import { toneToVar, type IntentDotTone } from './Icon';

/*
 * Six illustrated people. Flat and soft: no outlines, warm Indian skin tones, a little
 * light from the top so they sit on the dark screens without looking like stickers.
 */
const HAIR_PATHS = [
  'M15.5 23c-.6-7.4 4.2-12.2 10.5-12.2 6.4 0 11.1 4.8 10.5 12.2-1.3-3.6-4.2-5.6-7.6-6.1-3.9 1.8-9.4 2.3-13.4 6.1Z',
  'M15 24c-1-8 4-13.5 11-13.5 6.8 0 11.6 5 11 12.5-2-2.7-3.6-5.6-4.5-7.4-3.3 2.6-10 3-17.5 8.4Z',
  'M14.5 25c-.8-9 4.6-14.8 11.5-14.8S38.3 16 37.5 25v11.5c-1.6-.2-2.6-1.6-2.6-4.2V22.8c-4.4-.3-9.7-2.6-12.4-5.6-1.9 3-4.2 5-5.4 5.9v9.2c0 2.6-1 4-2.6 4.2Z',
  'M15.2 22.5c-1.4-1.6-1-4.6 1-5.6-.2-2.6 2-4.6 4.4-4.2 1.2-1.9 3.6-2.6 5.6-1.6 2-1.2 4.6-.6 5.8 1.4 2.4-.2 4.4 1.8 4.2 4.2 1.9 1 2.4 3.9 1 5.8-2.2-2.4-5.6-3.8-10.6-3.8s-9.2 1.4-11.4 3.8Z',
  'M14.4 26c-.7-9.5 4.4-15.4 11.6-15.4S38.3 16.5 37.6 26c.1 3-.5 5.4-1.6 6.8-.7-4.5-1.2-8.8-1.7-11.2-5.9-.1-11.3-2-14-4.8-1.8 2.6-3.4 4.1-4.6 4.8-.6 2.6-1 6.3-1.6 11.2-1.1-1.4-1.7-3.8-1.6-6.8Z',
  'M15.3 23.4c-.9-7.6 3.9-12.9 10.9-12.9 5.4 0 9.4 2.8 10.7 7.4.4 1.6.3 3.4-.2 5.1-2.5-3.9-7.2-5.6-12.4-5.2-3.6.3-6.9 2.2-9 5.6Z',
];
const BG_VARS = ['var(--av-bg-0)', 'var(--av-bg-1)', 'var(--av-bg-2)', 'var(--av-bg-3)', 'var(--av-bg-4)', 'var(--av-bg-5)'];
const SKIN = ['#E6B88E', '#D6A276', '#C48C61', '#B27850', '#E0AC82', '#CC976B'];
const SKIN_SHADE = ['#D19F76', '#C08B60', '#AD764C', '#9B643E', '#C9956B', '#B58157'];
const HAIR = ['#241A15', '#2E211A', '#1B1714', '#3A2A1F', '#2A1E18', '#171310'];
const SHIRT = ['#2F3A4A', '#6B4F3A', '#3D5A4C', '#7A3E48', '#4A4A55', '#8A6A2F'];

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
  const uid = useId().replace(/:/g, '');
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
      <svg viewBox="0 0 52 52" width={size} height={size} className="block rounded-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${uid}-bg`} cx="35%" cy="25%" r="80%">
            <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-face`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={SKIN[idx]} />
            <stop offset="1" stopColor={SKIN_SHADE[idx]} />
          </linearGradient>
        </defs>
        <circle cx="26" cy="26" r="26" fill={BG_VARS[idx]} />
        <circle cx="26" cy="26" r="26" fill={`url(#${uid}-bg)`} />
        <path d="M10 52c.8-8.2 7.2-12.6 16-12.6s15.2 4.4 16 12.6Z" fill={SHIRT[idx]} />
        <path d="M22.6 39.7 26 43.2l3.4-3.5" stroke="rgba(255,255,255,0.22)" strokeWidth="1.1" fill="none" strokeLinecap="round" />
        <rect x="22.6" y="32.5" width="6.8" height="7.6" rx="3" fill={SKIN_SHADE[idx]} />
        <ellipse cx="15.7" cy="26" rx="1.7" ry="2.5" fill={SKIN_SHADE[idx]} />
        <ellipse cx="36.3" cy="26" rx="1.7" ry="2.5" fill={SKIN_SHADE[idx]} />
        <ellipse cx="26" cy="25" rx="10.4" ry="11.6" fill={`url(#${uid}-face)`} />
        <path d={HAIR_PATHS[idx]} fill={HAIR[idx]} />
        <path d="M20.2 22.6q1.9-.9 3.8 0M28 22.6q1.9-.9 3.8 0" stroke={HAIR[idx]} strokeWidth="1.1" fill="none" strokeLinecap="round" opacity="0.85" />
        <ellipse cx="22.1" cy="25.8" rx="1.15" ry="1.45" fill="#2A1F1A" />
        <ellipse cx="29.9" cy="25.8" rx="1.15" ry="1.45" fill="#2A1F1A" />
        <path d="M26 27.4q.9 1.6-.6 2.2" stroke={SKIN_SHADE[idx]} strokeWidth="1" fill="none" strokeLinecap="round" />
        <path d="M23.7 31.3q2.3 1.3 4.6 0" stroke="#8A4A3C" strokeWidth="1.15" fill="none" strokeLinecap="round" />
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
