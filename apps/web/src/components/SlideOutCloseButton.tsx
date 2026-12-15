import React from "react";

/** A small X for a panel's top right that slides open leftwards to show its label on hover or keyboard focus. */
const SlideOutCloseButton: React.FC<{
  onClick: () => void;
  label?: string;
  disabled?: boolean;
}> = ({ onClick, label = "Cancel", disabled = false }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className="group inline-flex h-8 shrink-0 items-center overflow-hidden rounded border-2 border-white/40 px-2 font-sans text-sm text-white transition-colors hover:border-white focus-visible:border-white disabled:opacity-60 cursor-pointer"
  >
    <span
      aria-hidden="true"
      className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 ease-out group-hover:mr-2 group-hover:max-w-[5rem] group-hover:opacity-100 group-focus-visible:mr-2 group-focus-visible:max-w-[5rem] group-focus-visible:opacity-100 motion-reduce:transition-none"
    >
      {label}
    </span>
    <span aria-hidden="true">✕</span>
  </button>
);

export default SlideOutCloseButton;
