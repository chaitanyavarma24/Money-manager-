import { useEffect, useMemo, useState } from 'react';
import { INTENT_META } from '../data/defaults';
import { Chip, SwipeDeck, type WorthItDeckCard } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import type { Transaction } from '../types/finance';
import { formatINR } from '../utils/financeIntelligence';
import {
  buildWeeklyCategoryBars,
  formatDetailDateTime,
  getShortCategoryName,
  getTransactionSourceLabel,
  getWorthItQueue,
  mapCategoryToIcon,
  mapIntentToDotTone,
  type WorthItSessionItem,
} from '../utils/financeHelpers';
import { CatEmptyState, DarkHeader } from './ScreenFrame';

const BAND_COLORS: Array<WorthItDeckCard['bandColor']> = ['yellow', 'mint', 'blue'];

export function WorthItScreen() {
  const { pop, replacePush } = useNavigation();
  const { state, updateTransaction } = useStore();

  // Freeze queue for this rating session so mutating worthIt doesn't shift active card indices
  const [sessionQueue, setSessionQueue] = useState<Transaction[] | null>(null);
  const [index, setIndex] = useState(0);
  const [sessionResults, setSessionResults] = useState<WorthItSessionItem[]>([]);

  useEffect(() => {
    if (state && sessionQueue === null) {
      setSessionQueue(getWorthItQueue(state.transactions, new Date(), 5));
    }
  }, [state, sessionQueue]);

  const queue = sessionQueue ?? [];

  const categoryMap = useMemo(
    () => new Map((state?.categories ?? []).map((c) => [c.id, c])),
    [state?.categories]
  );

  const accountMap = useMemo(
    () => new Map((state?.accounts ?? []).map((a) => [a.id, a])),
    [state?.accounts]
  );

  const deckCards: WorthItDeckCard[] = useMemo(() => {
    if (!state) return [];
    return queue.map((tx, idx) => {
      const cat = categoryMap.get(tx.categoryId);
      const acc = accountMap.get(tx.accountId);
      const shortCat = getShortCategoryName(cat);
      const weekStats = buildWeeklyCategoryBars(state.transactions, tx);

      return {
        id: tx.id,
        merchant: tx.title,
        subtitle: `${formatDetailDateTime(tx.date)} · ${acc?.name ?? getTransactionSourceLabel(tx)}`,
        amount: tx.amount,
        bandColor: BAND_COLORS[idx % BAND_COLORS.length],
        icon: mapCategoryToIcon(cat),
        intentLabel: INTENT_META[tx.intent]?.shortLabel ?? tx.intent,
        intentDot: mapIntentToDotTone(tx.intent),
        plannedLabel: tx.isPlanned ? 'Planned' : 'Unplanned',
        weekLabel: `${shortCat} this week`,
        weekSummary: `${weekStats.count} · ${formatINR(Math.round(weekStats.total))}`,
        bars: weekStats.bars,
      };
    });
  }, [queue, state, categoryMap, accountMap]);

  const totalToRate = useMemo(
    () => queue.reduce((sum, tx) => sum + tx.amount, 0),
    [queue]
  );

  const handleDecide = (card: WorthItDeckCard, verdict: 'worth' | 'not') => {
    const matchedTx = queue.find((t) => t.id === card.id);
    updateTransaction(card.id, { worthIt: verdict === 'worth' ? 'yes' : 'no' });

    const nextResults: WorthItSessionItem[] = [
      ...sessionResults,
      {
        id: card.id,
        title: card.merchant,
        date: matchedTx?.date ?? new Date().toISOString(),
        amount: card.amount,
        categoryId: matchedTx?.categoryId ?? '',
        verdict,
      },
    ];
    setSessionResults(nextResults);

    const nextIdx = index + 1;
    if (nextIdx >= deckCards.length) {
      replacePush('worth-it-summary', { worthItSession: nextResults });
    } else {
      setIndex(nextIdx);
    }
  };

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] flex flex-col overflow-hidden">
      <DarkHeader
        title="Worth it?"
        onBack={pop}
        rightSlot={
          deckCards.length > 0 ? (
            <Chip tone="dark">{`${Math.min(index + 1, deckCards.length)} of ${deckCards.length}`}</Chip>
          ) : undefined
        }
      />

      {deckCards.length === 0 ? (
        <CatEmptyState
          surface="dark"
          icon="check"
          hint="Every payment you log shows up here to rate later."
          message="All rated. Nice."
          actionLabel="Done"
          onAction={pop}
          className="flex-1"
        />
      ) : (
        <>
          <div className="intent-worth-intro px-[24px] pt-[20px]">
            <div className="text-[16px] font-medium text-[var(--grey)]">Rate this week</div>
            <div className="text-[30px] font-semibold tracking-[-0.8px] mt-[6px] tabular-nums">
              {formatINR(Math.round(totalToRate))}{' '}
              <span className="text-[18px] font-medium text-[var(--grey-dark)]">
                to look back on
              </span>
            </div>
          </div>

          <SwipeDeck cards={deckCards} currentIndex={index} onDecide={handleDecide} />
        </>
      )}
    </div>
  );
}
