import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type GlossyCardColor = 'yellow' | 'mint' | 'blue';

interface GlossyCardProps {
  color: GlossyCardColor;
  children: ReactNode;
  index?: number;
  height?: number | string;
  radius?: number;
  overflowVisible?: boolean;
  onClick?: () => void;
  className?: string;
}

export function GlossyCard({
  color,
  children,
  index = 0,
  height,
  radius = 28,
  overflowVisible = false,
  onClick,
  className = '',
}: GlossyCardProps) {
  const reduced = useReducedMotion();

  const bgVar =
    color === 'yellow'
      ? 'var(--yellow)'
      : color === 'mint'
        ? 'var(--mint)'
        : 'var(--blue)';

  const fgVar =
    color === 'yellow'
      ? 'var(--ink)'
      : color === 'mint'
        ? 'var(--mint-ink)'
        : 'var(--white)';

  const motionProps = reduced
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        transition: { duration: 0.15 },
      }
    : {
        initial: { opacity: 0, y: 40, scale: 0.96 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: {
          duration: 0.6,
          delay: index * 0.08,
          ease: [0.32, 0.72, 0, 1] as const,
        },
      };

  const inner = (
    <div
      style={{
        height,
        color: fgVar,
      }}
      className="relative w-full"
    >
      {/* Same-colour blurred glow 20px below card */}
      <div
        aria-hidden="true"
        className="absolute left-[16px] right-[16px] bottom-[-20px] h-[44px] rounded-[30px] pointer-events-none"
        style={{
          backgroundColor: bgVar,
          filter: 'blur(24px)',
          opacity: 0.34,
        }}
      />

      {/* Solid coloured face with two translucent white circles on the right */}
      <div
        className={`relative w-full h-full ${overflowVisible ? 'overflow-visible' : 'overflow-hidden'}`}
        style={{
          borderRadius: radius,
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{
            backgroundColor: bgVar,
            borderRadius: radius,
          }}
        >
          <span
            className="absolute w-[360px] h-[360px] rounded-full right-[-190px] top-[-40px]"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.17)' }}
          />
          <span
            className="absolute w-[200px] h-[200px] rounded-full right-[-70px] top-[40px]"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.14)' }}
          />
        </div>

        <div className="relative z-10 w-full h-full">{children}</div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <motion.div
        {...motionProps}
        onClick={onClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
        className={`intent-press relative cursor-pointer ${className}`}
      >
        {inner}
      </motion.div>
    );
  }

  return (
    <motion.div {...motionProps} className={`relative ${className}`}>
      {inner}
    </motion.div>
  );
}
