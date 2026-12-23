import type { CSSProperties } from "react";
import { useExportMode } from "./exportMode";

type Gradient = readonly [top: string, bottom: string];

interface OutlinedTextProps {
  children: string;
  /** Vertical fill gradient, top to bottom. */
  fill: Gradient;
  /** Outside stroke: width in px beyond the glyph edge, plus its vertical gradient. */
  stroke?: { width: number; colors: Gradient };
  style?: CSSProperties;
}

/** Directions for the export outline: copies of the text on a ring around the glyphs. */
const RING = Array.from({ length: 16 }, (_, i) => (i / 16) * 2 * Math.PI);

const clipToText = (colors: Gradient): CSSProperties => ({
  background: `linear-gradient(to bottom, ${colors[0]}, ${colors[1]})`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
});

/**
 * Gradient-filled display text with an optional gradient outline drawn
 * outside the glyphs (Figma's OUTSIDE stroke). CSS strokes are centered, so
 * the outline layer sits behind the fill at twice the width, leaving exactly
 * `stroke.width` visible past the glyph edge.
 */
export function OutlinedText({ children, fill, stroke, style }: OutlinedTextProps) {
  const exporting = useExportMode();
  return (
    <span data-wrapped-text style={{ position: "relative", display: "inline-block", ...style }}>
      {stroke && exporting ? (
        // Safari's PNG capture drops -webkit-text-stroke: build the outline from offset copies.
        RING.map((a) => (
          <span
            key={a}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: Math.cos(a) * stroke.width,
              top: Math.sin(a) * stroke.width,
              ...clipToText(stroke.colors),
            }}
          >
            {children}
          </span>
        ))
      ) : stroke ? (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            ...clipToText(stroke.colors),
            WebkitTextStroke: `${stroke.width * 2}px transparent`,
          }}
        >
          {children}
        </span>
      ) : null}
      <span style={{ position: "relative", ...clipToText(fill) }}>{children}</span>
    </span>
  );
}
