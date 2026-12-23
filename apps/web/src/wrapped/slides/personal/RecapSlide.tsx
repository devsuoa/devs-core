import type { CSSProperties, ReactNode } from "react";
import { PixelBackground } from "../../components/PixelBackground";
import { OutlinedText } from "../../components/OutlinedText";
import { ExportModeContext, useExportMode } from "../../components/exportMode";
import { Layer } from "../../components/Placed";
import {
  Blurb,
  CANVAS_CENTER_X,
  Mascot,
  MASCOT_PRELOAD,
  Panel,
  PixelWord,
  clamp01,
  easeOutBack,
  easeOutCubic,
  fitPixelWord,
  pixelLabel,
  prefersReducedMotion,
} from "../../components/kit";
import { useSlideClock } from "../../engine/Timeline";
import { useWrappedActions, type WrappedActions } from "../../engine/actions";
import type { SlideProps } from "../../engine/SlideRegistry";
import { ARCHETYPE_COPY } from "../../data/archetypeCopy";
import { WRAPPED_TEAMS, type WrappedData, type WrappedTeam } from "../../../lib/wrappedTypes";
import { BODY_FONT, COLORS, DISPLAY_FONT, TEXT_FONT } from "../../theme/fonts";

/**
 * The last slide: a shareable recap card (name, archetype, events, rank,
 * membership, favourite team) with Share / Replay buttons. It builds in and
 * then HOLDS — autoplay stops here, so there's no exit fade.
 *
 * The card is drawn by <RecapBody>, a pure function of `t` (seconds since the
 * slide started). The slide feeds it the slide clock; <RecapExport> feeds it
 * `SETTLED` so the PNG export is the finished frame immediately, with no
 * clock, no buttons and no actions context.
 */

const SETTLED = Number.POSITIVE_INFINITY;

const NUMBER_FILL = ["#FFFFFF", "#999999"] as const;
const NUMBER_STROKE = { width: 6, colors: ["#753EFF", "#A77FFF"] } as const;

// ---------- Layout (canvas px) ----------
const DEVS_TOP = 92;
const DEVS_SIZE = 150;
const WRAPPED_TOP = 262;
const CARD = { left: 72, top: 364, width: 936, height: 1020 } as const;
/** Card padding-box width (5px border each side). */
const CARD_INNER = CARD.width - 10;
const PAD = 46;
const AVATAR = { left: PAD, top: 50, size: 150 } as const;
const TILE_GAP = 24;
const TILE_TOP = 250;
const TILE_H = 300;
const TILE_W = (CARD_INNER - 2 * PAD - 2 * TILE_GAP) / 3;
const TEAM_TOP = TILE_TOP + TILE_H + TILE_GAP;
const TEAM_H = 300;
const DIVIDER_TOP = TEAM_TOP + TEAM_H + 44;
const BUTTONS_TOP = 1462;
const BUTTON_H = 128;
const BUTTON_W = 456;
const FOOTER_TOP = 1790;

// ---------- Timing (seconds) ----------
const T = {
  devs: 0,
  wrapped: 0.25,
  card: 0.5,
  avatar: 0.95,
  name: 1.1,
  tiles: [1.4, 1.6, 1.8, 2.05],
  countStart: 1.6,
  countDur: 1.6,
  divider: 2.4,
  buttons: 2.7,
  footer: 3.1,
} as const;

const lilacBorder = "rgba(185,138,240,0.35)";

/** 0..1 eased progress of a build-in step starting at `start` seconds. */
const step = (t: number, start: number, dur = 0.5) => easeOutCubic(clamp01((t - start) / dur));

function Appear({
  k,
  dy = 30,
  scale,
  children,
  style,
}: {
  k: number;
  dy?: number;
  scale?: boolean;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const s = scale ? 0.85 + 0.15 * k : 1;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: k,
        transform: `translateY(${(1 - k) * dy}px) scale(${s})`,
        pointerEvents: "none",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ---------- Derived copy ----------

function displayName(m: WrappedData["member"]): string {
  const name = [m.firstName, m.lastName]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" ");
  return name || "Member";
}

function memberFor(m: WrappedData["member"]): { value: number; unit: string } {
  const plural = (n: number, unit: string) => ({ value: n, unit: n === 1 ? unit : `${unit}s` });
  if (m.membershipMonths >= 24) return plural(Math.floor(m.membershipMonths / 12), "year");
  if (m.membershipMonths >= 1) return plural(m.membershipMonths, "month");
  return plural(Math.max(0, m.membershipDays), "day");
}

function favouriteTeam(data: WrappedData): { word: string; caption: string } {
  const { favouriteTeam: team, eventsByTeam, eventsAttended } = data.member;
  if (!team) return { word: "TBD", caption: "Come to an event to pick a team" };
  const key = team.trim().toLowerCase() as WrappedTeam;
  const n = WRAPPED_TEAMS.includes(key) ? eventsByTeam[key] : null;
  const caption =
    n === null
      ? "Your most-attended team"
      : `${n} of your ${eventsAttended} event${eventsAttended === 1 ? "" : "s"}`;
  return { word: team.toUpperCase(), caption };
}

// ---------- Pieces ----------

const tileLabel: CSSProperties = {
  position: "absolute",
  left: 30,
  top: 30,
  fontFamily: TEXT_FONT,
  fontWeight: 700,
  fontSize: 30,
  lineHeight: 1.2,
  color: "#E4DBF5",
  textTransform: "uppercase",
};

const tileCaption: CSSProperties = {
  position: "absolute",
  left: 30,
  right: 24,
  bottom: 30,
  fontFamily: BODY_FONT,
  fontWeight: 500,
  fontSize: 30,
  lineHeight: 1.2,
  color: COLORS.mist,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

function Tile({
  left,
  top,
  width,
  height,
  k,
  children,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  k: number;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width,
        height,
        borderRadius: 32,
        background: COLORS.cardRaised,
        border: `3px solid ${lilacBorder}`,
        opacity: clamp01(k * 1.5),
        transform: `translateY(${(1 - k) * 40}px) scale(${0.9 + 0.1 * easeOutBack(k)})`,
      }}
    >
      {children}
    </div>
  );
}

/** Big outlined pixel number, left-aligned in a tile. */
function TileNumber({ text, maxWidth }: { text: string; maxWidth: number }) {
  const size = Math.min(78, Math.floor((maxWidth - 12) / (Math.max(1, text.length) * 0.875)));
  return (
    <div
      style={{
        position: "absolute",
        left: 30,
        top: 160 - size / 2,
        fontFamily: DISPLAY_FONT,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1,
        whiteSpace: "nowrap",
      }}
    >
      <OutlinedText fill={NUMBER_FILL} stroke={NUMBER_STROKE}>
        {text}
      </OutlinedText>
    </div>
  );
}

function StatTile({
  index,
  label,
  value,
  caption,
  t,
}: {
  index: number;
  label: ReactNode;
  value: string;
  caption: string;
  t: number;
}) {
  return (
    <Tile
      left={PAD + index * (TILE_W + TILE_GAP)}
      top={TILE_TOP}
      width={TILE_W}
      height={TILE_H}
      k={step(t, T.tiles[index], 0.55)}
    >
      <div style={tileLabel}>{label}</div>
      <TileNumber text={value} maxWidth={TILE_W - 50} />
      <div style={tileCaption}>{caption}</div>
    </Tile>
  );
}

/** Mascot in a raised purple tile, waving in bursts (still once settled). */
function Avatar({ t }: { t: number }) {
  const k = step(t, T.avatar, 0.5);
  const waving = (from: number, to: number) =>
    t > from && t < to ? Math.sin(((t - from) / (to - from)) * Math.PI) : 0;
  const env = Number.isFinite(t) ? Math.max(waving(1.3, 4.3), waving(7.5, 10)) : 0;
  const angle = env > 0 ? env * 7 * Math.sin(t * Math.PI * 2 * 1.6) : 0;
  const bob = env > 0 ? env * Math.abs(Math.sin(t * Math.PI * 2 * 0.8)) * 6 : 0;
  const exporting = useExportMode();
  return (
    <>
      {exporting && (
        // Safari's PNG capture drops box-shadow: draw the tile's purple lip as a block behind it.
        <div
          style={{
            position: "absolute",
            left: AVATAR.left,
            top: AVATAR.top + 10,
            width: AVATAR.size,
            height: AVATAR.size,
            borderRadius: 32,
            background: "#4A2799",
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          left: AVATAR.left,
          top: AVATAR.top,
          width: AVATAR.size,
          height: AVATAR.size,
          borderRadius: 32,
          overflow: "hidden",
          background: "linear-gradient(to bottom, #9B6BFF, #6E3FDC)",
          boxShadow: "0 10px 0 #4A2799, 0 12px 24px rgba(0,0,0,0.35)",
          opacity: clamp01(k * 2),
          transform: `scale(${0.5 + 0.5 * easeOutBack(k)})`,
        }}
      >
        <Mascot
          pose="wave"
          left={-4}
          top={6 - bob}
          size={158}
          style={{ transformOrigin: "50% 90%", transform: `rotate(${angle}deg)` }}
        />
      </div>
    </>
  );
}

function Card({ data, t }: { data: WrappedData; t: number }) {
  const m = data.member;
  const cardK = step(t, T.card, 0.6);
  const nameK = step(t, T.name, 0.5);
  const count = easeOutCubic(clamp01((t - T.countStart) / T.countDur));
  const countTo = (n: number) => String(Math.round(n * count));
  const archetype = m.archetype ? ARCHETYPE_COPY[m.archetype].label : null;
  const since = new Date(m.memberSince).getUTCFullYear();
  const mf = memberFor(m);
  const fav = favouriteTeam(data);
  const teamTileW = CARD_INNER - 2 * PAD;
  const teamSize = fitPixelWord(fav.word, 82, teamTileW - 80);
  const dividerK = step(t, T.divider, 0.6);
  // Leave room for "MEMBER SINCE" on the right; shrink long names before truncating.
  const nameMaxW = CARD_INNER - (AVATAR.left + AVATAR.size + 36) - PAD - 250;
  const name = displayName(m);
  const nameSize = name.length > 18 ? 40 : name.length > 13 ? 46 : 54;

  return (
    <div
      data-wrapped-text
      style={{
        position: "absolute",
        inset: 0,
        opacity: clamp01(cardK * 1.4),
        transform: `translateY(${(1 - cardK) * 80}px) scale(${0.94 + 0.06 * cardK})`,
        transformOrigin: "50% 40%",
      }}
    >
      <Panel
        left={CARD.left}
        top={CARD.top}
        width={CARD.width}
        height={CARD.height}
        border={["#B98AF0", "#666666"]}
      >
        <Avatar t={t} />

        <Appear k={nameK} dy={20}>
          <div
            style={{
              position: "absolute",
              left: AVATAR.left + AVATAR.size + 36,
              top: 62 + (54 - nameSize) * 0.6,
              maxWidth: nameMaxW,
              fontFamily: BODY_FONT,
              fontWeight: 700,
              fontSize: nameSize,
              lineHeight: 1.15,
              color: COLORS.white,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {name}
          </div>
          {archetype && (
            <div
              style={{
                ...pixelLabel(28, COLORS.lilac),
                position: "absolute",
                left: AVATAR.left + AVATAR.size + 38,
                top: 146,
                fontWeight: 700,
              }}
            >
              {archetype}
            </div>
          )}
          <div
            style={{
              ...pixelLabel(26, "#D9CCF2"),
              position: "absolute",
              right: PAD + 4,
              top: 70,
              textAlign: "right",
              fontWeight: 700,
              letterSpacing: "0.06em",
              lineHeight: 1.3,
            }}
          >
            MEMBER
            <br />
            SINCE {since}
          </div>
        </Appear>

        <StatTile
          index={0}
          t={t}
          label={
            <>
              EVENTS
              <br />
              ATTENDED
            </>
          }
          value={countTo(m.eventsAttended)}
          caption={`of ${data.global.eventsHeld} held`}
        />
        <StatTile
          index={1}
          t={t}
          label="RANKING"
          value={m.rank === null ? "--" : `#${countTo(m.rank)}`}
          caption={m.topPercent === null ? "unranked" : `top ${m.topPercent}%`}
        />
        <StatTile
          index={2}
          t={t}
          label={
            <>
              MEMBER
              <br />
              FOR
            </>
          }
          value={countTo(mf.value)}
          caption={mf.unit}
        />

        <Tile
          left={PAD}
          top={TEAM_TOP}
          width={teamTileW}
          height={TEAM_H}
          k={step(t, T.tiles[3], 0.55)}
        >
          <div style={tileLabel}>FAVOURITE TEAM</div>
          <PixelWord
            top={158 - teamSize * 0.55}
            size={teamSize}
            depth={Math.round(teamSize * 0.09)}
            style={{ left: 30, transform: "none" }}
          >
            {fav.word}
          </PixelWord>
          <div style={tileCaption}>{fav.caption}</div>
        </Tile>

        <div
          style={{
            position: "absolute",
            left: PAD,
            top: DIVIDER_TOP,
            width: (CARD_INNER - 2 * PAD) * dividerK,
            borderTop: "3px dashed rgba(201,190,221,0.35)",
          }}
        />
        <div
          style={{
            ...pixelLabel(28, "#A79FB8"),
            position: "absolute",
            left: PAD,
            top: DIVIDER_TOP + 38,
            opacity: dividerK,
            fontWeight: 700,
          }}
        >
          DEVSUOA.COM/WRAPPED
        </div>
      </Panel>
    </div>
  );
}

function RecapButton({
  left,
  label,
  variant,
  onClick,
  disabled,
}: {
  left: number;
  label: string;
  variant: "solid" | "outline";
  onClick?: () => void;
  disabled: boolean;
}) {
  const solid = variant === "solid";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        position: "absolute",
        left,
        top: 0,
        width: BUTTON_W,
        height: BUTTON_H,
        pointerEvents: "auto",
        cursor: disabled ? "default" : "pointer",
        borderRadius: 28,
        border: solid ? "4px solid #D8C4FF" : "5px solid #EDE4FF",
        background: solid ? COLORS.white : "rgba(74,38,140,0.9)",
        boxShadow: "0 0 28px rgba(185,138,240,0.55)",
        opacity: disabled ? 0.55 : 1,
        ...pixelLabel(38, solid ? "#4B22B5" : COLORS.white),
        fontWeight: 700,
        letterSpacing: "0.3em",
        paddingLeft: "0.3em",
      }}
    >
      {label}
    </button>
  );
}

function Buttons({ actions, t }: { actions: WrappedActions | null; t: number }) {
  const k = step(t, T.buttons, 0.5);
  const sharing = actions?.sharing ?? false;
  return (
    <Layer style={{ opacity: k, transform: `translateY(${(1 - k) * 40}px)` }}>
      <div
        data-wrapped-text
        style={{ position: "absolute", left: 0, top: BUTTONS_TOP, width: 1080, height: BUTTON_H }}
      >
        <RecapButton
          left={CANVAS_CENTER_X - BUTTON_W - 15}
          label={sharing ? "SAVING..." : "SHARE"}
          variant="solid"
          onClick={actions?.onShare}
          disabled={!actions || sharing || k < 1}
        />
        <RecapButton
          left={CANVAS_CENTER_X + 15}
          label="REPLAY"
          variant="outline"
          onClick={actions?.onReplay}
          disabled={!actions || k < 1}
        />
      </div>
      {actions?.shareError && (
        <Blurb top={BUTTONS_TOP + BUTTON_H + 28} size={30} color={COLORS.pink}>
          {actions.shareError}
        </Blurb>
      )}
    </Layer>
  );
}

/**
 * The whole recap at time `t` (seconds). `t = SETTLED` is the finished frame.
 * With `actions === undefined` (the export) the buttons are left out and the
 * footer line takes their place.
 */
function RecapBody({
  data,
  t,
  actions,
}: {
  data: WrappedData;
  t: number;
  actions?: WrappedActions | null;
}) {
  const withButtons = actions !== undefined;
  const nextYear = Number(data.period.end.slice(0, 4)) + 1;
  const devsK = clamp01((t - T.devs) / 0.55);
  const wrappedK = step(t, T.wrapped, 0.5);
  const wrappedText = `WRAPPED ${data.period.label}`.toUpperCase();
  const wrappedSize = fitPixelWord(wrappedText, 64, 900);

  return (
    <>
      <PixelWord
        top={DEVS_TOP}
        size={DEVS_SIZE}
        depth={14}
        style={{
          opacity: clamp01(devsK * 2),
          transform: `translateX(-50%) scale(${0.3 + 0.7 * easeOutBack(devsK)})`,
        }}
      >
        DEVS
      </PixelWord>
      <Appear k={wrappedK} dy={24}>
        <PixelWord
          top={WRAPPED_TOP}
          size={wrappedSize}
          depth={6}
          style={{ letterSpacing: "0.04em" }}
        >
          {wrappedText}
        </PixelWord>
      </Appear>

      <Card data={data} t={t} />

      {withButtons && <Buttons actions={actions} t={t} />}

      <Appear k={step(t, T.footer, 0.6)} dy={20}>
        <Blurb
          top={withButtons ? FOOTER_TOP : BUTTONS_TOP + 30}
          size={withButtons ? 40 : 48}
          weight={600}
        >
          See you in {nextYear}!
        </Blurb>
      </Appear>
    </>
  );
}

export function RecapSlide({ data, durationMs }: SlideProps) {
  const elapsedMs = useSlideClock(durationMs);
  const actions = useWrappedActions();
  const t = prefersReducedMotion() ? SETTLED : elapsedMs / 1000;
  return (
    <PixelBackground durationMs={durationMs}>
      <RecapBody data={data} t={t} actions={actions} />
    </PixelBackground>
  );
}

RecapSlide.preload = MASCOT_PRELOAD.filter((src) => src.includes("wave"));

/**
 * Static copy of the recap for the PNG export: the finished, settled frame
 * (no animation, no Share/Replay buttons), drawn on the 1080x1920 canvas.
 */
export function RecapExport({ data }: { data: SlideProps["data"] }) {
  return (
    <ExportModeContext.Provider value={true}>
      <PixelBackground durationMs={1}>
        <RecapBody data={data} t={SETTLED} />
      </PixelBackground>
    </ExportModeContext.Provider>
  );
}
