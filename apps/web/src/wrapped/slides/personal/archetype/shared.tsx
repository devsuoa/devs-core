import { useMemo } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { WrappedArchetype, WrappedData } from "../../../../lib/wrappedTypes";
import { ARCHETYPE_COPY, archetypeTagline } from "../../../data/archetypeCopy";
import { CenteredText, Layer } from "../../../components/Placed";
import {
  Blurb,
  Panel,
  SlideHeading,
  easeOutCubic,
  fitPixelWord,
  pixelLabel,
  prefersReducedMotion,
  progressBetween,
} from "../../../components/kit";
import { useSlideClock } from "../../../engine/Timeline";
import { BODY_FONT, COLORS, DISPLAY_FONT } from "../../../theme/fonts";

/**
 * Shared layout and helpers for the archetype slide's variants. Every
 * variant draws its own hero (canvas px, roughly y 190–1100) and hands the
 * rest — heading, the archetype name, blurb, "UNLOCKED BY | RARITY" panel and
 * tagline — to <ArchetypeLayout>, so all seven read as one system.
 * All motion is a pure function of the slide clock.
 */

/** What every variant's hero gets. `ms` is the slide clock, or a settled moment under reduced motion. */
export type HeroProps = { data: WrappedData; ms: number; reduced: boolean };

/** Under reduced motion, heroes render as they look at this point: fully built, mid-hold. */
const SETTLED_MS = 4200;
const EXIT_MS = 700;

export function useArchetypeClock(durationMs: number) {
  const elapsed = useSlideClock(durationMs);
  const reduced = prefersReducedMotion();
  return { elapsed, reduced, ms: reduced ? SETTLED_MS : elapsed };
}

/** Fade + rise in from `dist` px below, over [startMs, startMs + durMs]. */
export function rise(ms: number, startMs: number, durMs = 600, dist = 40): CSSProperties {
  const k = easeOutCubic(progressBetween(ms, startMs, durMs));
  return { opacity: k, transform: `translateY(${(1 - k) * dist}px)` };
}

/** 0 → 1 → 0 hump over `durMs` after `startMs`, else 0. */
export function pulse(ms: number, startMs: number, durMs: number): number {
  const x = (ms - startMs) / durMs;
  return x >= 0 && x <= 1 ? Math.sin(Math.PI * x) : 0;
}

/** Deterministic 0..1 pseudo-random from an integer seed (confetti, sparkles). */
export function seeded(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Pixel art from a string grid: each character is one cell, coloured from
 * `palette` ("." or any unmapped character is transparent). Drawn as SVG
 * runs, one unit per cell, so it stays crisp at any scale.
 */
export function PixelGrid({
  rows,
  palette,
  cell,
  left = 0,
  top = 0,
  style,
}: {
  rows: readonly string[];
  palette: Record<string, string>;
  cell: number;
  left?: number;
  top?: number;
  style?: CSSProperties;
}) {
  const cols = Math.max(...rows.map((r) => r.length));
  const runs = useMemo(() => {
    const out: Array<{ x: number; y: number; w: number; fill: string }> = [];
    rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const fill = palette[row[x]];
        let w = 1;
        while (x + w < row.length && row[x + w] === row[x]) w++;
        if (fill) out.push({ x, y, w, fill });
        x += w;
      }
    });
    return out;
  }, [rows, palette]);
  return (
    <svg
      width={cols * cell}
      height={rows.length * cell}
      viewBox={`0 0 ${cols} ${rows.length}`}
      shapeRendering="crispEdges"
      style={{
        position: "absolute",
        left,
        top,
        overflow: "visible",
        pointerEvents: "none",
        ...style,
      }}
    >
      {runs.map((r, i) => (
        // A hair taller than a cell so scaled rows never show seams.
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1.04} fill={r.fill} />
      ))}
    </svg>
  );
}

export type WordLook = {
  /** Solid colour, or gradient stops. */
  face: string | readonly string[];
  /** Gradient direction for a multi-stop face. */
  direction?: "to bottom" | "to right";
  /** Extrusion colour under the face. */
  shadow: string;
  /** Soft outer glow colour (party animal). */
  glow?: string;
};

/**
 * The big extruded archetype name. Like kit's PixelWord, but the face can be
 * a gradient: the extrusion is drawn as separate solid copies underneath, so
 * a background-clipped face doesn't let its text-shadow show through.
 */
export function ArchetypeWord({
  text,
  top,
  size,
  look,
  glowStrength = 1,
}: {
  text: string;
  top: number;
  size: number;
  look: WordLook;
  glowStrength?: number;
}) {
  const depth = Math.max(3, Math.round(size * 0.09));
  const base: CSSProperties = {
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: size,
    lineHeight: 1.1,
  };
  const face: CSSProperties =
    typeof look.face === "string"
      ? { color: look.face }
      : {
          background: `linear-gradient(${look.direction ?? "to bottom"}, ${look.face.join(", ")})`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        };
  return (
    <Layer
      style={
        look.glow
          ? {
              filter: `drop-shadow(0 0 ${Math.round(18 * glowStrength)}px ${look.glow}) drop-shadow(0 0 ${Math.round(6 * glowStrength)}px ${look.glow})`,
            }
          : undefined
      }
    >
      {[depth, Math.round(depth / 2)].map((d) => (
        <CenteredText key={d} centerX={540} top={top + d} style={{ ...base, color: look.shadow }}>
          {text}
        </CenteredText>
      ))}
      <CenteredText centerX={540} top={top} style={base}>
        <span style={{ display: "inline-block", ...face }}>{text}</span>
      </CenteredText>
    </Layer>
  );
}

export type VariantTheme = {
  /** Panel labels ("UNLOCKED BY", "RARITY"). */
  accent: string;
  /** Panel border gradient, top to bottom. */
  border: readonly [string, string];
  word: WordLook;
};

// Layout, canvas px.
const HEADING_TOP = 108;
const WORD_TOP = 1112;
const WORD_MAX_SIZE = 116;
const WORD_MAX_WIDTH = 960;
const BLURB_TOP = 1290;
const PANEL = { left: 100, top: 1478, width: 880, height: 196 };
const TAGLINE_TOP = 1782;

/**
 * Everything but the hero. The hero builds in over ~0–2s; the text follows
 * in a stagger, and the whole slide fades up and out over the last 0.7s.
 */
export function ArchetypeLayout({
  archetype,
  data,
  durationMs,
  theme,
  hero,
  unlockedBy,
  wordGlow = 1,
}: {
  archetype: WrappedArchetype;
  data: WrappedData;
  durationMs: number;
  theme: VariantTheme;
  hero: ReactNode;
  /** Overrides the copy's "unlocked by" line (e.g. computed from the data). */
  unlockedBy?: string;
  /** Glow multiplier for a glowing word (party animal pulses it on the beat). */
  wordGlow?: number;
}) {
  const { elapsed, ms } = useArchetypeClock(durationMs);
  const copy = ARCHETYPE_COPY[archetype];
  const rarity = data.member.archetypeRarity;
  const exitK = progressBetween(elapsed, durationMs - EXIT_MS, EXIT_MS);
  const wordSize = fitPixelWord(copy.label, WORD_MAX_SIZE, WORD_MAX_WIDTH);
  // The name lands with a little overshoot pop.
  const wordK = progressBetween(ms, 1500, 500);
  const wordScale = 0.7 + 0.3 * easeOutCubic(wordK) + 0.06 * Math.sin(Math.PI * wordK);

  const valueStyle: CSSProperties = {
    fontFamily: BODY_FONT,
    fontWeight: 700,
    fontSize: 36,
    lineHeight: 1.22,
    color: COLORS.white,
  };

  return (
    <Layer style={{ opacity: 1 - exitK, transform: `translateY(${-40 * easeOutCubic(exitK)}px)` }}>
      {/* Under all the text: the lanyard can swing anywhere on the canvas. */}
      {hero}

      <Layer style={rise(ms, 0, 600, 24)}>
        <SlideHeading top={HEADING_TOP} size={52}>
          YOUR DEVS ARCHETYPE IS
        </SlideHeading>
      </Layer>

      <Layer
        style={{
          opacity: easeOutCubic(wordK),
          transform: `scale(${wordScale})`,
          transformOrigin: `540px ${WORD_TOP + wordSize * 0.55}px`,
        }}
      >
        <ArchetypeWord
          text={copy.label}
          top={WORD_TOP}
          size={wordSize}
          look={theme.word}
          glowStrength={wordGlow}
        />
      </Layer>

      <Layer style={rise(ms, 1800)}>
        <Blurb top={BLURB_TOP} width={880} size={38}>
          {copy.description}
        </Blurb>
      </Layer>

      <Layer style={rise(ms, 2100)}>
        <Panel {...PANEL} border={theme.border} radius={56}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              padding: "0 52px",
              gap: 40,
            }}
          >
            <div style={{ flex: rarity === null ? 1 : 1.5, minWidth: 0 }}>
              <div style={{ ...pixelLabel(24, theme.accent), marginBottom: 10 }}>Unlocked by</div>
              <div style={valueStyle}>{unlockedBy ?? copy.unlockedBy}</div>
            </div>
            {rarity !== null && (
              <>
                <div style={{ width: 3, height: 116, background: "#3B3B40", flex: "none" }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ ...pixelLabel(24, theme.accent), marginBottom: 10 }}>Rarity</div>
                  <div style={valueStyle}>
                    {archetype === "ghost-member" ? "<5" : rarity}% of devs
                  </div>
                </div>
              </>
            )}
          </div>
        </Panel>
      </Layer>

      <Layer style={rise(ms, 2400)}>
        <Blurb top={TAGLINE_TOP} size={38} weight={700} color="#D9CCF2">
          {archetypeTagline(archetype, data.period.end)}
        </Blurb>
      </Layer>
    </Layer>
  );
}

/** A small tracked-out pixel label, centred on `centerX`. */
export function PixelLabelAt({
  centerX = 540,
  top,
  size,
  color,
  children,
  style,
}: {
  centerX?: number;
  top: number;
  size: number;
  color: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <CenteredText centerX={centerX} top={top} style={{ ...pixelLabel(size, color), ...style }}>
      {children}
    </CenteredText>
  );
}
