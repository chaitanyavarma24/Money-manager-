import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ModalSheet } from './Sheet';

const EASE = [0.32, 0.72, 0, 1] as const;

interface FormSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  saveLabel: string;
  saveDisabled?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
  topOffset?: number;
  children: ReactNode;
}

/** In-screen form sheet: dim backdrop, white sheet, title, fields, one dark save button. */
export function FormSheet({
  open,
  title,
  onClose,
  onSave,
  saveLabel,
  saveDisabled,
  onRemove,
  removeLabel = 'Remove',
  topOffset = 150,
  children,
}: FormSheetProps) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.12 : 0.24 }}
          className="absolute inset-0 z-[60] bg-[rgba(0,0,0,0.45)]"
        >
          <motion.div
            initial={reduced ? { opacity: 0 } : { y: '100%' }}
            animate={reduced ? { opacity: 1 } : { y: 0 }}
            exit={reduced ? { opacity: 0 } : { y: '100%' }}
            transition={{ duration: reduced ? 0.15 : 0.42, ease: EASE }}
            className="absolute inset-0"
          >
            <ModalSheet onClose={onClose} showPeekCard={false} topOffset={topOffset}>
              <div className="px-[22px] pt-[6px] pb-[28px] flex flex-col gap-[18px]">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[22px] font-semibold tracking-[-0.4px] text-[var(--ink)]">
                    {title}
                  </h2>
                  {onRemove && (
                    <button
                      type="button"
                      onClick={onRemove}
                      className="intent-press h-[36px] px-[14px] rounded-full bg-[var(--soft)] text-[var(--danger)] text-[14px] font-semibold border-0 cursor-pointer shrink-0"
                    >
                      {removeLabel}
                    </button>
                  )}
                </div>
                {children}
                <button
                  type="button"
                  disabled={saveDisabled}
                  onClick={onSave}
                  className="intent-press mt-[4px] w-full h-[54px] rounded-[27px] bg-[var(--ink)] text-[var(--white)] text-[16px] font-semibold border-0 cursor-pointer disabled:opacity-35 disabled:cursor-default"
                >
                  {saveLabel}
                </button>
              </div>
            </ModalSheet>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-[8px]">
        <span className="text-[13.5px] font-medium text-[var(--ink-chip)]">{label}</span>
        {hint && <span className="text-[12.5px] text-[var(--grey-2)]">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  autoFocus,
  maxLength = 40,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  maxLength?: number;
}) {
  return (
    <input
      type="text"
      value={value}
      autoFocus={autoFocus}
      maxLength={maxLength}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full h-[52px] rounded-[18px] bg-[var(--soft)] px-[16px] border-0 outline-none text-[17px] font-medium text-[var(--ink)] placeholder:text-[var(--grey-2)]"
    />
  );
}

export function AmountInput({
  value,
  onChange,
  placeholder = '0',
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="flex items-center h-[54px] rounded-[18px] bg-[var(--soft)] px-[16px]">
      <span className="text-[22px] font-semibold text-[var(--ink-chip)] mr-[6px]">₹</span>
      <input
        type="text"
        inputMode="decimal"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))}
        placeholder={placeholder}
        className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[24px] font-semibold tracking-[-0.6px] text-[var(--ink)] tabular-nums placeholder:text-[var(--grey-bar)]"
      />
    </div>
  );
}

export function ChoiceChips<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <div className="flex flex-wrap gap-[7px]">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`intent-press h-[36px] px-[14px] rounded-full text-[14px] font-semibold border-0 cursor-pointer ${
              selected ? 'bg-[var(--ink)] text-[var(--white)]' : 'bg-[var(--soft)] text-[var(--ink-2)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function parseAmount(text: string): number {
  const n = Number.parseFloat(text);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}
