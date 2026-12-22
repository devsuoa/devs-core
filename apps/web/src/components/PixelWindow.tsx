import type { CSSProperties, ReactNode } from "react";

type PixelWindowProps = {
  /** Shown in the title bar, like a file name, e.g. "about.exe". Decoration only: hidden from screen readers. */
  title: string;
  children: ReactNode;
  /** Frame colour, e.g. a team's colour. Defaults to the brand blue. */
  colour?: string;
  className?: string;
  /** Classes for the area under the title bar. */
  bodyClassName?: string;
};

/**
 * A retro desktop window in the brand's style: white title bar with the purple
 * minimise, maximise and close marks, and a pixel frame with notched corners (see .pixel-window).
 */
const PixelWindow = ({
  title,
  children,
  colour,
  className = "",
  bodyClassName = "p-5",
}: PixelWindowProps) => (
  <div
    className={`pixel-window flex flex-col ${className}`}
    style={colour ? ({ "--frame": colour } as CSSProperties) : undefined}
  >
    <div
      aria-hidden="true"
      className="flex h-7 shrink-0 items-center gap-2 bg-[#efefef] px-3 font-silkscreen text-[11px] uppercase text-[#242424]"
    >
      <span className="h-0.5 w-2 bg-[#8962e8]" />
      <span className="size-2 border-2 border-[#8962e8]" />
      <span className="leading-none text-[#8962e8]">x</span>
      <span className="ml-2 truncate">{title}</span>
    </div>
    <div className={`flex-1 ${bodyClassName}`}>{children}</div>
  </div>
);

export default PixelWindow;
