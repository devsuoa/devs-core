import type { CSSProperties } from "react";
import { PixelBackground } from "../../components/PixelBackground";
import { OutlinedText } from "../../components/OutlinedText";
import { CenteredText, Layer } from "../../components/Placed";
import { useSlideClock } from "../../engine/Timeline";
import type { SlideProps } from "../../engine/SlideRegistry";
import {
  Blurb,
  MASCOT_PRELOAD,
  Mascot,
  Panel,
  SlideHeading,
  clamp01,
  easeOutBack,
  easeOutCubic,
  pixelLabel,
  prefersReducedMotion,
  progressBetween,
} from "../../components/kit";
import type { WrappedAttendedEvent } from "../../../lib/wrappedTypes";
import { BODY_FONT, COLORS, DISPLAY_FONT } from "../../theme/fonts";

/**
 * "You showed up to 14 DEVS events": the member's three most recent events
 * fall in as "ADMIT ONE" tickets, the count ticks up on the stat card, then a
 * row of blocks (one per event DEVS ran) lights up for each one they came to,
 * capped by a line that depends on how much of the calendar they made.
 * Every frame is a pure function of the slide clock.
 */

// ---------- Layout (canvas px) ----------
const TICKET = { width: 640, height: 196, stub: 168 };
/** Fanned stack, oldest of the three at the top; the newest lands last, in front. */
const TICKET_SLOTS = [
  { cx: 420, top: 70, rotate: -7 },
  { cx: 660, top: 262, rotate: 6 },
  { cx: 450, top: 448, rotate: -3 },
];
const CARD = { left: 99, top: 682, width: 882, height: 580 };
const CARD_CX = (CARD.width - 10) / 2;
const BLOCKS = { left: 102, width: 876, top: 1520, labelTop: 1458, maxRows: 4, perRow: 14 };
const MASCOT_SIZE = 190;

// ---------- Timing (ms) ----------
const TICKET_IN = { start: 150, step: 230, dur: 620 };
const CARD_IN = { start: 300, dur: 600 };
const COUNT = { start: 600, dur: 1300 };
const BLOCKS_IN = { start: 1500, span: 1500, maxStep: 90 };
const TIER_MS = 2700;
const EXIT_MS = 700;
const SETTLED_MS = 4500;

// ---------- Copy ----------

/** The closing line + blurb, by share of the events DEVS held. */
function tierCopy(attended: number, held: number): { line: string; blurb: string } {
  if (attended <= 0) {
    return {
      line: "YOUR FIRST TICKET IS WAITING.",
      blurb: "No DEVS events this year, but there's a seat with your name on it next time.",
    };
  }
  const share = held > 0 ? attended / held : 0;
  if (held > 0 && share >= 0.9) {
    return {
      line: "YOU WERE AT BASICALLY EVERYTHING.",
      blurb: "Do you just live in the DEVS room now?",
    };
  }
  if (share >= 0.75) {
    return {
      line: "THAT'S MOST OF EVERYTHING WE RAN.",
      blurb: "We're saving you a seat at the exec table.",
    };
  }
  if (share >= 0.5) {
    return {
      line:
        attended * 2 === held
          ? "THAT'S HALF OF EVERYTHING WE RAN."
          : "THAT'S OVER HALF OF EVERYTHING WE RAN.",
      blurb: "Basically a part-time exec at this point.",
    };
  }
  if (share >= 0.25) {
    return {
      line: "A SOLID CHUNK OF THE CALENDAR.",
      blurb: "You're officially a familiar face around here.",
    };
  }
  if (attended === 1) {
    return {
      line: "ONE EVENT, AND YOU MADE IT COUNT.",
      blurb: "Every DEVS regular started with just one. See you at the next?",
    };
  }
  return {
    line: "YOU DROPPED IN WHEN IT COUNTED.",
    blurb: "Quality over quantity. Next year, the full lineup?",
  };
}

const MONTH_ABBR = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

function ticketDate(iso: string): { day: string; month: string } {
  const [, m, d] = iso.split("-").map(Number);
  if (!m || !d) return { day: "", month: "" };
  return { day: String(d), month: MONTH_ABBR[m - 1] ?? "" };
}

/** Rethink Sans bold averages ~0.56em per glyph; shrink long names, then let them wrap to two lines. */
function nameSize(name: string, maxWidth: number): number {
  const oneLine = maxWidth / (Math.max(1, name.length) * 0.56);
  if (oneLine >= 30) return Math.min(46, Math.floor(oneLine));
  return Math.max(30, Math.min(40, Math.floor((2 * maxWidth) / (name.length * 0.56))));
}

// ---------- Pieces ----------

function Ticket({
  name,
  day,
  month,
  ghost,
  style,
}: {
  name: string;
  day: string;
  month: string;
  ghost?: boolean;
  style?: CSSProperties;
}) {
  const mainW = TICKET.width - TICKET.stub;
  const size = nameSize(name, mainW - 76);
  return (
    <div
      style={{
        position: "absolute",
        width: TICKET.width,
        height: TICKET.height,
        borderRadius: 22,
        overflow: "hidden",
        display: "flex",
        background: ghost ? "rgba(244,238,255,0.12)" : "#F2EDFC",
        border: ghost ? "4px dashed rgba(244,238,255,0.55)" : undefined,
        boxShadow: ghost ? undefined : "0 16px 30px rgba(13,7,20,0.4)",
        ...style,
      }}
    >
      <div style={{ width: mainW, padding: "28px 34px 0 38px", boxSizing: "border-box" }}>
        <div style={{ ...pixelLabel(26, ghost ? COLORS.mist : COLORS.purple), fontWeight: 700 }}>
          ADMIT ONE
        </div>
        <div
          style={{
            marginTop: 12,
            fontFamily: BODY_FONT,
            fontWeight: 800,
            fontSize: size,
            lineHeight: 1.1,
            color: ghost ? COLORS.white : "#24114A",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            overflowWrap: "anywhere",
          }}
        >
          {name}
        </div>
      </div>
      <div
        style={{
          width: TICKET.stub,
          borderLeft: `5px dashed ${ghost ? "rgba(244,238,255,0.55)" : "#B9A5E8"}`,
          background: ghost ? "transparent" : "#7A52D8",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
        }}
      >
        <div
          style={{
            fontFamily: DISPLAY_FONT,
            fontWeight: 700,
            fontSize: day.length > 2 ? 40 : 58,
            lineHeight: 1,
            color: COLORS.white,
          }}
        >
          {day}
        </div>
        <div style={{ ...pixelLabel(28, "#EDE4FF"), fontWeight: 700 }}>{month}</div>
      </div>
    </div>
  );
}

/** Rows x columns for `n` event blocks: 14 a row, more per row past 4 rows. */
function blockGrid(n: number) {
  const rows = Math.min(BLOCKS.maxRows, Math.max(1, Math.ceil(n / BLOCKS.perRow)));
  const cols = Math.max(1, Math.ceil(n / rows));
  const gap = cols > 20 ? 6 : 10;
  const w = (BLOCKS.width - (cols - 1) * gap) / cols;
  const h = Math.min(38, Math.max(18, w * 0.62));
  return { rows, cols, gap, w, h, rowGap: 14 };
}

export function EventsAttendedSlide({ data, durationMs }: SlideProps) {
  const elapsedMs = useSlideClock(durationMs);
  const reduced = prefersReducedMotion();
  const t = reduced ? SETTLED_MS : elapsedMs;

  const exitK = reduced ? 1 : clamp01((durationMs - elapsedMs) / EXIT_MS);
  const exitStyle: CSSProperties = {
    opacity: exitK,
    transform: `translateY(${-40 * (1 - exitK)}px)`,
  };

  const attended = Math.max(0, data.member.eventsAttended);
  const held = Math.max(0, data.global.eventsHeld);
  const recent: WrappedAttendedEvent[] = [...data.member.attendedEvents]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-3);
  const slots = TICKET_SLOTS.slice(TICKET_SLOTS.length - Math.max(1, recent.length));

  const tickets =
    recent.length > 0
      ? recent.map((e, i) => ({
          key: `${e.date}-${i}`,
          name: e.name,
          ...ticketDate(e.date),
          ghost: false,
          slot: slots[i],
        }))
      : [
          {
            key: "ghost",
            name: "Your first DEVS event",
            day: "?",
            month: "SOON",
            ghost: true,
            slot: TICKET_SLOTS[1],
          },
        ];

  const cardIn = easeOutCubic(progressBetween(t, CARD_IN.start, CARD_IN.dur));
  const countDone = COUNT.start + COUNT.dur;
  const shown = Math.round(attended * easeOutCubic(progressBetween(t, COUNT.start, COUNT.dur)));
  const countBump = 1 + 0.08 * Math.sin(Math.PI * progressBetween(t, countDone, 260));

  // Blocks: one per event held; the first `attended` light up one by one.
  const grid = held > 0 ? blockGrid(held) : null;
  const lit = Math.min(attended, held);
  const blockStep = lit > 0 ? Math.min(BLOCKS_IN.maxStep, BLOCKS_IN.span / lit) : 0;
  const blocksK = easeOutCubic(progressBetween(t, BLOCKS_IN.start - 300, 400));
  const blocksBottom = grid
    ? BLOCKS.top + grid.rows * grid.h + (grid.rows - 1) * grid.rowGap
    : BLOCKS.labelTop;
  const tierTop = Math.max(1680, blocksBottom + 56);

  const tier = tierCopy(attended, held);
  const tierK = easeOutCubic(progressBetween(t, TIER_MS, 500));

  // Mascot sits on the card's top-right corner and hops when the count lands.
  const hop = Math.sin(Math.PI * progressBetween(t, countDone - 100, 420));
  const mascotIn = easeOutBack(progressBetween(t, CARD_IN.start + 300, 500));

  return (
    <PixelBackground durationMs={durationMs}>
      <Layer style={exitStyle}>
        {tickets.map((tk, i) => {
          const p = progressBetween(t, TICKET_IN.start + i * TICKET_IN.step, TICKET_IN.dur);
          const settle = easeOutBack(p);
          const sinceIn = Math.max(0, t - TICKET_IN.start - i * TICKET_IN.step - TICKET_IN.dur);
          const float = reduced ? 0 : 6 * Math.sin((2 * Math.PI * sinceIn) / 2400 + i * 1.7);
          return (
            <Ticket
              key={tk.key}
              name={tk.name}
              day={tk.day}
              month={tk.month}
              ghost={tk.ghost}
              style={{
                left: tk.slot.cx - TICKET.width / 2,
                top: tk.slot.top,
                opacity: p > 0 ? clamp01(p * 4) : 0,
                transform: `translate(${(1 - settle) * (i % 2 ? 520 : -520)}px, ${(1 - settle) * -380 + float}px) rotate(${tk.slot.rotate + (1 - settle) * (i % 2 ? 28 : -28)}deg)`,
              }}
            />
          );
        })}

        <div style={{ opacity: cardIn, transform: `translateY(${60 * (1 - cardIn)}px)` }}>
          <Mascot
            pose="wave"
            left={CARD.left + CARD.width - MASCOT_SIZE - 40}
            top={CARD.top - MASCOT_SIZE * 0.9}
            size={MASCOT_SIZE}
            style={{
              opacity: clamp01(mascotIn * 2),
              transformOrigin: "50% 90%",
              transform: `translateY(${(1 - mascotIn) * 60 - 46 * hop}px) scale(${mascotIn})`,
            }}
          />
          <Panel {...CARD} border={["#B98AF0", "#6A6A6A"]}>
            <SlideHeading top={62} centerX={CARD_CX} size={46}>
              YOU SHOWED UP TO
            </SlideHeading>
            <CenteredText
              centerX={CARD_CX}
              top={150}
              style={{
                fontFamily: DISPLAY_FONT,
                fontSize: 220,
                lineHeight: 1,
                transform: `translateX(-50%) scale(${countBump})`,
              }}
            >
              <OutlinedText
                fill={["#FFFFFF", "#999999"]}
                stroke={{ width: 8, colors: ["#753EFF", "#A77FFF"] }}
              >
                {String(shown)}
              </OutlinedText>
            </CenteredText>
            <SlideHeading top={440} centerX={CARD_CX} size={46}>
              {attended === 1 ? "DEVS EVENT THIS YEAR" : "DEVS EVENTS THIS YEAR"}
            </SlideHeading>
          </Panel>
        </div>

        {grid && (
          <div style={{ opacity: blocksK }}>
            <div
              style={{
                ...pixelLabel(30, COLORS.white),
                fontWeight: 700,
                position: "absolute",
                left: BLOCKS.left,
                top: BLOCKS.labelTop,
              }}
            >
              YOUR EVENTS
            </div>
            <div
              style={{
                ...pixelLabel(30, COLORS.white),
                fontWeight: 700,
                letterSpacing: "0.05em",
                position: "absolute",
                right: 1080 - BLOCKS.left - BLOCKS.width,
                top: BLOCKS.labelTop,
              }}
            >
              {lit} / {held}
            </div>
            {Array.from({ length: held }, (_, i) => {
              const row = Math.floor(i / grid.cols);
              const col = i % grid.cols;
              const on = i < lit && t >= BLOCKS_IN.start + i * blockStep;
              const pop =
                i < lit
                  ? Math.sin(Math.PI * progressBetween(t, BLOCKS_IN.start + i * blockStep, 220))
                  : 0;
              return (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: BLOCKS.left + col * (grid.w + grid.gap),
                    top: BLOCKS.top + row * (grid.h + grid.rowGap) - 10 * pop,
                    width: grid.w,
                    height: grid.h,
                    borderRadius: Math.min(8, grid.w / 5),
                    background: on ? "#FFFFFF" : "rgba(255,255,255,0.16)",
                    boxShadow: on
                      ? `inset 0 -${Math.round(grid.h * 0.22)}px 0 #C9C2D6, 0 0 ${14 * pop}px rgba(255,255,255,0.8)`
                      : undefined,
                  }}
                />
              );
            })}
          </div>
        )}

        <div style={{ opacity: tierK, transform: `translateY(${18 * (1 - tierK)}px)` }}>
          <SlideHeading top={tierTop} size={42}>
            {tier.line}
          </SlideHeading>
          <Blurb top={tierTop + 62} size={36} weight={600}>
            {tier.blurb}
          </Blurb>
        </div>
      </Layer>
    </PixelBackground>
  );
}

EventsAttendedSlide.preload = MASCOT_PRELOAD.filter((src) => src.includes("wave"));
