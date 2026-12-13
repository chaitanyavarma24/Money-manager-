import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { hapticMedium } from '../services/haptics';
import { Avatar } from './Avatar';
import { IconCircle } from './IconCircle';
import type { IconName, IntentDotTone } from './Icon';

interface RowProps {
  title: string;
  subtitle?: string;
  tag?: string;
  amount?: string;
  amountTone?: 'default' | 'positive' | 'muted';
  icon?: IconName;
  iconTone?: 'soft' | 'ink' | 'yellow' | 'mint' | 'blue';
  avatarSeed?: number;
  intentDot?: IntentDotTone;
  rightSlot?: ReactNode;
  onClick?: () => void;
  onHoldDelete?: () => void;
  index?: number;
  className?: string;
}

const HOLD_DURATION_MS = 600;
const HOLD_VISUAL_DELAY_MS = 70;
const RING_RADIUS = 24.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function Row({
  title,
  subtitle,
  tag,
  amount,
  amountTone = 'default',
  icon,
  iconTone = 'soft',
  avatarSeed,
  intentDot,
  rightSlot,
  onClick,
  onHoldDelete,
  index = 0,
  className = '',
}: RowProps) {
  const reduced = useReducedMotion();
  const [holdProgress, setHoldProgress] = useState(0);

  const rafRef = useRef<number | null>(null);
  const startPointRef = useRef<{ x: number; y: number; startedAt: number } | null>(null);
  const holdTriggeredRef = useRef(false);

  const cancelHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startPointRef.current = null;
    setHoldProgress(0);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!onHoldDelete || e.button !== 0) return;
    holdTriggeredRef.current = false;
    const startedAt = performance.now();
    startPointRef.current = { x: e.clientX, y: e.clientY, startedAt };

    const tick = (now: number) => {
      const st = startPointRef.current;
      if (!st) return;
      const elapsed = now - st.startedAt;
      if (elapsed >= HOLD_DURATION_MS) {
        holdTriggeredRef.current = true;
        cancelHold();
        hapticMedium();
        onHoldDelete();
        return;
      }
      if (elapsed > HOLD_VISUAL_DELAY_MS) {
        const p = Math.min(
          1,
          (elapsed - HOLD_VISUAL_DELAY_MS) / (HOLD_DURATION_MS - HOLD_VISUAL_DELAY_MS)
        );
        setHoldProgress(p);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const st = startPointRef.current;
    if (!st) return;
    if (Math.hypot(e.clientX - st.x, e.clientY - st.y) > 10) {
      cancelHold();
    }
  };

  const handleClick = () => {
    if (holdTriggeredRef.current) {
      holdTriggeredRef.current = false;
      return;
    }
    onClick?.();
  };

  const amountColor =
    amountTone === 'positive'
      ? 'text-[var(--positive)]'
      : amountTone === 'muted'
        ? 'text-[var(--grey-2)]'
        : 'text-[var(--ink-2)]';

  const iconNode =
    typeof avatarSeed === 'number' ? (
      <Avatar seed={avatarSeed} size={46} intentDot={intentDot} />
    ) : icon ? (
      <IconCircle icon={icon} size={46} tone={iconTone} intentDot={intentDot} />
    ) : null;

  const content = (
    <>
      {iconNode && (
        <div className="relative shrink-0">
          {iconNode}
          {holdProgress > 0 && (
            <svg
              viewBox="0 0 54 54"
              width={54}
              height={54}
              className="absolute -left-[4px] -top-[4px] pointer-events-none"
              aria-hidden="true"
            >
              <circle
                cx="27"
                cy="27"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--danger)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - holdProgress)}
                transform="rotate(-90 27 27)"
              />
            </svg>
          )}
        </div>
      )}

      <div className="flex-1 min-w-0 text-left">
        <div className="text-[17px] font-medium text-[var(--ink-2)] leading-tight flex items-center flex-wrap">
          <span className="truncate">{title}</span>
          {tag && (
            <span className="inline-block text-[11.5px] font-bold px-[7px] py-[2px] rounded-[7px] bg-[var(--tag-bg)] text-[var(--tag-ink)] ml-[6px] shrink-0">
              {tag}
            </span>
          )}
        </div>
        {subtitle && (
          <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px] truncate">{subtitle}</div>
        )}
      </div>

      {rightSlot ? (
        <div className="shrink-0">{rightSlot}</div>
      ) : amount ? (
        <div className={`text-[17px] font-medium text-right whitespace-nowrap shrink-0 tabular-nums ${amountColor}`}>
          {amount}
        </div>
      ) : null}
    </>
  );

  const motionProps = reduced
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        transition: { duration: 0.15 },
      }
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: {
          duration: 0.5,
          delay: Math.min(index, 8) * 0.06,
          ease: [0.2, 0.8, 0.2, 1] as const,
        },
      };

  if (onClick || onHoldDelete) {
    return (
      <motion.button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={cancelHold}
        onPointerCancel={cancelHold}
        onPointerLeave={cancelHold}
        onContextMenu={(e) => {
          if (onHoldDelete) e.preventDefault();
        }}
        onClick={handleClick}
        {...motionProps}
        className={`intent-press w-full flex items-center gap-[14px] px-[20px] py-[10px] bg-transparent border-0 cursor-pointer text-left select-none ${className}`}
      >
        {content}
      </motion.button>
    );
  }

  return (
    <motion.div
      {...motionProps}
      className={`w-full flex items-center gap-[14px] px-[20px] py-[10px] ${className}`}
    >
      {content}
    </motion.div>
  );
}
