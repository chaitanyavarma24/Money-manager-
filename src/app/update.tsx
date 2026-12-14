import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CatMascot, Icon } from '../design';
import { installUpdate, type UpdateInfo } from '../services/updates';

const EASE = [0.32, 0.72, 0, 1] as const;

interface UpdateContextValue {
  showUpdate: (info: UpdateInfo) => void;
}

const UpdateContext = createContext<UpdateContextValue>({ showUpdate: () => undefined });

export function useUpdate(): UpdateContextValue {
  return useContext(UpdateContext);
}

type Phase = 'idle' | 'downloading' | 'installing' | 'permission' | 'failed';

/** "A new version is out" sheet: downloads inside the app and hands it to Android's installer. */
export function UpdateProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [pct, setPct] = useState(0);

  const showUpdate = useCallback((next: UpdateInfo) => {
    setInfo(next);
    setPhase('idle');
    setPct(0);
  }, []);
  const value = useMemo(() => ({ showUpdate }), [showUpdate]);

  const start = async () => {
    if (!info || phase === 'downloading') return;
    setPhase('downloading');
    setPct(0);
    const res = await installUpdate(info, setPct);
    if (res === 'needs-permission') setPhase('permission');
    else if (res === 'failed') setPhase('failed');
    else setPhase('installing');
  };

  const notes = (info?.notes ?? '')
    .split('\n')
    .map((l) => l.replace(/^[-*•]\s*/, ''))
    .filter((l) => l && !/^(feat|fix|chore|ci)(\(.+\))?:/i.test(l) && l.length < 140)
    .slice(0, 5);

  const label =
    phase === 'downloading'
      ? `Downloading ${pct}%`
      : phase === 'installing'
        ? 'Opening installer…'
        : phase === 'permission'
          ? 'Allowed it? Tap again'
          : phase === 'failed'
            ? 'Try again'
            : 'Update now';

  return (
    <UpdateContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {info && (
          <motion.div
            key="update"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[200] flex items-end justify-center bg-[rgba(0,0,0,0.5)]"
            onClick={() => phase !== 'downloading' && setInfo(null)}
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { y: '100%' }}
              animate={reduced ? { opacity: 1 } : { y: 0 }}
              exit={reduced ? { opacity: 0 } : { y: '100%' }}
              transition={{ duration: 0.45, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] rounded-t-[34px] bg-[var(--sheet)] text-[var(--ink)] px-[22px] pt-[10px]"
              style={{ paddingBottom: 'calc(22px + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="mx-auto w-[40px] h-[5px] rounded-full bg-[var(--grey-bar)]" />
              <div className="flex items-center gap-[14px] mt-[18px]">
                <div className="w-[58px] h-[58px] rounded-[18px] bg-[var(--light-pill)] grid place-items-center overflow-hidden shrink-0">
                  <CatMascot size={52} />
                </div>
                <div className="min-w-0">
                  <div className="text-[22px] font-semibold tracking-[-0.5px] leading-tight">Intent v{info.latest} is here</div>
                  <div className="text-[14px] text-[var(--grey-2)] mt-[3px]">
                    {info.sizeMb ? `${info.sizeMb} MB · ` : ''}you have v{info.current} · your data stays
                  </div>
                </div>
              </div>

              {notes.length > 0 && (
                <ul className="mt-[18px] rounded-[20px] bg-[var(--soft-2)] p-[14px_16px] space-y-[8px]">
                  {notes.map((n) => (
                    <li key={n} className="flex gap-[10px] text-[14.5px] leading-[1.4] text-[var(--ink-2)]">
                      <span className="mt-[7px] w-[6px] h-[6px] rounded-full bg-[var(--ink)] shrink-0" />
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>
              )}

              {phase === 'permission' && (
                <p className="mt-[12px] text-[13.5px] text-[var(--grey-dark)]">
                  Android asks once: turn on “Allow from this source” for Intent, come back, then tap again.
                </p>
              )}
              {phase === 'failed' && (
                <p className="mt-[12px] text-[13.5px] text-[var(--danger)]">Download stopped. Check your internet and try again.</p>
              )}

              <button
                type="button"
                onClick={() => void start()}
                disabled={phase === 'downloading' || phase === 'installing'}
                className="intent-press relative overflow-hidden mt-[18px] w-full h-[60px] rounded-[30px] bg-[var(--ink)] text-[var(--white)] border-0 cursor-pointer flex items-center justify-center gap-[10px] text-[17px] font-semibold"
              >
                {phase === 'downloading' && (
                  <motion.span
                    className="absolute inset-y-0 left-0 bg-[var(--yellow)] opacity-25"
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.2 }}
                  />
                )}
                <span className="relative tabular-nums">{label}</span>
                <span className="relative w-[30px] h-[30px] rounded-full bg-[var(--yellow)] text-[var(--ink)] grid place-items-center">
                  <Icon name={phase === 'downloading' ? 'download' : 'arrowRight'} size={15} />
                </span>
              </button>
              <button
                type="button"
                onClick={() => setInfo(null)}
                disabled={phase === 'downloading'}
                className="intent-press mt-[6px] w-full h-[44px] bg-transparent border-0 text-[15px] font-semibold text-[var(--grey-2)] cursor-pointer disabled:opacity-0"
              >
                Later
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </UpdateContext.Provider>
  );
}
