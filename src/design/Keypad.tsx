import { useState } from 'react';
import { hapticLight } from '../services/haptics';
import { Icon } from './Icon';

export type KeypadOperator = '+' | '−' | '×' | '÷';

interface KeypadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onOperator?: (op: KeypadOperator) => void;
  activeOperator?: KeypadOperator | null;
  className?: string;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'] as const;
const OPS: KeypadOperator[] = ['+', '−', '×', '÷'];

export function Keypad({
  onDigit,
  onBackspace,
  onOperator,
  activeOperator = null,
  className = '',
}: KeypadProps) {
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  return (
    <div className={`w-full select-none ${className}`} data-no-sheet-drag>
      {/* Calculator operator row */}
      <div className="intent-keypad-ops flex justify-around items-center px-[46px] pb-[14px] text-[var(--grey-icon)] text-[30px] font-normal">
        {OPS.map((op) => {
          const isActive = activeOperator === op;
          return (
            <button
              key={op}
              type="button"
              onPointerDown={() => hapticLight()}
              onClick={() => onOperator?.(op)}
              aria-label={`Operator ${op}`}
              className={`intent-press min-w-[44px] min-h-[44px] grid place-items-center rounded-full border-0 cursor-pointer bg-transparent leading-none ${
                isActive ? 'text-[var(--ink)] font-semibold' : 'text-[var(--grey-icon)]'
              }`}
            >
              {op}
            </button>
          );
        })}
      </div>

      {/* 3x4 digit grid */}
      <div className="intent-keypad-grid grid grid-cols-3 gap-[8px] p-[12px] mx-[14px] rounded-[30px] bg-[var(--soft-2)]">
        {KEYS.map((key) => {
          const isPressed = pressedKey === key;
          return (
            <button
              key={key}
              type="button"
              onPointerDown={() => {
                setPressedKey(key);
                hapticLight();
              }}
              onPointerUp={() => setPressedKey(null)}
              onPointerCancel={() => setPressedKey(null)}
              onPointerLeave={() => setPressedKey(null)}
              onClick={() => onDigit(key)}
              className="intent-press intent-keypad-key h-[62px] min-h-[44px] rounded-[24px] grid place-items-center text-[30px] font-semibold text-[var(--grey-icon)] border-0 cursor-pointer tabular-nums"
              style={{
                backgroundColor: isPressed ? 'var(--key-pressed)' : 'var(--sheet)',
              }}
            >
              {key}
            </button>
          );
        })}

        <button
          type="button"
          aria-label="Backspace"
          onPointerDown={() => {
            setPressedKey('backspace');
            hapticLight();
          }}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          onPointerLeave={() => setPressedKey(null)}
          onClick={onBackspace}
          className="intent-press intent-keypad-key h-[62px] min-h-[44px] rounded-[24px] grid place-items-center text-[var(--grey-icon)] border-0 cursor-pointer"
          style={{
            backgroundColor: pressedKey === 'backspace' ? 'var(--key-pressed)' : 'var(--sheet)',
          }}
        >
          <Icon name="backspace" size={26} />
        </button>
      </div>
    </div>
  );
}
