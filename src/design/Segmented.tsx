interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  surface?: 'light' | 'dark' | 'transparent';
  size?: 'md' | 'sm';
  className?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  surface = 'light',
  size = 'md',
  className = '',
}: SegmentedProps<T>) {
  const trackBg =
    surface === 'dark'
      ? 'bg-[var(--card)]'
      : surface === 'transparent'
        ? 'bg-transparent'
        : 'bg-[var(--soft)]';

  const activeStyle =
    surface === 'dark'
      ? 'bg-[var(--light-pill)] text-[var(--ink)]'
      : surface === 'transparent'
        ? 'bg-[var(--soft)] text-[var(--ink)]'
        : 'bg-[var(--sheet)] text-[var(--ink)] shadow-[var(--shadow-seg)]';

  const inactiveText = surface === 'dark' ? 'text-[var(--grey)]' : 'text-[var(--grey-2)]';
  const itemDimensions =
    size === 'sm'
      ? 'h-[30px] px-[12px] text-[14px] rounded-[15px]'
      : 'h-[36px] px-[16px] text-[16px] rounded-[18px]';

  return (
    <div
      role="tablist"
      className={`inline-flex items-center rounded-[22px] p-[3px] ${trackBg} ${className}`}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.value)}
            className={`intent-press grid place-items-center font-semibold whitespace-nowrap cursor-pointer border-0 ${itemDimensions} ${
              isActive ? activeStyle : `bg-transparent ${inactiveText}`
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
