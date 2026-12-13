import { motion, AnimatePresence, useReducedMotion } from 'motion/react';

interface ToastProps {
  message: string | null;
  undoLabel?: string;
  onUndo?: () => void;
  onDismiss?: () => void;
}

export function Toast({ message, undoLabel = 'Undo', onUndo, onDismiss }: ToastProps) {
  const reduced = useReducedMotion();

  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="status"
          initial={reduced ? { opacity: 0 } : { y: 120, opacity: 0 }}
          animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: 120, opacity: 0 }}
          transition={{ duration: reduced ? 0.15 : 0.5, ease: [0.32, 0.72, 0, 1] }}
          onClick={onDismiss}
          className="absolute left-[16px] right-[16px] bottom-[96px] h-[54px] rounded-[27px] bg-[var(--ink)] text-[var(--white)] flex items-center justify-between pl-[20px] pr-[8px] text-[15px] font-semibold z-[60] shadow-[var(--shadow-toast)]"
        >
          <span className="truncate pr-2">{message}</span>
          {onUndo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUndo();
              }}
              className="intent-press h-[38px] px-[16px] rounded-[19px] bg-[var(--yellow)] text-[var(--ink)] font-bold text-[14.5px] border-0 cursor-pointer shrink-0"
            >
              {undoLabel}
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
