import type { CSSProperties } from "react";
import type { WrappedAttendedEvent, WrappedData, WrappedTeam } from "../../../../lib/wrappedTypes";
import { WRAPPED_TEAMS } from "../../../../lib/wrappedTypes";
import { CenteredText } from "../../../components/Placed";
import {
  Blurb,
  CANVAS_CENTER_X,
  Panel,
  PixelWord,
  clamp01,
  easeOutBack,
  easeOutCubic,
  fitPixelWord,
  pixelLabel,
  progressBetween,
} from "../../../components/kit";
import { COLORS, DISPLAY_FONT, TEXT_FONT } from "../../../theme/fonts";

/**
 * Pieces shared by every favourite-team variant: which variant to show, the
 * team's accent colours, the big team word, the "BASED ON YOUR N EVENTS"
 * panel and the tagline. Everything animates as a pure function of `t`
 * (slide-clock ms), handed down from FavouriteTeamSlide.
 */

export type Member = WrappedData["member"];

/** What the slide shows, from `member.favouriteTeam` (an events.tag string). */
export type FavouriteKind =
  { kind: "team"; team: WrappedTeam } | { kind: "other"; label: string } | { kind: "none" };

export function resolveFavourite(tag: string | null): FavouriteKind {
  const norm = tag?.trim().toLowerCase() ?? "";
  if (!norm) return { kind: "none" };
  if (norm === "competition" || norm === "competitions")
    return { kind: "team", team: "competitions" };
  if ((WRAPPED_TEAMS as readonly string[]).includes(norm))
    return { kind: "team", team: norm as WrappedTeam };
  return { kind: "other", label: tag!.trim().toUpperCase() };
}

/** How each team is written in pixel type (competitions is "COMPS" throughout). */
export const TEAM_LABEL: Record<WrappedTeam, string> = {
  tech: "TECH",
  industry: "INDUSTRY",
  social: "SOCIAL",
  competitions: "COMPS",
};

export type Accent = {
  /** Face of the big team word. */
  face: string;
  /** First extrusion step, and the panel's border. */
  shadow: string;
  /** Second, darker extrusion step. */
  deep: string;
};

export const TEAM_ACCENT: Record<WrappedTeam, Accent> = {
  tech: { face: "#EEFFEE", shadow: "#6CCB74", deep: "#24502B" },
  industry: { face: "#F4EEFF", shadow: COLORS.lilac, deep: "#4B2A9A" },
  social: { face: "#FFEFFC", shadow: COLORS.pink, deep: "#8A3F85" },
  competitions: { face: "#FFF4E3", shadow: COLORS.orange, deep: "#7A4320" },
};

export const NEUTRAL_ACCENT: Accent = {
  face: "#F4EEFF",
  shadow: COLORS.purple,
  deep: COLORS.deepPurple,
};

// ---------- timing (ms) ----------

export const HEADING_IN = 0;
export const WORD_IN = 1100;
export const PANEL_IN = 1500;
export const SQUARES_IN = 1800;
export const TAGLINE_IN = 2500;
export const EXIT_MS = 700;
/** Reduced motion shows the slide at this (fully built, pre-exit) moment. */
export const SETTLED_MS = 5600;

// ---------- data helpers ----------

/** This member's events for `team`, most recent first. */
export function teamEvents(member: Member, team: WrappedTeam): WrappedAttendedEvent[] {
  return member.attendedEvents
    .filter((e) => e.team === team)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** "First Last", "First" (no surname) or "Member". */
export function displayName(member: Member): string {
  const name = [member.firstName, member.lastName]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" ");
  return name || "Member";
}

/** Cut `text` to `max` characters, ending in "..." when it had to be cut. */
export function clip(text: string, max: number): string {
  const t = text.trim();
  return t.length <= max ? t : `${t.slice(0, Math.max(1, max - 3)).trimEnd()}...`;
}

/** Small deterministic PRNG so "random" scatter is identical every render. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Overall slide fade-out over the last EXIT_MS. */
export function exitStyle(t: number, durationMs: number, reduced: boolean): CSSProperties {
  if (reduced) return {};
  const k = easeOutCubic(progressBetween(t, durationMs - EXIT_MS, EXIT_MS));
  return { opacity: 1 - k, transform: `translateY(${-40 * k}px)` };
}

/** Standard fade + rise in starting at `start`. */
export function riseIn(t: number, start: number, dur = 500, dy = 40): CSSProperties {
  const k = easeOutCubic(progressBetween(t, start, dur));
  return { opacity: k, transform: `translateY(${(1 - k) * dy}px)` };
}

// ---------- the big team word ----------

/** The team name as an extruded PixelWord; letters drop in one by one. */
export function TeamWord({
  text,
  accent,
  top,
  t,
  maxSize = 140,
}: {
  text: string;
  accent: Accent;
  top: number;
  t: number;
  maxSize?: number;
}) {
  const size = fitPixelWord(text, maxSize, 940);
  const d = Math.max(3, Math.round(size * 0.055));
  const letters = [...text];
  return (
    <PixelWord
      top={top}
      size={size}
      face={accent.face}
      style={{
        textShadow: `0 ${d}px 0 ${accent.shadow}, 0 ${2 * d}px 0 ${accent.deep}`,
        letterSpacing: 0,
      }}
    >
      {letters.map((ch, i) => {
        const k = progressBetween(t, WORD_IN + i * 55, 420);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              whiteSpace: "pre",
              opacity: clamp01(k * 3),
              transform: `translateY(${(1 - easeOutBack(k)) * -90}px)`,
            }}
          >
            {ch}
          </span>
        );
      })}
    </PixelWord>
  );
}

/** Height of the word block (line box plus extrusion), for laying out below it. */
export const TEAM_WORD_BLOCK = 175;

// ---------- the "BASED ON YOUR N EVENTS" panel ----------

const PANEL_LEFT = 90;
const PANEL_WIDTH = 900;
const PANEL_HEAD = 108;
const ROW_PITCH = 66;
const PANEL_FOOT = 34;
const CELLS = 14;
const CELL = 27;
const CELL_GAP = 6;
const SQUARES_X = 300;
const STAGGER_MS = 40;

export const panelHeight = (rows: number) => PANEL_HEAD + rows * ROW_PITCH + PANEL_FOOT;

type PanelRow = { team: WrappedTeam; count: number; favourite: boolean };

/** Rows: the favourite first (always), then the other teams by count desc, zero rows hidden. */
export function panelRows(member: Member, favourite: WrappedTeam | null): PanelRow[] {
  const others = WRAPPED_TEAMS.filter((tm) => tm !== favourite && member.eventsByTeam[tm] > 0).sort(
    (a, b) => member.eventsByTeam[b] - member.eventsByTeam[a],
  );
  const order = favourite ? [favourite, ...others] : others;
  return order.map((team) => ({
    team,
    count: member.eventsByTeam[team] ?? 0,
    favourite: team === favourite,
  }));
}

export function TeamPanel({
  member,
  rows,
  border,
  top,
  t,
}: {
  member: Member;
  rows: PanelRow[];
  border: string;
  top: number;
  t: number;
}) {
  const teamTotal = rows.reduce((s, r) => s + r.count, 0);
  const total = Math.max(member.eventsAttended, teamTotal);
  // One square per event while they fit; past 14, scale so the biggest still fits.
  const scale = total <= CELLS ? 1 : CELLS / total;
  const k = easeOutCubic(progressBetween(t, PANEL_IN, 550));
  return (
    <Panel
      left={PANEL_LEFT}
      top={top}
      width={PANEL_WIDTH}
      height={panelHeight(rows.length)}
      border={[border, "#666666"]}
      radius={56}
      style={{ opacity: k, transform: `translateY(${(1 - k) * 70}px)` }}
    >
      <CenteredText
        centerX={PANEL_WIDTH / 2 - 5}
        top={30}
        style={{
          fontFamily: TEXT_FONT,
          fontWeight: 700,
          fontSize: 42,
          lineHeight: 1.2,
          color: COLORS.white,
        }}
      >
        BASED ON YOUR {total} EVENT{total === 1 ? "" : "S"}
      </CenteredText>
      {rows.map((row, r) => {
        const lit = row.count > 0 ? Math.max(1, Math.min(CELLS, Math.round(row.count * scale))) : 0;
        const rowStart = SQUARES_IN + r * 120;
        const shown = Math.min(
          lit,
          Math.floor(Math.max(0, t - rowStart) / STAGGER_MS) + (t >= rowStart ? 1 : 0),
        );
        const countShown = lit === 0 ? 0 : Math.round((row.count * shown) / lit);
        const y = PANEL_HEAD + r * ROW_PITCH;
        const on = row.favourite ? COLORS.lilac : "#9A9A9A";
        return (
          <div
            key={row.team}
            style={{ position: "absolute", left: 0, top: y, width: "100%", height: ROW_PITCH }}
          >
            <div
              style={{
                ...pixelLabel(28, row.favourite ? COLORS.white : COLORS.mist),
                fontWeight: row.favourite ? 700 : 400,
                position: "absolute",
                left: 56,
                top: 12,
              }}
            >
              {TEAM_LABEL[row.team]}
            </div>
            {Array.from({ length: CELLS }, (_, i) => {
              const isLit = i < shown;
              const pop = isLit ? progressBetween(t, rowStart + i * STAGGER_MS, 160) : 1;
              return (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: SQUARES_X + i * (CELL + CELL_GAP),
                    top: 14,
                    width: CELL,
                    height: CELL,
                    borderRadius: 4,
                    background: isLit ? on : "#2E2E30",
                    transform: `scale(${isLit ? 1 + 0.35 * Math.sin(Math.PI * pop) : 1})`,
                  }}
                />
              );
            })}
            <div
              style={{
                position: "absolute",
                right: 56,
                top: 10,
                fontFamily: DISPLAY_FONT,
                fontWeight: 700,
                fontSize: 32,
                lineHeight: 1.2,
                color: row.favourite ? COLORS.white : COLORS.mist,
                textAlign: "right",
              }}
            >
              {countShown}
            </div>
          </div>
        );
      })}
    </Panel>
  );
}

export function Tagline({ top, t, children }: { top: number; t: number; children: string }) {
  return (
    <div style={{ position: "absolute", inset: 0, ...riseIn(t, TAGLINE_IN, 600, 24) }}>
      <Blurb top={top} width={960} size={36}>
        {children}
      </Blurb>
    </div>
  );
}

export { CANVAS_CENTER_X };
