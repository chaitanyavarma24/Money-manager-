import type { CSSProperties, SVGProps } from 'react';
import mascotCatDark from '../assets/mascot-cat.svg';
import mascotCatLight from '../assets/mascot-cat-light.svg';

export type IntentDotTone = 'yellow' | 'mint' | 'blue' | 'coral';

export function toneToVar(tone: IntentDotTone): string {
  switch (tone) {
    case 'yellow':
      return 'var(--yellow)';
    case 'mint':
      return 'var(--mint)';
    case 'blue':
      return 'var(--blue)';
    case 'coral':
      return 'var(--coral)';
  }
}

export type IconName =
  | 'people'
  | 'home'
  | 'insights'
  | 'wallet'
  | 'plus'
  | 'qr'
  | 'bell'
  | 'back'
  | 'close'
  | 'search'
  | 'filter'
  | 'chevronDown'
  | 'chevronRight'
  | 'backspace'
  | 'food'
  | 'auto'
  | 'bill'
  | 'bag'
  | 'card'
  | 'grid'
  | 'heart'
  | 'check'
  | 'sms'
  | 'goal'
  | 'download'
  | 'split'
  | 'edit'
  | 'trash'
  | 'settings'
  | 'bolt'
  | 'more'
  | 'arrowRight'
  | 'pause'
  | 'refresh'
  | 'list'
  | 'coffee';

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  size?: number;
  filled?: boolean;
}

export function Icon({ name, size = 22, filled = false, className = '', style, ...rest }: IconProps) {
  const mergedStyle: CSSProperties = {
    width: size,
    height: size,
    flexShrink: 0,
    ...style,
  };

  const strokeProps: SVGProps<SVGSVGElement> = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    style: mergedStyle,
    className: `block ${className}`,
    ...rest,
  };

  switch (name) {
    case 'people':
      return (
        <svg {...strokeProps}>
          <circle cx="9" cy="7" r="3.2" fill={filled ? 'currentColor' : 'none'} />
          <path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6Z" fill={filled ? 'currentColor' : 'none'} />
          <circle cx="17" cy="8" r="2.6" fill={filled ? 'currentColor' : 'none'} />
          <path d="M16 14c3 0 5 2.2 5 5h-4" fill={filled ? 'currentColor' : 'none'} />
        </svg>
      );
    case 'home':
      return (
        <svg {...strokeProps}>
          <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" fill={filled ? 'currentColor' : 'none'} />
        </svg>
      );
    case 'insights':
      return (
        <svg {...strokeProps}>
          <path d="M12 3v9h9A9 9 0 1 1 12 3Z" fill={filled ? 'currentColor' : 'none'} />
          <path d="M15 2.5A7 7 0 0 1 21.5 9H15Z" fill={filled ? 'currentColor' : 'none'} />
        </svg>
      );
    case 'wallet':
      return (
        <svg {...strokeProps}>
          <rect x="2" y="6" width="17" height="12" rx="2.5" fill={filled ? 'currentColor' : 'none'} />
          <path d="M5 3.5h14a3 3 0 0 1 3 3V15" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...strokeProps}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'qr':
      return (
        <svg {...strokeProps}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" />
        </svg>
      );
    case 'bell':
      return (
        <svg {...strokeProps}>
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" fill="currentColor" stroke="none" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      );
    case 'back':
      return (
        <svg {...strokeProps}>
          <path d="M15 5l-7 7 7 7" />
        </svg>
      );
    case 'close':
      return (
        <svg {...strokeProps}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case 'search':
      return (
        <svg {...strokeProps}>
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      );
    case 'filter':
      return (
        <svg {...strokeProps}>
          <path d="M4 7h16M7 12h10M10 17h4" />
        </svg>
      );
    case 'chevronDown':
      return (
        <svg {...strokeProps}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case 'chevronRight':
      return (
        <svg {...strokeProps}>
          <path d="m9 6 6 6-6 6" />
        </svg>
      );
    case 'backspace':
      return (
        <svg {...strokeProps}>
          <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2ZM18 9l-6 6M12 9l6 6" />
        </svg>
      );
    case 'food':
      return (
        <svg {...strokeProps}>
          <path d="M3 11h18a9 9 0 0 1-18 0ZM8 7c0-2 2-2 2-4M12 7c0-2 2-2 2-4" />
        </svg>
      );
    case 'auto':
      return (
        <svg {...strokeProps}>
          <path d="M4 16V9a5 5 0 0 1 5-5h4l5 6v6M2 16h20M9 4v6h9" />
          <circle cx="6" cy="19" r="1.6" />
          <circle cx="18" cy="19" r="1.6" />
        </svg>
      );
    case 'bill':
      return (
        <svg {...strokeProps}>
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1ZM8 8h8M8 12h8M8 16h5" />
        </svg>
      );
    case 'bag':
      return (
        <svg {...strokeProps}>
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case 'card':
      return (
        <svg {...strokeProps}>
          <rect x="2" y="6" width="17" height="12" rx="2.5" />
          <path d="M5 3.5h14a3 3 0 0 1 3 3V15" />
        </svg>
      );
    case 'grid':
      return (
        <svg {...strokeProps}>
          <rect x="3" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="3" y="14" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...strokeProps}>
          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
        </svg>
      );
    case 'check':
      return (
        <svg {...strokeProps}>
          <path d="M5 12.5 10 17 19 7" />
        </svg>
      );
    case 'sms':
      return (
        <svg {...strokeProps}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'goal':
      return (
        <svg {...strokeProps}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
        </svg>
      );
    case 'download':
      return (
        <svg {...strokeProps}>
          <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
        </svg>
      );
    case 'split':
      return (
        <svg {...strokeProps}>
          <path d="M16 3h5v5M8 3H3v5M21 3l-7 7M3 3l7 7M12 14v7" />
        </svg>
      );
    case 'edit':
      return (
        <svg {...strokeProps}>
          <path d="M4 20h4L19 9l-4-4L4 16Z" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...strokeProps}>
          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...strokeProps}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
        </svg>
      );
    case 'bolt':
      return (
        <svg {...strokeProps}>
          <path d="M7 2v11h3v9l7-12h-4l4-8z" />
        </svg>
      );
    case 'more':
      return (
        <svg {...strokeProps}>
          <circle cx="5" cy="12" r="1.2" fill="currentColor" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" />
          <circle cx="19" cy="12" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'arrowRight':
      return (
        <svg {...strokeProps}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
    case 'pause':
      return (
        <svg {...strokeProps}>
          <path d="M8 5v14M16 5v14" />
        </svg>
      );
    case 'refresh':
      return (
        <svg {...strokeProps}>
          <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />
        </svg>
      );
    case 'list':
      return (
        <svg {...strokeProps}>
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
      );
    case 'coffee':
      return (
        <svg {...strokeProps}>
          <path d="M4 8h13v5a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6ZM17 9h2a2 2 0 0 1 0 6h-2M8 2v3M12 2v3" />
        </svg>
      );
  }
}

interface CatMascotProps {
  tone?: 'dark' | 'light';
  size?: number;
  crop?: 'peek' | 'full';
  className?: string;
}

/**
 * Peeking cat mascot imported directly from mascot-cat.svg / mascot-cat-light.svg.
 * Default crop shows the peeking area (x 0-1024, y 440-1024) with its flat bottom edge flush.
 */
export function CatMascot({
  tone = 'dark',
  size = 140,
  crop = 'peek',
  className = '',
}: CatMascotProps) {
  const src = tone === 'light' ? mascotCatLight : mascotCatDark;
  const height = crop === 'peek' ? Math.round((size * 584) / 1024) : size;

  return (
    <div
      style={{ width: size, height }}
      className={`relative overflow-hidden shrink-0 ${className}`}
      aria-hidden="true"
    >
      <img
        src={src}
        alt=""
        draggable={false}
        style={{ width: size, height: size, maxWidth: 'none' }}
        className={`block select-none pointer-events-none ${
          crop === 'peek' ? 'absolute left-0 bottom-0' : ''
        }`}
      />
    </div>
  );
}
