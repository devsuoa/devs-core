import { wheelOffset } from "../lib/pickerWheel";

const ROW = 44; // px, matches h-11

type PickerWheelProps = {
  items: string[];
  /**
   * Where the wheel is, in items: 2 means item 2 is in the middle, 2.4 means it's part-way to item 3.
   * The nearest item is the selected one.
   */
  position: number;
  onPick: (index: number) => void;
  /** Accessible name for the wheel, e.g. "Teams". */
  label: string;
  className?: string;
};

/** A drum-style picker in the pixel font: the selected item sits in the middle, the rest roll away. */
const PickerWheel = ({ items, position, onPick, label, className = "" }: PickerWheelProps) => {
  const selected = Math.round(position);
  const shown = wheelOffset(position);
  return (
    <nav aria-label={label} className={`relative h-[264px] overflow-hidden ${className}`}>
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-11 -translate-y-1/2 rounded-md border-y border-indigo-400/60 bg-white/5" />
      <div className="h-full [perspective:600px]">
        {items.map((item, i) => {
          const offset = i - shown;
          const hidden = Math.abs(offset) > 3;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onPick(i)}
              aria-current={i === selected ? "true" : undefined}
              tabIndex={hidden ? -1 : 0}
              className={`absolute inset-x-0 top-1/2 h-11 -mt-5.5 px-2 truncate font-silkscreen text-sm lg:text-base text-white transition-[transform,opacity] duration-150 ease-out motion-reduce:transition-none ${hidden ? "invisible" : ""}`}
              style={{
                transform: `translateY(${offset * ROW}px) rotateX(${-offset * 22}deg)`,
                opacity: Math.max(0, 1 - Math.abs(offset) * 0.3),
              }}
            >
              {item}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default PickerWheel;
