import { motion, useReducedMotion } from 'motion/react';
import { Icon, type IconName } from './Icon';

export type NavTabId = 'people' | 'home' | 'insights' | 'wallet';

interface NavPillProps {
  activeTab: NavTabId;
  onSelect: (tab: NavTabId) => void;
}

const ITEMS: Array<{ id: NavTabId; label: string; icon: IconName }> = [
  { id: 'people', label: 'People', icon: 'people' },
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'insights', label: 'Insights', icon: 'insights' },
  { id: 'wallet', label: 'Wallet', icon: 'wallet' },
];

export function NavPill({ activeTab, onSelect }: NavPillProps) {
  const reduced = useReducedMotion();

  return (
    <nav
      aria-label="Primary"
      style={{ bottom: 'calc(var(--nav-bottom) + env(safe-area-inset-bottom, 0px))' }}
      className="absolute left-1/2 -translate-x-1/2 h-[58px] rounded-[29px] bg-[var(--nav-bg)] backdrop-blur-md flex items-center gap-[6px] px-[6px] shadow-[var(--shadow-nav)] z-30"
    >
      {ITEMS.map((item) => {
        const isActive = item.id === activeTab;
        return (
          <button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onSelect(item.id)}
            style={{ width: isActive ? 78 : 62 }}
            className={`intent-press relative h-[46px] rounded-[23px] grid place-items-center border-0 cursor-pointer bg-transparent transition-[width] duration-200 ${
              isActive ? 'text-[var(--ink)]' : 'text-[var(--grey)]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="intent-nav-active-pill"
                transition={
                  reduced
                    ? { duration: 0.15 }
                    : { type: 'spring', stiffness: 420, damping: 34 }
                }
                className="absolute inset-0 rounded-[23px] bg-[var(--sheet)]"
              />
            )}
            <span className="relative z-10">
              <Icon name={item.icon} size={23} filled />
            </span>
          </button>
        );
      })}
    </nav>
  );
}
