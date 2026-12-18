const ROW = 44; // px, matches h-11

type PickerWheelProps = {
  items: string[];
  /** Index of the item in the middle of the wheel. */
  active: number;
  onPick: (index: number) => void;
  /** Accessible name for the wheel, e.g. "Leads". */
  label: string;
  className?: string;
};

/** A drum-style picker in the pixel font: the active item sits in the middle, the rest roll away. */
const PickerWheel = ({ items, active, onPick, label, className = "" }: PickerWheelProps) => (
  <nav aria-label={label} className={`relative h-[264px] overflow-hidden ${className}`}>
    <div className="pointer-events-none absolute inset-x-0 top-1/2 h-11 -translate-y-1/2 rounded-md border-y border-indigo-400/60 bg-white/5" />
    <div className="h-full [perspective:600px]">
      {items.map((item, i) => {
        const offset = i - active;
        const hidden = Math.abs(offset) > 3;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onPick(i)}
            aria-current={offset === 0 ? "true" : undefined}
            tabIndex={hidden ? -1 : 0}
            className={`absolute inset-x-0 top-1/2 h-11 -mt-5.5 px-2 truncate font-silkscreen text-sm lg:text-base text-white transition-[transform,opacity] duration-300 motion-reduce:transition-none ${hidden ? "invisible" : ""}`}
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

export default PickerWheel;
