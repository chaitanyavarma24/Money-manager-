import { useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useTransform,
  animate,
  useReducedMotion,
} from 'motion/react';
import { Chip } from './Chip';
import { Icon, type IconName, type IntentDotTone } from './Icon';
import { hapticMedium } from '../services/haptics';

export interface WorthItDeckCard {
  id: string;
  merchant: string;
  subtitle: string;
  amount: number;
  bandColor: 'yellow' | 'mint' | 'blue';
  icon: IconName;
  intentLabel: string;
  intentDot: IntentDotTone;
  plannedLabel: 'Planned' | 'Unplanned';
  weekLabel: string;
  weekSummary: string;
  bars: Array<0 | 1 | 2>;
}

interface SwipeDeckProps {
  cards: WorthItDeckCard[];
  currentIndex: number;
  onDecide: (card: WorthItDeckCard, verdict: 'worth' | 'not') => void;
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export function SwipeDeck({ cards, currentIndex, onDecide }: SwipeDeckProps) {
  const reduced = useReducedMotion();
  const dragX = useMotionValue(0);
  const knobShake = useMotionValue(0);
  const [isFlinging, setIsFlinging] = useState(false);

  const visibleSlice = cards.slice(currentIndex, currentIndex + 3);
  const activeCard = visibleSlice[0];

  // Live transforms driven by dragX (threshold: card 90px, track 70px)
  const progress = useTransform(dragX, [-150, 0, 150], [-1, 0, 1]);
  const rotateY = useTransform(progress, (p) => -p * 14);
  const rotateZ = useTransform(progress, (p) => p * 7);
  const yesOpacity = useTransform(progress, (p) => Math.max(0, p));
  const noOpacity = useTransform(progress, (p) => Math.max(0, -p));
  const bandFilter = useTransform(progress, (p) =>
    p < 0 ? `grayscale(${-p}) brightness(${1 + p * 0.4})` : 'none'
  );
  const borderGlow = useTransform(progress, (p) =>
    p > 0 ? `inset 0 0 0 ${2 * p}px var(--yellow)` : 'none'
  );
  const knobX = useTransform(progress, (p) => p * 130);
  const knobBg = useTransform(progress, (p) => (p > 0.5 ? 'var(--yellow)' : 'var(--sheet)'));
  const fillWidth = useTransform(progress, (p) => `${Math.abs(p) * 50}%`);
  const fillLeft = useTransform(progress, (p) => (p > 0 ? '50%' : `${50 + p * 50}%`));
  const fillBg = useTransform(progress, (p) =>
    p > 0
      ? 'linear-gradient(90deg, rgba(252,241,71,0), rgba(252,241,71,0.35))'
      : 'linear-gradient(270deg, rgba(255,255,255,0), rgba(255,255,255,0.14))'
  );

  // Back card advances toward full scale as front card moves
  const backScale = useTransform(progress, (p) => 0.93 + 0.07 * Math.abs(p));
  const backY = useTransform(progress, (p) => -20 + 20 * Math.abs(p));
  const backFilter = useTransform(progress, (p) => `brightness(${0.35 + 0.65 * Math.abs(p)})`);

  const cardStartX = useRef<number | null>(null);
  const trackStartX = useRef<number | null>(null);

  const shakeKnob = () => {
    animate(knobShake, [0, 16, -16, 0], {
      duration: reduced ? 0.15 : 0.52,
      ease: [0.32, 0.72, 0, 1],
    });
  };

  const triggerFling = (dir: 1 | -1) => {
    if (!activeCard || isFlinging) return;
    setIsFlinging(true);
    hapticMedium();
    const verdict: 'worth' | 'not' = dir > 0 ? 'worth' : 'not';

    animate(dragX, dir * 520, {
      duration: reduced ? 0.15 : 0.45,
      ease: [0.3, 0.7, 0.3, 1],
    }).then(() => {
      dragX.set(0);
      setIsFlinging(false);
      onDecide(activeCard, verdict);
    });
  };

  const resetCard = (wasTap: boolean) => {
    animate(dragX, 0, {
      type: 'spring',
      stiffness: 380,
      damping: 36,
    });
    if (wasTap) {
      shakeKnob();
    }
  };

  const colorToken = (c: WorthItDeckCard['bandColor']) =>
    c === 'yellow' ? 'var(--yellow)' : c === 'mint' ? 'var(--mint)' : 'var(--blue)';
  const fgToken = (c: WorthItDeckCard['bandColor']) =>
    c === 'yellow' ? 'var(--ink)' : c === 'mint' ? 'var(--mint-ink)' : 'var(--white)';

  return (
    <div className="relative flex-1 flex flex-col justify-between">
      {/* Stacked cards */}
      <div className="intent-deck-stage relative mx-auto w-full h-[380px] mt-[8px]">
        {visibleSlice
          .slice()
          .reverse()
          .map((card, reversedIdx, arr) => {
            const depth = arr.length - 1 - reversedIdx;
            const isFront = depth === 0;
            const isSecond = depth === 1;

            const bandBg = colorToken(card.bandColor);
            const bandFg = fgToken(card.bandColor);

            const totalPaise = Math.round(Math.abs(card.amount) * 100);
            const rupees = Math.floor(totalPaise / 100).toLocaleString('en-IN');
            const dec = String(totalPaise % 100).padStart(2, '0');

            return (
              <motion.div
                key={card.id}
                onPointerDown={
                  isFront
                    ? (e) => {
                        if (isFlinging) return;
                        cardStartX.current = e.clientX;
                        e.currentTarget.setPointerCapture(e.pointerId);
                      }
                    : undefined
                }
                onPointerMove={
                  isFront
                    ? (e) => {
                        if (cardStartX.current === null || isFlinging) return;
                        dragX.set(e.clientX - cardStartX.current);
                      }
                    : undefined
                }
                onPointerUp={
                  isFront
                    ? (e) => {
                        if (cardStartX.current === null) return;
                        const dx = e.clientX - cardStartX.current;
                        cardStartX.current = null;
                        if (Math.abs(dx) > 90) {
                          triggerFling(dx > 0 ? 1 : -1);
                        } else {
                          resetCard(Math.abs(dx) < 6);
                        }
                      }
                    : undefined
                }
                onPointerCancel={
                  isFront
                    ? () => {
                        cardStartX.current = null;
                        resetCard(false);
                      }
                    : undefined
                }
                style={
                  isFront
                    ? {
                        x: dragX,
                        rotateY,
                        rotate: rotateZ,
                        transformPerspective: 900,
                        transformOrigin: '50% 120%',
                        zIndex: 10,
                      }
                    : isSecond
                      ? {
                          y: backY,
                          scale: backScale,
                          filter: backFilter,
                          zIndex: 9,
                        }
                      : {
                          y: -depth * 20,
                          scale: 1 - depth * 0.07,
                          filter: 'brightness(0.35)',
                          zIndex: 10 - depth,
                        }
                }
                className={`intent-deck-card absolute left-[22px] right-[22px] top-[32px] h-[330px] touch-none select-none ${
                  isFront ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
                }`}
              >
                {/* Glow */}
                {isFront && (
                  <div
                    aria-hidden="true"
                    className="absolute left-[24px] right-[24px] bottom-[-20px] h-[50px] rounded-[30px]"
                    style={{
                      backgroundColor: bandBg,
                      filter: 'blur(28px)',
                      opacity: 0.28,
                    }}
                  />
                )}

                {/* Card Face */}
                <motion.div
                  style={isFront ? { boxShadow: borderGlow } : undefined}
                  className="absolute inset-0 rounded-[32px] bg-[var(--card)] overflow-hidden"
                >
                  {/* Top glossy band */}
                  <motion.div
                    style={
                      isFront
                        ? { backgroundColor: bandBg, color: bandFg, filter: bandFilter }
                        : { backgroundColor: bandBg, color: bandFg }
                    }
                    className="intent-deck-band relative h-[178px] overflow-hidden"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute w-[360px] h-[360px] rounded-full right-[-190px] top-[-40px]"
                      style={{ backgroundColor: 'rgba(255, 255, 255, 0.17)' }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute w-[200px] h-[200px] rounded-full right-[-70px] top-[40px]"
                      style={{ backgroundColor: 'rgba(255, 255, 255, 0.13)' }}
                    />

                    <div className="relative p-[20px_22px]">
                      <div className="flex items-center gap-[12px]">
                        <span
                          className="w-[46px] h-[46px] rounded-full bg-[var(--ink)] grid place-items-center shrink-0"
                          style={{ color: bandBg }}
                        >
                          <Icon name={card.icon} size={21} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[20px] font-semibold tracking-[-0.3px] truncate">
                            {card.merchant}
                          </div>
                          <div className="text-[13.5px] opacity-60 truncate">{card.subtitle}</div>
                        </div>
                      </div>

                      <div className="text-[58px] font-bold tracking-[-2.2px] mt-[16px] leading-none tabular-nums">
                        ₹{rupees}
                        <span className="text-[26px] opacity-40">.{dec}</span>
                      </div>
                    </div>
                  </motion.div>

                  {/* Lower dark half */}
                  <div className="intent-deck-lower absolute left-[22px] right-[22px] top-[194px] text-[var(--white)]">
                    <div className="flex justify-between text-[14px]">
                      <span className="text-[var(--grey)]">{card.weekLabel}</span>
                      <span className="font-semibold tabular-nums">{card.weekSummary}</span>
                    </div>

                    {/* 7-day bars */}
                    <div className="flex mt-[12px]">
                      {card.bars.map((val, idx) => (
                        <div key={idx} className="text-center flex-1">
                          <div className="h-[34px] flex items-end justify-center">
                            <span
                              className="block w-[18px] rounded-[6px]"
                              style={{
                                height: [6, 24, 34][val],
                                backgroundColor:
                                  val === 2
                                    ? bandBg
                                    : val === 1
                                      ? 'var(--grey-dark)'
                                      : 'var(--card-2)',
                              }}
                            />
                          </div>
                          <div
                            className="text-[11.5px] mt-[6px] font-semibold"
                            style={{
                              color: val === 2 ? bandBg : 'var(--grey-dark)',
                            }}
                          >
                            {DAY_LETTERS[idx]}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-[6px] mt-[16px]">
                      <Chip tone="dark" dot={card.intentDot} className="!h-[32px] !text-[13px] !bg-[var(--card-2)]">
                        {card.intentLabel}
                      </Chip>
                      <Chip tone="dark" className="!h-[32px] !text-[13px] !bg-[var(--card-2)]">
                        {card.plannedLabel}
                      </Chip>
                    </div>
                  </div>
                </motion.div>

                {/* Verdict stamps */}
                {isFront && (
                  <>
                    <motion.div
                      style={{ opacity: yesOpacity, rotate: -6, boxShadow: '0 0 0 2px var(--yellow)' }}
                      className="absolute left-[22px] top-[-22px] h-[40px] rounded-[20px] bg-[var(--ink)] text-[var(--yellow)] flex items-center gap-[7px] px-[15px] font-bold text-[15px] z-20 pointer-events-none"
                    >
                      <span>♥</span>
                      <span>Worth it</span>
                    </motion.div>

                    <motion.div
                      style={{ opacity: noOpacity, rotate: 6 }}
                      className="absolute right-[20px] top-[-22px] h-[40px] rounded-[20px] bg-[var(--sheet)] text-[var(--ink)] flex items-center gap-[7px] px-[15px] font-bold text-[15px] z-20 pointer-events-none"
                    >
                      <span>✕</span>
                      <span>Not worth it</span>
                    </motion.div>
                  </>
                )}
              </motion.div>
            );
          })}
      </div>

      {/* Progress dots & Bottom Swipe Track */}
      <div className="intent-deck-footer px-[16px] pb-[34px] space-y-[18px]">
        <div className="flex justify-center gap-[6px]">
          {cards.map((_, i) => (
            <span
              key={i}
              className="h-[7px] rounded-[4px] transition-all duration-300"
              style={{
                width: i === currentIndex ? 22 : 7,
                backgroundColor: i <= currentIndex ? 'var(--white)' : 'var(--card-2)',
              }}
            />
          ))}
        </div>

        <div
          onPointerDown={(e) => {
            if (isFlinging) return;
            trackStartX.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (trackStartX.current === null || isFlinging) return;
            dragX.set((e.clientX - trackStartX.current) * 1.15);
          }}
          onPointerUp={(e) => {
            if (trackStartX.current === null) return;
            const dx = e.clientX - trackStartX.current;
            trackStartX.current = null;
            if (Math.abs(dx) > 70) {
              triggerFling(dx > 0 ? 1 : -1);
            } else {
              resetCard(Math.abs(dx) < 6);
            }
          }}
          onPointerCancel={() => {
            trackStartX.current = null;
            resetCard(false);
          }}
          className="relative h-[68px] rounded-[34px] bg-[var(--card)] overflow-hidden text-[15.5px] font-semibold touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <span className="absolute left-[22px] top-[23px] text-[var(--grey)] pointer-events-none">
            ← Not worth it
          </span>
          <motion.span
            style={{ left: fillLeft, width: fillWidth, background: fillBg }}
            className="absolute top-0 bottom-0 pointer-events-none"
          />
          <motion.span
            style={{
              x: useTransform([knobX, knobShake], ([kx, sx]) => (kx as number) + (sx as number)),
              backgroundColor: knobBg,
            }}
            className="absolute left-[calc(50%-27px)] top-[7px] w-[54px] h-[54px] rounded-full shadow-[var(--shadow-knob)] pointer-events-none"
          />
          <span className="absolute right-[22px] top-[23px] text-[var(--yellow)] pointer-events-none">
            Worth it →
          </span>
        </div>
      </div>
    </div>
  );
}
