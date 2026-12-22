import React from "react";

/**
 * A radio or checkbox drawn as a pixel pill, used across the RSVP dialog. The real input stays in
 * the label (visually hidden), so keyboards and screen readers use it as normal.
 */
export const PixelOption: React.FC<{
  type?: "radio" | "checkbox";
  name: string;
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** While the dialog is busy: greyed out and ignored. */
  disabled?: boolean;
  /** Not on offer at all, e.g. bank transfer for an event without it. */
  unavailable?: boolean;
  /** The tighter size used for the sign-up details. */
  small?: boolean;
  children: React.ReactNode;
}> = ({ type = "radio", name, id, checked, onChange, disabled, unavailable, small, children }) => (
  <label
    className={`font-rethink text-xs tracking-wide flex items-center ${small ? "gap-2" : "gap-3"} rounded-md border-2 px-3 py-2 transition ${
      unavailable ? "cursor-not-allowed opacity-60" : "cursor-pointer"
    } ${
      checked
        ? "border-white bg-white/12 text-white"
        : "border-white/40 bg-transparent text-white/85 hover:border-white/70"
    } ${disabled ? "pointer-events-none opacity-60" : ""}`}
  >
    <input
      id={id}
      type={type}
      name={name}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      disabled={disabled || unavailable}
      className="sr-only"
    />
    <span
      aria-hidden="true"
      className={`inline-flex ${small ? "h-4 w-4" : "h-5 w-5"} shrink-0 items-center justify-center border-2 ${
        type === "radio" ? "rounded-full" : "rounded-sm"
      } ${checked ? "border-white bg-white text-black" : "border-white/60 bg-transparent"}`}
    >
      {checked ? (type === "radio" ? "•" : "✓") : ""}
    </span>
    <span>{children}</span>
  </label>
);
