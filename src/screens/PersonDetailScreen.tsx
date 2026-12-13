import { Avatar, DockedSheet, IconCircle, Pill, Row, type IntentDotTone } from '../design';
import { useNavigation } from '../app/sheets';
import { DarkHeader } from './ScreenFrame';

interface PersonRecord {
  id: string;
  name: string;
  seed: number;
  netLabel: string;
  netAmount: string;
  tone: IntentDotTone;
  direction: 'they-owe' | 'i-owe' | 'settled';
  history: Array<{
    id: string;
    title: string;
    subtitle: string;
    amount: string;
    tone: 'default' | 'positive' | 'muted';
    dot: IntentDotTone;
  }>;
}

const PERSON_RECORDS: Record<string, PersonRecord> = {
  kiran: {
    id: 'kiran',
    name: 'Kiran',
    seed: 2,
    netLabel: 'Owes you',
    netAmount: '₹2,400',
    tone: 'yellow',
    direction: 'they-owe',
    history: [
      {
        id: 'h1',
        title: 'Goa trip villa',
        subtitle: '1 Dec · Split equally (4 people)',
        amount: '+₹2,400',
        tone: 'positive',
        dot: 'yellow',
      },
      {
        id: 'h2',
        title: 'Coffee & snacks',
        subtitle: '24 Nov · Settled via UPI',
        amount: '₹420',
        tone: 'muted',
        dot: 'mint',
      },
    ],
  },
  ravi: {
    id: 'ravi',
    name: 'Ravi',
    seed: 3,
    netLabel: 'Owes you',
    netAmount: '₹1,600',
    tone: 'mint',
    direction: 'they-owe',
    history: [
      {
        id: 'h3',
        title: 'Cab to airport',
        subtitle: '11 Dec · You paid ₹3,200',
        amount: '+₹1,600',
        tone: 'positive',
        dot: 'mint',
      },
    ],
  },
  sai: {
    id: 'sai',
    name: 'Sai',
    seed: 4,
    netLabel: 'Owes you',
    netAmount: '₹650',
    tone: 'mint',
    direction: 'they-owe',
    history: [
      {
        id: 'h4',
        title: 'Biryani night',
        subtitle: '9 Dec · Split 50%',
        amount: '+₹650',
        tone: 'positive',
        dot: 'mint',
      },
    ],
  },
  anu: {
    id: 'anu',
    name: 'Anu',
    seed: 5,
    netLabel: 'You owe',
    netAmount: '₹300',
    tone: 'blue',
    direction: 'i-owe',
    history: [
      {
        id: 'h5',
        title: 'Movie tickets',
        subtitle: '10 Dec · Anu paid',
        amount: '−₹300',
        tone: 'default',
        dot: 'blue',
      },
    ],
  },
  vamsi: {
    id: 'vamsi',
    name: 'Vamsi',
    seed: 0,
    netLabel: 'All settled',
    netAmount: '₹0',
    tone: 'mint',
    direction: 'settled',
    history: [
      {
        id: 'h6',
        title: 'Weekend turf',
        subtitle: '5 Dec · Marked settled',
        amount: '₹500',
        tone: 'muted',
        dot: 'mint',
      },
    ],
  },
  meghana: {
    id: 'meghana',
    name: 'Meghana',
    seed: 1,
    netLabel: 'You owe',
    netAmount: '₹900',
    tone: 'blue',
    direction: 'i-owe',
    history: [
      {
        id: 'h7',
        title: 'Dinner split',
        subtitle: '8 Dec · Meghana paid',
        amount: '−₹900',
        tone: 'default',
        dot: 'blue',
      },
    ],
  },
};

export function PersonDetailScreen({ personId = 'kiran' }: { personId?: string }) {
  const { pop, push, openSheet, showToast } = useNavigation();
  const person = PERSON_RECORDS[personId] ?? PERSON_RECORDS.kiran;

  return (
    <div className="relative w-full h-full bg-[var(--bg)] text-[var(--white)] overflow-hidden">
      <DarkHeader
        title={person.name}
        onBack={pop}
        rightSlot={
          <IconCircle
            icon="more"
            size={42}
            iconSize={21}
            tone="dark"
            onClick={() => showToast(`Options for ${person.name}`)}
            ariaLabel="Person options"
          />
        }
      />

      {/* Centered Avatar & Net Balance */}
      <div className="text-center px-[24px] pt-[18px]">
        <div className="flex justify-center">
          <Avatar seed={person.seed} size={86} ring="card" />
        </div>
        <div className="text-[15px] font-medium text-[var(--grey)] mt-[12px]">
          {person.netLabel}
        </div>
        <div className="intent-hero mt-[8px]">{person.netAmount}</div>

        <div className="flex items-center justify-center gap-[8px] mt-[20px]">
          {person.direction !== 'settled' && (
            <Pill
              variant="light"
              leadingIcon="sms"
              onClick={() => showToast(`WhatsApp reminder ready for ${person.name}`)}
            >
              Remind
            </Pill>
          )}
          <Pill
            variant="dark"
            leadingIcon="check"
            onClick={() =>
              showToast(`Settled ${person.netAmount} with ${person.name}`, () =>
                showToast(`Restored ${person.name}'s balance`)
              )
            }
          >
            Settle
          </Pill>
          <Pill variant="dark" leadingIcon="split" onClick={() => openSheet('split')}>
            Split
          </Pill>
        </div>
      </div>

      {/* Shared history sheet */}
      <DockedSheet top={398}>
        <div className="flex items-center justify-between px-[20px] pt-[14px] pb-[6px]">
          <span className="intent-section-title">Shared history</span>
          <span className="text-[13.5px] font-medium text-[var(--grey-2)]">
            {person.history.length} {person.history.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        <div className="pb-[100px]">
          {person.history.map((item, idx) => (
            <Row
              key={item.id}
              index={idx}
              icon="split"
              iconTone="soft"
              intentDot={item.dot}
              title={item.title}
              subtitle={item.subtitle}
              amount={item.amount}
              amountTone={item.tone}
              onClick={() => push('transaction-detail', { transactionId: item.id })}
            />
          ))}
        </div>
      </DockedSheet>
    </div>
  );
}
