import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { CatMascot, Icon, IconCircle, Pill, type IconName } from '../design';

interface DarkHeaderProps {
  title?: string;
  onBack?: () => void;
  closeIcon?: boolean;
  rightSlot?: ReactNode;
  className?: string;
}

/**
 * Standard dark screen header row:
 * 16px below safe-area/status inset, 42px round dark buttons, centered 20px title.
 */
export function DarkHeader({
  title,
  onBack,
  closeIcon = false,
  rightSlot,
  className = '',
}: DarkHeaderProps) {
  return (
    <header
      style={{ paddingTop: 'calc(var(--header-top) + env(safe-area-inset-top, 0px))' }}
      className={`flex items-center justify-between px-[24px] shrink-0 ${className}`}
    >
      <div className="w-[42px] h-[42px] flex items-center justify-start shrink-0">
        {onBack && (
          <IconCircle
            icon={closeIcon ? 'close' : 'back'}
            size={42}
            iconSize={21}
            tone="dark"
            onClick={onBack}
            ariaLabel={closeIcon ? 'Close' : 'Back'}
          />
        )}
      </div>

      {title ? (
        <h1 className="text-[20px] font-semibold tracking-[-0.3px] text-[var(--white)] truncate px-2">
          {title}
        </h1>
      ) : (
        <span />
      )}

      <div className="min-w-[42px] h-[42px] flex items-center justify-end shrink-0">
        {rightSlot}
      </div>
    </header>
  );
}

interface CatEmptyStateProps {
  message: string;
  /** Small contextual glyph instead of the cat. The cat is kept for first-run moments only. */
  icon?: IconName;
  /** One quieter line under the message */
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
  surface?: 'light' | 'dark';
  className?: string;
}

/**
 * Brand empty state: flat peeking cat mascot, one short line, and one primary action.
 */
export function CatEmptyState({
  message,
  icon,
  hint,
  actionLabel,
  onAction,
  surface = 'light',
  className = '',
}: CatEmptyStateProps) {
  const isLight = surface === 'light';

  return (
    <div
      className={`flex flex-col items-center justify-center text-center px-[24px] py-[28px] ${className}`}
    >
      {icon ? (
        <div
          className={`w-[64px] h-[64px] rounded-[22px] grid place-items-center ${
            isLight ? 'bg-[var(--soft)] text-[var(--ink-2)]' : 'bg-[var(--card-2)] text-[var(--white)]'
          }`}
        >
          <Icon name={icon} size={28} />
        </div>
      ) : (
        <div
          className={`w-[164px] flex justify-center border-b ${
            isLight ? 'border-[var(--hairline)]' : 'border-[var(--card-2)]'
          }`}
        >
          <CatMascot tone={isLight ? 'dark' : 'light'} size={140} crop="peek" />
        </div>
      )}

      <p
        className={`mt-[14px] text-[15.5px] font-medium ${
          isLight ? 'text-[var(--ink-chip)]' : 'text-[var(--grey)]'
        }`}
      >
        {message}
      </p>
      {hint && (
        <p className={`mt-[4px] max-w-[280px] text-[13.5px] [text-wrap:balance] ${isLight ? 'text-[var(--grey-2)]' : 'text-[var(--grey)] opacity-75'}`}>
          {hint}
        </p>
      )}

      {actionLabel && onAction && (
        <div className="mt-[16px]">
          {isLight ? (
            <button
              type="button"
              onClick={onAction}
              className="intent-press h-[44px] min-h-[44px] px-[20px] rounded-full bg-[var(--ink)] text-[var(--white)] text-[15px] font-semibold border-0 cursor-pointer"
            >
              {actionLabel}
            </button>
          ) : (
            <Pill variant="light" onClick={onAction}>
              {actionLabel}
            </Pill>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Counts a hero rupee figure smoothly from previous value to target using ease-out quart.
 * First launch counts from 0 over 1100ms; subsequent changes take 700ms.
 */
export function useHeroRoll(target: number): number {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(reduced ? target : 0);
  const prevRef = useRef(reduced ? target : 0);
  const firstRef = useRef(true);

  useEffect(() => {
    if (reduced) {
      setDisplay(target);
      prevRef.current = target;
      firstRef.current = false;
      return;
    }

    const from = firstRef.current ? 0 : prevRef.current;
    const dur = firstRef.current ? 1100 : 700;
    firstRef.current = false;
    prevRef.current = target;

    const start = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 4);
      setDisplay(from + (target - from) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(step);
      }
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced]);

  return display;
}

export function formatRupeesParts(amount: number): { whole: string; decimals: string } {
  const totalPaise = Math.round(Math.abs(amount) * 100);
  const wholeNum = Math.floor(totalPaise / 100);
  const dec = String(totalPaise % 100).padStart(2, '0');
  return {
    whole: wholeNum.toLocaleString('en-IN'),
    decimals: dec,
  };
}
