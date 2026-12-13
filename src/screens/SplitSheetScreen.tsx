import { useMemo, useState } from 'react';
import { Avatar, Icon, ModalSheet, Segmented, SwipeToConfirm } from '../design';
import { useNavigation } from '../app/sheets';

const SPLIT_PEOPLE = [
  { id: 'kiran', name: 'Kiran', seed: 2 },
  { id: 'ravi', name: 'Ravi', seed: 3 },
  { id: 'sai', name: 'Sai', seed: 4 },
  { id: 'meghana', name: 'Meghana', seed: 5 },
];

export function SplitSheetScreen() {
  const { pop, showToast } = useNavigation();
  const [direction, setDirection] = useState<'they-owe' | 'i-owe'>('they-owe');
  const [mode, setMode] = useState<'equal' | 'custom' | 'half'>('equal');
  const [selectedIds, setSelectedIds] = useState<string[]>(['kiran', 'ravi', 'sai']);

  const totalAmount = 9600;

  const perPerson = useMemo(() => {
    if (mode === 'half') return Math.round(totalAmount / 2);
    const totalCount = Math.max(1, selectedIds.length + 1);
    return Math.round(totalAmount / totalCount);
  }, [mode, selectedIds.length]);

  const togglePerson = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id];
    });
  };

  return (
    <ModalSheet onClose={pop} showPeekCard topOffset={72}>
      <div className="flex-1 flex flex-col">
        {/* Top segmented */}
        <div className="text-center mt-[10px]">
          <Segmented<'they-owe' | 'i-owe'>
            surface="transparent"
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'they-owe', label: 'They owe me' },
              { value: 'i-owe', label: 'I owe' },
            ]}
          />
        </div>

        {/* Title & total */}
        <button
          type="button"
          onClick={() => showToast('Pick an expense or enter total')}
          className="intent-press text-center mt-[8px] text-[15px] font-medium text-[var(--grey-icon)] bg-transparent border-0 cursor-pointer"
        >
          Goa trip · total ₹{totalAmount.toLocaleString('en-IN')} ⌄
        </button>

        {/* Per-person hero amount */}
        <div className="text-center mt-[28px] text-[66px] font-bold tracking-[-2.4px] text-[var(--ink-2)] leading-none tabular-nums">
          ₹{perPerson.toLocaleString('en-IN')}
        </div>

        <div className="text-center mt-[10px] text-[15px] text-[var(--grey-2)]">
          each from {selectedIds.length} {selectedIds.length === 1 ? 'person' : 'people'} ·{' '}
          {direction === 'they-owe' ? 'you paid' : 'they paid'}
        </div>

        {/* Avatar selector */}
        <div className="flex justify-center gap-[8px] mt-[22px] px-[12px]">
          {SPLIT_PEOPLE.map((person) => {
            const isSelected = selectedIds.includes(person.id);
            return (
              <div key={person.id} className="w-[62px] text-center">
                <div className="flex justify-center">
                  <Avatar
                    seed={person.seed}
                    size={56}
                    ring={isSelected ? 'dark' : 'none'}
                    dimmed={!isSelected}
                    onClick={() => togglePerson(person.id)}
                    ariaLabel={`Toggle ${person.name}`}
                  />
                </div>
                <div
                  className={`text-[13px] font-semibold mt-[7px] truncate ${
                    isSelected ? 'text-[var(--ink)]' : 'text-[var(--grey-2)]'
                  }`}
                >
                  {person.name}
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => showToast('Add person dialog opens here')}
            className="intent-press w-[62px] text-center bg-transparent border-0 p-0 cursor-pointer"
          >
            <span className="w-[56px] h-[56px] mx-auto rounded-full border-2 border-dashed border-[var(--grey-bar)] grid place-items-center text-[var(--grey-icon)]">
              <Icon name="plus" size={20} />
            </span>
            <span className="block text-[13px] text-[var(--grey-2)] mt-[7px]">Add</span>
          </button>
        </div>

        {/* Split mode */}
        <div className="text-center mt-[22px]">
          <Segmented<'equal' | 'custom' | 'half'>
            value={mode}
            onChange={setMode}
            options={[
              { value: 'equal', label: 'Equal' },
              { value: 'custom', label: 'Custom' },
              { value: 'half', label: '50%' },
            ]}
          />
        </div>

        {/* Split options card */}
        <div className="mx-[18px] mt-[22px] rounded-[22px] bg-[var(--soft-2)] overflow-hidden">
          <button
            type="button"
            onClick={() => showToast('Pick due date')}
            className="intent-press w-full flex justify-between px-[18px] py-[13px] text-[15.5px] bg-transparent border-0 cursor-pointer"
          >
            <span className="text-[var(--ink-muted)]">Due date</span>
            <span className="font-semibold text-[var(--ink-3)]">Fri 20 Dec</span>
          </button>
          <button
            type="button"
            onClick={() => showToast('Choose reminder cadence')}
            className="intent-press w-full flex justify-between px-[18px] py-[13px] text-[15.5px] bg-transparent border-0 border-t border-[var(--hairline)] cursor-pointer"
          >
            <span className="text-[var(--ink-muted)]">Remind on WhatsApp</span>
            <span className="font-semibold text-[var(--ink-3)]">Every 3 days</span>
          </button>
          <button
            type="button"
            onClick={() => showToast('Choose account for your share')}
            className="intent-press w-full flex justify-between px-[18px] py-[13px] text-[15.5px] bg-transparent border-0 border-t border-[var(--hairline)] cursor-pointer"
          >
            <span className="text-[var(--ink-muted)]">
              Log my share (₹{perPerson.toLocaleString('en-IN')})
            </span>
            <span className="font-semibold text-[var(--ink-3)]">HDFC UPI</span>
          </button>
        </div>

        {/* Bottom drag slider (requires >75% drag, tap only nudges) */}
        <div className="mt-auto px-[14px] pt-[18px] pb-[28px]">
          <SwipeToConfirm
            label="Swipe to save split"
            onConfirm={() => {
              pop();
              showToast(`Split saved · ₹${perPerson.toLocaleString('en-IN')} each`, () =>
                showToast('Restored previous split state')
              );
            }}
          />
        </div>
      </div>
    </ModalSheet>
  );
}
