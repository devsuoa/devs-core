/**
 * The faces the Wrapped slides use, matching the rest of the site
 * (src/main.css, which loads all three from Google Fonts):
 *  - DISPLAY_FONT, Silkscreen: pixel headings, wordmarks, big numbers, small pixel labels.
 *  - TEXT_FONT, Pixelify Sans: slide headings ("YOUR FAVOURITE TEAM WAS") and stat labels.
 *  - BODY_FONT, Rethink Sans: sentence-case body copy (blurbs, footers, names).
 */
export const DISPLAY_FONT = '"Silkscreen", monospace';
export const TEXT_FONT = '"Pixelify Sans", sans-serif';
export const BODY_FONT = '"Rethink Sans", sans-serif';
/** Code / terminal text (the Tech favourite-team slide). */
export const MONO_FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** Shared palette for the personal slides (from the slide mock-ups). */
export const COLORS = {
  white: "#FFFFFF",
  /** Lilac body copy. */
  mist: "#C9BEDD",
  /** Light purple accent (filled boxes, highlights). */
  lilac: "#B98AF0",
  purple: "#7B4FD9",
  deepPurple: "#2A1245",
  /** Card fill. */
  card: "#1C1C1B",
  cardRaised: "#2A2A2E",
  orange: "#E8954A",
  gold: "#F2B65A",
  green: "#9BE29B",
  pink: "#E59BE0",
} as const;
