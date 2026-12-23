import type { CSSProperties } from "react";
import { PixelBackground } from "../../components/PixelBackground";
import { OutlinedText } from "../../components/OutlinedText";
import { Layer } from "../../components/Placed";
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
import { formatCount, formatWrappedDate } from "../../../lib/wrappedFormat";
import type { WrappedData } from "../../../lib/wrappedTypes";
import { DISPLAY_FONT, COLORS } from "../../theme/fonts";

/**
 * "You've been a dev for 8 months": the membership length as a big outlined
 * number, the join date, and a Jan–Dec calendar of the period year whose
 * tiles flip purple from the join month up to now. The mascot peeks over the
 * card. Every frame is a pure function of the slide clock.
 */

// ---------- Layout (canvas px) ----------
const CARD = { left: 99, top: 330, width: 882, height: 1140 };
const CARD_CX = CARD.width / 2;
/** Card-relative content width the number + unit row must fit in. */
const ROW_MAX_W = 760;
const NUMBER_MAX = 300;
const UNIT_MAX = 70;
const GRID = { top: 600, cols: 4, tileW: 170, tileH: 140, gapX: 22, gapY: 22 };
const GRID_LEFT = (CARD.width - 10 - (GRID.cols * GRID.tileW + (GRID.cols - 1) * GRID.gapX)) / 2;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MASCOT_SIZE = 380;

// ---------- Timing (ms) ----------
const CARD_IN = { start: 0, dur: 650 };
const COUNT = { start: 350, dur: 1300 };
/** Every tile pops in (dim), then the member months flip to purple one by one. */
const TILE_POP = { start: 600, step: 45, dur: 260 };
const FLIP = { start: 1150, step: 110, dur: 320 };
const PEEK = { start: 900, dur: 650 };
const FOOTER_MS = 1900;
const EXIT_MS = 700;
const SETTLED_MS = 4000;

type TileState = "before" | "join" | "member" | "after";

const counted = (n: number, unit: string) => ({ value: n, unit: `${unit}${n === 1 ? "" : "S"}` });

/** The headline figure: days under a month, months under a year, else years (+ months). */
function membershipFigure(
  days: number,
  months: number,
): { value: number; unit: string; extra: string | null } {
  if (months < 1) return { ...counted(Math.max(0, days), "DAY"), extra: null };
  if (months < 12) return { ...counted(months, "MONTH"), extra: null };
  const rest = months % 12;
  return {
    ...counted(Math.floor(months / 12), "YEAR"),
    extra: rest > 0 ? `+ ${rest} MONTH${rest === 1 ? "" : "S"}` : null,
  };
}

/** UTC calendar parts of an ISO date/timestamp. */
function ymd(iso: string): { y: number; m: number } | null {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(d.getTime()) ? null : { y: d.getUTCFullYear(), m: d.getUTCMonth() };
}

/**
 * Each month of the period year. "Now" is the join date plus membershipDays
 * (the server's own clock), capped at the period's end, so the grid agrees with
 * the headline number and renders the same every time.
 */
function monthStates(data: WrappedData): TileState[] {
  const period = ymd(data.period.start);
  const joined = ymd(data.member.memberSince);
  const joinedMs = new Date(data.member.memberSince).getTime();
  const endMs = new Date(`${data.period.end}T23:59:59Z`).getTime();
  const nowMs = Math.min(
    joinedMs + data.member.membershipDays * 86_400_000,
    Number.isNaN(endMs) ? Infinity : endMs,
  );
  const now = Number.isNaN(nowMs) ? null : ymd(new Date(nowMs).toISOString());
  if (!period || !joined || !now) return MONTHS.map(() => "after");

  const year = period.y;
  // Joined before this year: every month is theirs; after it: none are.
  const joinIdx = joined.y < year ? -1 : joined.y > year ? 12 : joined.m;
  const nowIdx = now.y > year ? 11 : now.y < year ? -1 : now.m;
  return MONTHS.map((_, m) => {
    if (m < joinIdx) return "before";
    if (m === joinIdx) return "join";
    return m <= nowIdx ? "member" : "after";
  });
}

const TILE_LOOK: Record<TileState, { bg: string; label: string; edge: string; glow?: string }> = {
  before: { bg: COLORS.cardRaised, label: "#5E5A66", edge: "transparent" },
  after: { bg: COLORS.cardRaised, label: "#5E5A66", edge: "transparent" },
  member: { bg: "#7A52D8", label: "#FFFFFF", edge: "#5A35B3" },
  join: {
    bg: "#C896F2",
    label: "#3A1C6E",
    edge: "#9C6AD6",
    glow: "0 0 34px 6px rgba(200,150,242,0.55)",
  },
};

function Tile({
  index,
  state,
  t,
  flipOrder,
}: {
  index: number;
  state: TileState;
  t: number;
  flipOrder: number;
}) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  const pop = easeOutBack(progressBetween(t, TILE_POP.start + index * TILE_POP.step, TILE_POP.dur));
  // Lit tiles flip over (squash to a sliver, swap colour, open back up).
  const flip = flipOrder < 0 ? 0 : progressBetween(t, FLIP.start + flipOrder * FLIP.step, FLIP.dur);
  const lit = flipOrder >= 0 && flip >= 0.5;
  const look = TILE_LOOK[lit ? state : "after"];
  const scaleY = flipOrder < 0 ? 1 : Math.max(0.04, Math.abs(Math.cos(Math.PI * flip)));
  const style: CSSProperties = {
    position: "absolute",
    left: GRID_LEFT + col * (GRID.tileW + GRID.gapX),
    top: GRID.top + row * (GRID.tileH + GRID.gapY),
    width: GRID.tileW,
    height: GRID.tileH,
    borderRadius: 18,
    background: look.bg,
    boxShadow: `inset 0 6px 0 rgba(255,255,255,${lit ? 0.22 : 0.04}), inset 0 -10px 0 ${look.edge}${look.glow ? `, ${look.glow}` : ""}`,
    opacity: clamp01(pop * 1.5),
    transform: `scale(${0.6 + 0.4 * pop}) scaleY(${scaleY})`,
  };
  return (
    <div style={style}>
      <div
        data-wrapped-text
        style={{
          ...pixelLabel(26, look.label),
          fontWeight: 700,
          position: "absolute",
          left: 22,
          bottom: 20,
        }}
      >
        {MONTHS[index]}
      </div>
    </div>
  );
}

export function MemberForSlide({ data, durationMs }: SlideProps) {
  const elapsedMs = useSlideClock(durationMs);
  const reduced = prefersReducedMotion();
  const t = reduced ? SETTLED_MS : elapsedMs;

  const exitK = reduced ? 1 : clamp01((durationMs - elapsedMs) / EXIT_MS);
  const exitStyle: CSSProperties = {
    opacity: exitK,
    transform: `translateY(${-40 * (1 - exitK)}px)`,
  };

  const { membershipDays, membershipMonths, memberSince } = data.member;
  const figure = membershipFigure(membershipDays, membershipMonths);
  const shown = Math.round(figure.value * easeOutCubic(progressBetween(t, COUNT.start, COUNT.dur)));

  // Size the number + unit row to fit the card: the unit takes what it needs, the number the rest.
  const finalDigits = String(figure.value).length;
  const unitLen = Math.max(figure.unit.length, figure.extra ? figure.extra.length * 0.45 : 0);
  const unitSize = Math.min(UNIT_MAX, Math.floor(320 / (unitLen * 0.875)));
  const unitW = unitLen * unitSize * 0.875;
  const gap = 44;
  const numberSize = Math.min(
    NUMBER_MAX,
    Math.floor((ROW_MAX_W - unitW - gap) / (finalDigits * 0.9)),
  );
  const numberW = finalDigits * numberSize * 0.9;

  const states = monthStates(data);
  let order = 0;
  const flipOrders = states.map((s) => (s === "join" || s === "member" ? order++ : -1));

  const cardIn = easeOutCubic(progressBetween(t, CARD_IN.start, CARD_IN.dur));
  const peek = easeOutBack(progressBetween(t, PEEK.start, PEEK.dur));
  const sinceLanded = Math.max(0, t - PEEK.start - PEEK.dur);
  const bob = reduced ? 0 : 10 * Math.sin((2 * Math.PI * sinceLanded) / 1400);
  const tilt = reduced ? 0 : 3 * Math.sin((2 * Math.PI * sinceLanded) / 2100);
  const footerK = easeOutCubic(progressBetween(t, FOOTER_MS, 500));
  const joined = formatWrappedDate(memberSince);
  const days = Math.max(0, membershipDays);

  return (
    <PixelBackground durationMs={durationMs}>
      <Layer style={exitStyle}>
        {/* The mascot pops up from behind the card's top-right corner (drawn first, so the card covers its legs). */}
        <Mascot
          pose="wave"
          left={CARD.left + CARD.width - MASCOT_SIZE + 10}
          top={CARD.top - MASCOT_SIZE * 0.62}
          size={MASCOT_SIZE}
          style={{
            transformOrigin: "50% 100%",
            transform: `translateY(${(1 - peek) * MASCOT_SIZE * 0.7 - bob}px) rotate(${10 + tilt}deg)`,
            opacity: peek > 0 ? cardIn : 0,
          }}
        />

        <Panel
          {...CARD}
          border={["#B98AF0", "#6A6A6A"]}
          style={{ opacity: cardIn, transform: `translateY(${60 * (1 - cardIn)}px)` }}
        >
          <SlideHeading top={60} centerX={CARD_CX - 5} size={46}>
            YOU'VE BEEN A DEV FOR
          </SlideHeading>

          <div
            data-wrapped-text
            style={{
              position: "absolute",
              left: 0,
              top: 175,
              width: CARD.width - 10,
              height: 260,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap,
            }}
          >
            <div
              style={{
                width: numberW,
                textAlign: "center",
                fontFamily: DISPLAY_FONT,
                fontSize: numberSize,
                lineHeight: 1,
              }}
            >
              <OutlinedText
                fill={["#FFFFFF", "#999999"]}
                stroke={{ width: 8, colors: ["#753EFF", "#A77FFF"] }}
              >
                {String(shown)}
              </OutlinedText>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                paddingTop: numberSize * 0.25,
              }}
            >
              <div
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: 700,
                  fontSize: unitSize,
                  lineHeight: 1,
                  color: "#F4EEFF",
                  textShadow: `0 ${Math.round(unitSize * 0.08)}px 0 ${COLORS.purple}`,
                  whiteSpace: "nowrap",
                }}
              >
                {figure.unit}
              </div>
              {figure.extra && (
                <div
                  style={{
                    ...pixelLabel(Math.round(unitSize * 0.45), COLORS.lilac),
                    whiteSpace: "nowrap",
                  }}
                >
                  {figure.extra}
                </div>
              )}
            </div>
          </div>

          {joined && (
            <Blurb top={470} centerX={CARD_CX - 5} size={38} weight={600}>
              Joined {joined}
            </Blurb>
          )}

          {states.map((state, i) => (
            <Tile key={MONTHS[i]} index={i} state={state} t={t} flipOrder={flipOrders[i]} />
          ))}
        </Panel>

        <Blurb top={1560} size={42} weight={600}>
          <span
            style={{
              display: "inline-block",
              opacity: footerK,
              transform: `translateY(${16 * (1 - footerK)}px)`,
            }}
          >
            that's {formatCount(days)} {days === 1 ? "day" : "days"} of being one of us.
          </span>
        </Blurb>
      </Layer>
    </PixelBackground>
  );
}

MemberForSlide.preload = MASCOT_PRELOAD.filter((src) => src.includes("wave"));
