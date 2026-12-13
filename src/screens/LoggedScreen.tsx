import { useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CatMascot, Icon } from '../design';
import { useNavigation, type LoggedOverlayState } from '../app/sheets';
import { hapticSuccess } from '../services/haptics';
import { formatRupeesParts } from './ScreenFrame';

interface LoggedScreenProps {
  state: LoggedOverlayState;
}

export function LoggedScreen({ state }: LoggedScreenProps) {
  const { closeLogged } = useNavigation();
  const reduced = useReducedMotion();

  useEffect(() => {
    hapticSuccess();
  }, []);

  const bgVar =
    state.tone === 'yellow'
      ? 'var(--yellow)'
      : state.tone === 'mint'
        ? 'var(--mint)'
        : state.tone === 'blue'
          ? 'var(--blue)'
          : 'var(--coral)';

  const textColor = state.tone === 'blue' ? 'var(--white)' : 'var(--ink)';
  const { whole, decimals } = formatRupeesParts(state.amount);
  const hasDecimals = decimals !== '00';

  return (
    <motion.button
      type="button"
      onClick={closeLogged}
      initial={reduced ? { opacity: 0 } : { opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.03 }}
      transition={{ duration: reduced ? 0.15 : 0.32 }}
      style={{ backgroundColor: bgVar, color: textColor }}
      className="absolute inset-0 z-50 border-0 cursor-pointer text-center flex flex-col items-center justify-center px-[24px] overflow-hidden"
    >
      {/* Cat mascot peeking over top edge */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 rotate-180 opacity-90 pointer-events-none"
        aria-hidden="true"
      >
        <CatMascot tone={state.tone === 'blue' ? 'light' : 'dark'} size={96} crop="peek" />
      </div>

      <motion.div
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0.15 : 0.5, ease: [0.32, 0.72, 0, 1] }}
        className="flex flex-col items-center"
      >
        <Icon name="check" size={64} className="stroke-[2.2]" />
        <div className="text-[48px] font-bold tracking-[-1.5px] mt-[14px] leading-none tabular-nums">
          ₹{whole}
          {hasDecimals && (
            <span className="text-[28px] font-semibold tracking-[-0.5px] opacity-75">
              .{decimals}
            </span>
          )}
        </div>
        <div className="text-[19px] font-medium mt-[6px] opacity-80">{state.subtitle}</div>
        {state.nudgeLine && (
          <div
            className="inline-block mt-[26px] rounded-[22px] px-[18px] py-[12px] text-[15.5px] font-semibold"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.08)' }}
          >
            {state.nudgeLine}
          </div>
        )}
      </motion.div>

      <div className="absolute bottom-[60px] left-0 right-0 text-center text-[15px] opacity-45 font-medium">
        Tap anywhere to close
      </div>
    </motion.button>
  );
}
