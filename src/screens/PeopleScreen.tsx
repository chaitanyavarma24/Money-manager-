import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Avatar, Chip, DockedSheet, IconCircle, Pill, Segmented } from '../design';
import { useNavigation } from '../app/sheets';
import { useStore } from '../app/store';
import { ageLabel, buildPeople, firstName, personPhone, personTone, whatsappReminder } from '../app/domain';
import { CatEmptyState } from './ScreenFrame';
import { formatINR } from '../utils/financeIntelligence';
import { BillsPanel } from './BillsPanel';

type Seg = 'they-owe' | 'i-owe' | 'bills';

export function PeopleScreen() {
  const { openSheet, push, walletSegment, setWalletSegment } = useNavigation();
  const { state } = useStore();
  const reduced = useReducedMotion();
  const [segment, setSegment] = useState<Seg>('they-owe');
  const [query, setQuery] = useState<string | null>(null);

  // A bill reminder or Home's upcoming bill opens this page on Bills
  useEffect(() => {
    if (walletSegment === 'bills') {
      setSegment('bills');
      setQuery(null);
      setWalletSegment('accounts');
    }
  }, [walletSegment, setWalletSegment]);

  const people = useMemo(() => (state ? buildPeople(state) : []), [state]);
  const grid = people.slice(0, 6);
  const q = (query ?? '').trim().toLowerCase();
  const rows = people.filter((p) => {
    if (q) return p.name.toLowerCase().includes(q) || p.entries.some((e) => e.title.toLowerCase().includes(q));
    return segment === 'they-owe' ? p.net > 0 : p.net < 0;
  });

  // On small phones the three tabs + search only fit without the amounts (they show under each avatar anyway)
  const narrow = typeof window !== 'undefined' && window.innerWidth < 380;
  const totalOwedToMe = people.reduce((s, p) => s + Math.max(0, p.net), 0);
  const totalIOwe = people.reduce((s, p) => s + Math.max(0, -p.net), 0);

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <div
        style={{ paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' }}
        className="flex items-center justify-between px-[24px]"
      >
        <h1 className="intent-screen-title">People</h1>
        <Pill variant="header" onClick={() => openSheet('split')}>
          Split
        </Pill>
      </div>

      {people.length === 0 ? (
        <div className="px-[24px] pt-[18px]">
          <div className="text-[17px] font-medium text-[var(--grey)]">Nobody owes anybody</div>
          <div className="text-[15px] text-[var(--grey-dark)] mt-[6px] max-w-[300px]">
            Split a bill and Intent keeps track of who pays back, with a WhatsApp nudge when it's time.
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-y-[20px] px-[12px] pt-[22px] text-center">
          {grid.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => push('person-detail', { personId: person.id })}
              className="intent-press flex flex-col items-center bg-transparent border-0 p-0 cursor-pointer min-w-0"
            >
              <Avatar seed={person.seed} size={86} />
              <div className="text-[17px] font-semibold text-[var(--white)] mt-[9px] leading-tight truncate max-w-full px-1">
                {firstName(person.name)}
              </div>
              <div
                className="text-[13.5px] font-semibold mt-[2px] tabular-nums"
                style={{
                  color: person.net > 0 ? 'var(--yellow)' : person.net < 0 ? 'var(--blue)' : 'var(--grey)',
                }}
              >
                {person.net > 0
                  ? `owes ${formatINR(person.net)}`
                  : person.net < 0
                    ? `you owe ${formatINR(-person.net)}`
                    : 'settled'}
              </div>
            </button>
          ))}
        </div>
      )}

      <DockedSheet top={people.length === 0 ? 'clamp(210px, 28dvh, 240px)' : people.length <= 3 ? 'clamp(250px, 34dvh, 290px)' : 'clamp(368px, 52.6dvh, 444px)'}>
        <div className="flex items-center justify-between gap-2 px-[16px] pt-[12px] pb-[8px]">
          {query === null ? (
            <Segmented<Seg>
              value={segment}
              onChange={setSegment}
              options={[
                { value: 'they-owe', label: totalOwedToMe && !narrow ? `Owe me ${formatINR(totalOwedToMe, { compact: true })}` : 'Owe me' },
                { value: 'i-owe', label: totalIOwe && !narrow ? `I owe ${formatINR(totalIOwe, { compact: true })}` : 'I owe' },
                { value: 'bills', label: 'Bills' },
              ]}
            />
          ) : (
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or split"
              className="flex-1 h-[40px] rounded-full bg-[var(--soft)] px-[16px] border-0 outline-none text-[15px] text-[var(--ink)]"
            />
          )}
          <IconCircle
            icon={query === null ? 'search' : 'close'}
            size={38}
            iconSize={18}
            tone="soft"
            className="!text-[var(--grey-icon)] shrink-0"
            onClick={() => setQuery(query === null ? '' : null)}
            ariaLabel={query === null ? 'Search people' : 'Close search'}
          />
        </div>

        {segment === 'bills' && query === null ? (
          <div className="pb-[120px]">
            <BillsPanel />
          </div>
        ) : (
        <div className="pb-[120px]">
          {rows.length === 0 && (
            <CatEmptyState
              message={
                q
                  ? 'No one by that name'
                  : people.length === 0
                    ? 'Start with a split'
                    : segment === 'they-owe'
                      ? 'Nobody owes you right now'
                      : 'You owe nobody. Nice.'
              }
              actionLabel={q ? undefined : 'Split a bill'}
              onAction={q ? undefined : () => openSheet('split')}
              className="pt-[18px]"
            />
          )}
          {rows.map((person, idx) => {
            const latest = person.latest;
            const owedToMe = person.net > 0;
            return (
              <motion.div
                key={person.id}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduced ? 0.15 : 0.5, delay: idx * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
                className="flex items-center gap-[14px] px-[20px] py-[10px]"
              >
                <button
                  type="button"
                  onClick={() => push('person-detail', { personId: person.id })}
                  className="intent-press flex-1 min-w-0 flex items-center gap-[14px] bg-transparent border-0 p-0 text-left cursor-pointer"
                >
                  <Avatar seed={person.seed} size={46} intentDot={personTone(person.net)} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[17px] font-medium text-[var(--ink-2)] truncate">
                      {person.name}
                    </div>
                    <div className="text-[13.5px] text-[var(--grey-2)] mt-[2px] truncate">
                      {formatINR(Math.abs(person.net))} · {latest ? `${latest.title} · ${ageLabel(latest.createdAt)}` : 'All clear'}
                      {person.openCount > 1 ? ` · +${person.openCount - 1} more` : ''}
                    </div>
                  </div>
                </button>

                {person.net === 0 ? null : owedToMe ? (
                  <Chip active={idx === 0} onClick={() => whatsappReminder(person.name, person.net, latest?.title, personPhone(person.entries))}>
                    Remind
                  </Chip>
                ) : (
                  <Chip
                    active={idx === 0}
                    onClick={() => openSheet('pay', { payeeName: person.name, demoAmount: -person.net })}
                  >
                    Pay
                  </Chip>
                )}
              </motion.div>
            );
          })}
        </div>
        )}
      </DockedSheet>
    </div>
  );
}
