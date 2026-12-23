import type { CSSProperties, ReactNode } from "react";
import { PixelBackground } from "../../components/PixelBackground";
import { OutlinedText } from "../../components/OutlinedText";
import { CenteredText, Layer } from "../../components/Placed";
import {
  Blurb,
  CANVAS_CENTER_X,
  Mascot,
  MASCOT_PRELOAD,
  Panel,
  PixelWord,
  SlideHeading,
  clamp01,
  easeOutBack,
  easeOutCubic,
  fitPixelWord,
  pixelLabel,
  pixelWordWidth,
  prefersReducedMotion,
  progressBetween,
} from "../../components/kit";
import { useSlideClock } from "../../engine/Timeline";
import type { SlideProps } from "../../engine/SlideRegistry";
import type { WrappedLeaderboardRow } from "../../../lib/wrappedTypes";
import { COLORS, DISPLAY_FONT } from "../../theme/fonts";

/**
 * "You were in the TOP 5%": the percent counts down from 100 like a score
 * climbing the board, then an arcade HIGH SCORES table types itself in row by
 * row with the viewer's row lit up orange and pulsing, and a blinking
 * "NEW HIGH SCORE!". Members with no events get an "insert coin" screen.
 * Every frame is a pure function of the slide clock.
 */

const NUMBER_FILL = ["#FFFFFF", "#999999"] as const;
const NUMBER_STROKE = { width: 8, colors: ["#753EFF", "#A77FFF"] } as const;

// ---------- Layout (canvas px) ----------
const HEADING_TOP = 172;
const SCORE_CENTER_Y = 408;
const SUBHEADING_TOP = 590;
const PANEL = { left: 100, top: 720, width: 880 } as const;
/** Inner (padding-box) width of the panel: 5px border each side. */
const INNER_W = PANEL.width - 10;
const TITLE_TOP = 40;
const COLUMNS_TOP = 112;
const FIRST_ROW_CENTER = 200;
const ROW_STEP = 100;
const GAP_STEP = 50;
const PANEL_BOTTOM_PAD = 90;
const RANK_X = 66;
const NAME_X = 214;
const EVTS_RIGHT = 66;
const ROW_FONT = 34;
const YOU_ROW_H = 86;
/** Longest name that fits between the NAME and EVTS columns (~0.92em per glyph with tracking). */
const NAME_MAX_CHARS = Math.floor((INNER_W - NAME_X - EVTS_RIGHT - 120) / (ROW_FONT * 0.92));
/** Table height with the most rows the data can hold (top 3, a gap, you and both neighbours). */
const FULL_TABLE_H = FIRST_ROW_CENTER + 5 * ROW_STEP + GAP_STEP + PANEL_BOTTOM_PAD;

const TOP_SIZE = 96;
const WORD_GAP = 36;
const MAX_NUMBER_SIZE = 250;

// ---------- Timing (seconds) ----------
const COUNT_START = 0.45;
const COUNT_DUR = 1.6;
const PANEL_IN = 1.0;
const ROWS_START = 1.5;
const ROW_STAGGER = 0.3;
const ROW_TYPE = 0.22;

/** Blinking labels hold steady from here (the slide is 7.5s). */
const BLINK_SETTLE = 6.4;

const ORANGE_DARK = "#B8682A";
const ROW_TEXT = "#E7E0F5";

/** A full-canvas layer that rises and fades in over [start, start + dur]. */
function Rise({
  t,
  start,
  dur = 0.5,
  dy = 36,
  children,
}: {
  t: number;
  start: number;
  dur?: number;
  dy?: number;
  children: ReactNode;
}) {
  const k = easeOutCubic(progressBetween(t * 1000, start * 1000, dur * 1000));
  return (
    <Layer style={{ opacity: k, transform: `translateY(${(1 - k) * dy}px)` }}>{children}</Layer>
  );
}

/**
 * Blink on/off every `periodS` after `start`, then hold steady on from
 * `settleAt` (so the frozen last frame never lands on "off"). Steady on with
 * reduced motion.
 */
const blinkOn = (
  t: number,
  start: number,
  periodS: number,
  reduced: boolean,
  settleAt = BLINK_SETTLE,
) => t >= start && (reduced || t >= settleAt || Math.floor((t - start) / periodS) % 2 === 0);

const pad2 = (n: number) => String(n).padStart(2, "0");

// ---------- Pixel crown (for the viewer at #1) ----------
const CROWN_PIXELS = ["1...1...1", "11.111.11", "111111111", "121112111", "111111111", "333333333"];

function PixelCrown({ size, style }: { size: number; style?: CSSProperties }) {
  const px = size / 9;
  const fill: Record<string, string> = { "1": COLORS.gold, "2": "#E5484D", "3": "#C7832F" };
  return (
    <svg
      width={size}
      height={px * CROWN_PIXELS.length}
      viewBox={`0 0 9 ${CROWN_PIXELS.length}`}
      shapeRendering="crispEdges"
      style={{ position: "absolute", overflow: "visible", ...style }}
    >
      {CROWN_PIXELS.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === "." ? null : (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill[c]} />
          ),
        ),
      )}
    </svg>
  );
}

// Silkscreen's own "%" reads poorly at this size, so it's drawn as pixels,
// extruded like a PixelWord.
const PERCENT_PIXELS = ["11...11", "11..11.", "...11..", "..11...", ".11..11", "11...11"];

function PixelPercent({
  centerX,
  top,
  height,
  style,
}: {
  centerX: number;
  top: number;
  height: number;
  style?: CSSProperties;
}) {
  const cell = height / PERCENT_PIXELS.length;
  const depth = Math.round(TOP_SIZE * 0.08) / cell;
  const rects = (fill: string, dy: number) =>
    PERCENT_PIXELS.flatMap((row, y) =>
      [...row].map((c, x) =>
        c === "1" ? (
          <rect key={`${fill}-${x}-${y}`} x={x} y={y + dy} width={1} height={1} fill={fill} />
        ) : null,
      ),
    );
  return (
    <svg
      width={cell * 7}
      height={height + depth * cell}
      viewBox={`0 0 7 ${PERCENT_PIXELS.length + depth}`}
      shapeRendering="crispEdges"
      style={{ position: "absolute", left: centerX, top, ...style }}
    >
      {rects(COLORS.purple, depth)}
      {rects("#F4EEFF", 0)}
    </svg>
  );
}

// ---------- The big "TOP N %" line ----------

function ScoreLine({ percent, t, reduced }: { percent: number; t: number; reduced: boolean }) {
  const finalText = String(percent);
  const pctW = pixelWordWidth("%", TOP_SIZE);
  const topW = pixelWordWidth("TOP", TOP_SIZE);
  const stroke = NUMBER_STROKE.width * 2;
  const maxNumW = 960 - topW - pctW - 2 * WORD_GAP;
  const numSize = Math.min(
    MAX_NUMBER_SIZE,
    Math.floor((maxNumW - stroke) / (finalText.length * 0.875)),
  );
  const numW = pixelWordWidth(finalText, numSize) + stroke;
  const left = CANVAS_CENTER_X - (topW + pctW + numW + 2 * WORD_GAP) / 2;

  // Count down from 100 to the final percent, like a rank climbing the board.
  const k = reduced
    ? 1
    : easeOutCubic(progressBetween(t * 1000, COUNT_START * 1000, COUNT_DUR * 1000));
  const value = Math.round(100 + (percent - 100) * k);
  const shown = String(value);
  // Keep the number inside its final-width slot while it still has more digits.
  const fit = Math.min(1, finalText.length / shown.length);
  const landed = reduced ? 1 : progressBetween(t * 1000, (COUNT_START + COUNT_DUR) * 1000, 300);
  const thump = landed > 0 && landed < 1 ? 1 + 0.12 * Math.sin(Math.PI * landed) : 1;

  const wordIn = (start: number) => {
    const p = reduced ? 1 : progressBetween(t * 1000, start * 1000, 450);
    return {
      opacity: clamp01(p * 3),
      transform: `translateX(-50%) scale(${0.4 + 0.6 * easeOutBack(p)})`,
    };
  };

  return (
    <>
      <PixelWord
        centerX={left + topW / 2}
        top={SCORE_CENTER_Y - TOP_SIZE * 0.55}
        size={TOP_SIZE}
        style={wordIn(0.25)}
      >
        TOP
      </PixelWord>
      <CenteredText
        centerX={left + topW + WORD_GAP + numW / 2}
        top={SCORE_CENTER_Y - numSize * 0.5}
        style={{
          fontFamily: DISPLAY_FONT,
          fontWeight: 700,
          fontSize: numSize,
          lineHeight: 1,
          opacity: reduced ? 1 : clamp01((t - COUNT_START + 0.15) * 5),
          transform: `translateX(-50%) scale(${fit * thump})`,
        }}
      >
        <OutlinedText fill={NUMBER_FILL} stroke={NUMBER_STROKE}>
          {shown}
        </OutlinedText>
      </CenteredText>
      <PixelPercent
        centerX={left + topW + WORD_GAP + numW + WORD_GAP + pctW / 2}
        top={SCORE_CENTER_Y - 24}
        height={TOP_SIZE * 0.62}
        style={wordIn(0.4)}
      />
    </>
  );
}

// ---------- HIGH SCORES table ----------

type TableItem =
  { kind: "row"; row: WrappedLeaderboardRow; centerY: number } | { kind: "gap"; centerY: number };

/** Rows plus a "· · ·" gap wherever positions jump, with their vertical centers. */
function layoutTable(rows: WrappedLeaderboardRow[]): { items: TableItem[]; height: number } {
  const items: TableItem[] = [];
  let y = FIRST_ROW_CENTER;
  rows.forEach((row, i) => {
    if (i > 0 && row.position !== rows[i - 1].position + 1) {
      items.push({ kind: "gap", centerY: y - ROW_STEP / 2 + GAP_STEP / 2 + 6 });
      y += GAP_STEP;
    }
    items.push({ kind: "row", row, centerY: y });
    y += ROW_STEP;
  });
  return { items, height: y - ROW_STEP + PANEL_BOTTOM_PAD };
}

const rowText = (size: number, color: string): CSSProperties => ({
  position: "absolute",
  fontFamily: DISPLAY_FONT,
  fontWeight: 700,
  fontSize: size,
  lineHeight: 1,
  color,
  whiteSpace: "nowrap",
  letterSpacing: "0.04em",
});

function TableRow({
  row,
  centerY,
  typed,
  showCursor,
  t,
  reduced,
  crownStart,
}: {
  row: WrappedLeaderboardRow;
  centerY: number;
  /** 0..1 of the row's characters typed so far. */
  typed: number;
  showCursor: boolean;
  t: number;
  reduced: boolean;
  /** When the #1 crown drops onto the viewer's row, or null. */
  crownStart: number | null;
}) {
  const rank = `#${pad2(row.position)}`;
  // Silkscreen has no "…" glyph, so long names are cut in code.
  const name =
    row.name.length > NAME_MAX_CHARS ? `${row.name.slice(0, NAME_MAX_CHARS - 1)}.` : row.name;
  const evts = String(row.events);
  const total = rank.length + name.length + evts.length;
  const n = Math.round(typed * total);
  const rankShown = rank.slice(0, n);
  const nameShown = name.slice(0, Math.max(0, n - rank.length));
  const evtsShown = evts.slice(0, Math.max(0, n - rank.length - name.length));
  const top = centerY - ROW_FONT / 2;

  // The viewer's row lights up once typed, then breathes.
  const lit = row.isYou ? (reduced ? 1 : easeOutCubic(clamp01((typed - 0.2) / 0.5))) : 0;
  const breath = reduced || typed < 1 ? 0 : 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.9);
  const textColor = row.isYou ? (lit > 0.5 ? "#2A1245" : ROW_TEXT) : ROW_TEXT;

  // Cursor sits after the last typed character, in whichever column is typing.
  const cursorLeft =
    n <= rank.length
      ? RANK_X + rankShown.length * ROW_FONT * 0.92
      : n <= rank.length + name.length
        ? NAME_X + nameShown.length * ROW_FONT * 0.92
        : INNER_W - EVTS_RIGHT + 6;

  const crownP =
    crownStart === null ? 0 : reduced ? 1 : progressBetween(t * 1000, crownStart * 1000, 550);

  return (
    <>
      {row.isYou && (
        <div
          style={{
            position: "absolute",
            left: 34,
            width: INNER_W - 68,
            top: centerY - YOU_ROW_H / 2,
            height: YOU_ROW_H,
            borderRadius: 16,
            background: COLORS.orange,
            opacity: lit,
            transform: `scale(${1 + 0.015 * breath})`,
            boxShadow: `0 8px 0 ${ORANGE_DARK}, 0 0 ${30 + 30 * breath}px rgba(232,149,74,${0.45 + 0.3 * breath})`,
          }}
        />
      )}
      <div style={{ ...rowText(ROW_FONT, textColor), left: RANK_X, top }}>{rankShown}</div>
      <div
        style={{
          ...rowText(ROW_FONT, textColor),
          left: NAME_X,
          top,
        }}
      >
        {nameShown}
      </div>
      <div
        style={{
          ...rowText(ROW_FONT, row.isYou && lit > 0.5 ? "#2A1245" : COLORS.white),
          right: EVTS_RIGHT,
          top,
        }}
      >
        {evtsShown}
      </div>
      {showCursor && (
        <div
          style={{
            position: "absolute",
            left: cursorLeft,
            top: top + 2,
            width: ROW_FONT * 0.55,
            height: ROW_FONT - 4,
            background: COLORS.orange,
          }}
        />
      )}
      {crownStart !== null && crownP > 0 && (
        <PixelCrown
          size={72}
          style={{
            left: NAME_X + name.length * ROW_FONT * 0.92 + 18,
            top: centerY - 40 - (1 - easeOutBack(crownP)) * 120,
            opacity: clamp01(crownP * 3),
            transform: `rotate(-12deg)`,
            filter: "drop-shadow(0 0 10px rgba(242,182,90,0.8))",
          }}
        />
      )}
    </>
  );
}

function HighScores({
  rows,
  t,
  reduced,
}: {
  rows: WrappedLeaderboardRow[];
  t: number;
  reduced: boolean;
}) {
  const { items, height } = layoutTable(rows);
  const panelK = reduced ? 1 : easeOutCubic(progressBetween(t * 1000, PANEL_IN * 1000, 500));
  const youAtTop = rows.some((r) => r.isYou && r.position === 1);
  let rowIndex = 0;
  const typedEnd = ROWS_START + items.length * ROW_STAGGER + ROW_TYPE;

  const labelStart = typedEnd + 0.1;
  const labelTop = PANEL.top + height + 30;

  return (
    <>
      <Layer style={{ opacity: panelK, transform: `translateY(${(1 - panelK) * 60}px)` }}>
        <Panel
          left={PANEL.left}
          top={PANEL.top}
          width={PANEL.width}
          height={height}
          border={["#B98AF0", "#666666"]}
        >
          {/* Faint scanlines, for the arcade-screen feel. */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 59,
              background:
                "repeating-linear-gradient(to bottom, rgba(255,255,255,0.025) 0 3px, transparent 3px 7px)",
            }}
          />
          <CenteredText
            centerX={INNER_W / 2}
            top={TITLE_TOP}
            style={{ ...pixelLabel(46, COLORS.orange), fontWeight: 700, letterSpacing: "0.14em" }}
          >
            HIGH SCORES
          </CenteredText>
          <div
            style={{
              ...pixelLabel(24, "#8E879C"),
              position: "absolute",
              left: RANK_X,
              top: COLUMNS_TOP,
            }}
          >
            RANK
          </div>
          <div
            style={{
              ...pixelLabel(24, "#8E879C"),
              position: "absolute",
              left: NAME_X,
              top: COLUMNS_TOP,
            }}
          >
            NAME
          </div>
          <div
            style={{
              ...pixelLabel(24, "#8E879C"),
              position: "absolute",
              right: EVTS_RIGHT - 4,
              top: COLUMNS_TOP,
            }}
          >
            EVTS
          </div>

          {items.map((item, i) => {
            const start = ROWS_START + i * ROW_STAGGER;
            const typed = reduced ? 1 : clamp01((t - start) / ROW_TYPE);
            if (item.kind === "gap") {
              const dots = reduced ? 3 : Math.floor(clamp01((t - start) / ROW_TYPE) * 3 + 0.0001);
              return (
                <CenteredText
                  key={`gap-${i}`}
                  centerX={INNER_W / 2}
                  top={item.centerY - 14}
                  style={{ ...pixelLabel(28, "#6F6880"), fontWeight: 700, letterSpacing: "0.5em" }}
                >
                  {"·".repeat(dots).padEnd(3, " ")}
                </CenteredText>
              );
            }
            rowIndex++;
            if (typed <= 0) return null;
            return (
              <TableRow
                key={`row-${item.row.position}-${rowIndex}`}
                row={item.row}
                centerY={item.centerY}
                typed={typed}
                showCursor={!reduced && typed < 1}
                t={t}
                reduced={reduced}
                crownStart={item.row.isYou && youAtTop ? typedEnd : null}
              />
            );
          })}
        </Panel>
      </Layer>

      {blinkOn(t, labelStart, 0.4, reduced) && (
        <CenteredText
          centerX={CANVAS_CENTER_X}
          top={labelTop}
          style={{ ...pixelLabel(36, youAtTop ? COLORS.gold : COLORS.orange), fontWeight: 700 }}
        >
          {youAtTop ? "1ST PLACE! NEW HIGH SCORE!" : "NEW HIGH SCORE!"}
        </CenteredText>
      )}
    </>
  );
}

// ---------- No events: insert coin ----------

function InsertCoin({
  data,
  t,
  reduced,
}: {
  data: SlideProps["data"];
  t: number;
  reduced: boolean;
}) {
  const nextYear = Number(data.period.end.slice(0, 4)) + 1;
  const panelH = 640;
  const panelK = reduced ? 1 : easeOutCubic(progressBetween(t * 1000, 700, 500));
  // The mascot dances on the empty board, one pose per beat.
  const beat = 0.45;
  const pose = reduced ? 0 : Math.floor(Math.max(0, t - 1) / beat) % 5;
  const hop = reduced ? 0 : Math.abs(Math.sin((Math.max(0, t - 1) / beat) * Math.PI)) * 22;
  const coinSize = fitPixelWord("INSERT COIN", 110, 940);

  return (
    <>
      <Rise t={t} start={0}>
        <SlideHeading top={HEADING_TOP}>NO HIGH SCORE YET...</SlideHeading>
      </Rise>
      {blinkOn(t, 0.35, 0.5, reduced) && (
        <PixelWord
          top={SCORE_CENTER_Y - coinSize * 0.55}
          size={coinSize}
          face="#FFE2B8"
          shadow={ORANGE_DARK}
        >
          INSERT COIN
        </PixelWord>
      )}
      <Rise t={t} start={0.4}>
        <SlideHeading top={SUBHEADING_TOP - 50}>TO JOIN THE BOARD</SlideHeading>
      </Rise>
      <Layer style={{ opacity: panelK, transform: `translateY(${(1 - panelK) * 60}px)` }}>
        <Panel
          left={PANEL.left}
          top={PANEL.top - 60}
          width={PANEL.width}
          height={panelH}
          border={["#B98AF0", "#666666"]}
        >
          <CenteredText
            centerX={INNER_W / 2}
            top={TITLE_TOP}
            style={{ ...pixelLabel(46, COLORS.orange), fontWeight: 700, letterSpacing: "0.14em" }}
          >
            HIGH SCORES
          </CenteredText>
          <CenteredText centerX={INNER_W / 2} top={130} style={{ ...pixelLabel(30, "#8E879C") }}>
            YOUR NAME HERE?
          </CenteredText>
          <Mascot
            pose={`dance-${pose}` as "dance-0"}
            left={INNER_W / 2 - 150}
            top={190 - hop}
            size={300}
          />
          {blinkOn(t, 1.2, 0.45, reduced) && (
            <CenteredText
              centerX={INNER_W / 2}
              top={530}
              style={{ ...pixelLabel(34, COLORS.white), fontWeight: 700 }}
            >
              1 EVENT = 1 CREDIT
            </CenteredText>
          )}
        </Panel>
      </Layer>
      <Rise t={t} start={1.6}>
        <Blurb top={PANEL.top - 60 + panelH + 60}>
          Come to one event in {nextYear} and you'll be on the board with the{" "}
          {data.global.rankedMembers} members who already are.
        </Blurb>
      </Rise>
    </>
  );
}

// ---------- Slide ----------

export function TopPercentSlide({ data, durationMs }: SlideProps) {
  const elapsedMs = useSlideClock(durationMs);
  const reduced = prefersReducedMotion();
  const t = reduced ? durationMs / 1000 : elapsedMs / 1000;
  const { topPercent, rank, leaderboard } = data.member;

  if (topPercent === null || rank === null) {
    return (
      <PixelBackground durationMs={durationMs}>
        <InsertCoin data={data} t={t} reduced={reduced} />
      </PixelBackground>
    );
  }

  const { height } = layoutTable(leaderboard);
  // Short boards (only a few members ranked): keep the whole composition centered.
  const shiftY = Math.max(0, (FULL_TABLE_H - height) / 2);

  return (
    <PixelBackground durationMs={durationMs}>
      <Layer style={{ transform: `translateY(${shiftY}px)` }}>
        <Rise t={t} start={0}>
          <SlideHeading top={HEADING_TOP}>YOU WERE IN THE</SlideHeading>
        </Rise>
        <ScoreLine percent={topPercent} t={t} reduced={reduced} />
        <Rise t={t} start={0.6}>
          <SlideHeading top={SUBHEADING_TOP}>OF ALL DEVS ATTENDEES</SlideHeading>
        </Rise>
        <HighScores rows={leaderboard} t={t} reduced={reduced} />
      </Layer>
    </PixelBackground>
  );
}

TopPercentSlide.preload = MASCOT_PRELOAD.filter((src) => src.includes("robot"));
