import type { SlideProps } from "../../../engine/SlideRegistry";
import { Layer } from "../../../components/Placed";
import { easeOutBack, easeOutCubic, pixelLabel, progressBetween } from "../../../components/kit";
import { COLORS } from "../../../theme/fonts";
import { ArchetypeLayout, PixelGrid, pulse, rise, useArchetypeClock } from "./shared";
import type { HeroProps, VariantTheme } from "./shared";

/**
 * DEVS STAR: a legendary pixel star with a face, rotating light rays and
 * twinkling sparkles, over a segmented "events attended" progress bar.
 */

const THEME: VariantTheme = {
  accent: COLORS.gold,
  border: ["#F2B65A", "#666666"],
  word: { face: ["#FFE7A8", "#F2B65A", "#D98A2E"], shadow: "#6B3510" },
};

// 17x17 star. O outline, Y fill, H highlight, M mouth. Eyes are drawn on top so they can blink.
const STAR = [
  "........O........",
  ".......OYO.......",
  ".......OHO.......",
  "......OYHYO......",
  "......OYYYO......",
  "OOOOOOYYYYYOOOOOO",
  "OYYYYYYYYYYYYYYYO",
  ".OHHYYYYYYYYYYYO.",
  "..OYYYYYYYYYYYO..",
  "...OYYYYYYYYYO...",
  "....OYYMMMYYO....",
  "....OYYYYYYYO....",
  "...OYYYYYYYYYO...",
  "...OYYYYOYYYYO...",
  "..OYYYYO.OYYYYO..",
  "..OYYYO...OYYYO..",
  "..OOOO.....OOOO..",
];
const STAR_PALETTE = { O: "#B8692E", Y: "#F2B65A", H: "#FFF1C9", M: "#C27A30" };
const STAR_SHADOW = Object.fromEntries(Object.keys(STAR_PALETTE).map((k) => [k, "#5A2C0E"]));
const CELL = 29;
const STAR_W = 17 * CELL;
const STAR_LEFT = 540 - STAR_W / 2;
const STAR_TOP = 290;
const STAR_CENTER_Y = STAR_TOP + 8.5 * CELL;

const SPARKLES = [
  { x: 200, y: 400, size: 6, phase: 0 },
  { x: 840, y: 330, size: 5, phase: 0.6 },
  { x: 880, y: 640, size: 6, phase: 1.3 },
  { x: 170, y: 760, size: 4, phase: 1.9 },
  { x: 760, y: 820, size: 4, phase: 0.9 },
];

function Sparkle({ x, y, size, k }: { x: number; y: number; size: number; k: number }) {
  // A pixel plus: 3 cells long each way.
  const c = size;
  return (
    <svg
      width={c * 5}
      height={c * 5}
      viewBox="0 0 5 5"
      shapeRendering="crispEdges"
      style={{
        position: "absolute",
        left: x - (c * 5) / 2,
        top: y - (c * 5) / 2,
        opacity: k,
        transform: `scale(${0.6 + 0.4 * k})`,
      }}
    >
      <rect x={2} y={0} width={1} height={5} fill={COLORS.gold} />
      <rect x={0} y={2} width={5} height={1} fill={COLORS.gold} />
      <rect x={2} y={2} width={1} height={1} fill="#FFF6DA" />
    </svg>
  );
}

function Rays({ ms }: { ms: number }) {
  const n = 18;
  const r = 820;
  const wedges = Array.from({ length: n }, (_, i) => {
    const a0 = ((i * 360) / n - 4) * (Math.PI / 180);
    const a1 = ((i * 360) / n + 4) * (Math.PI / 180);
    return `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} L${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
  }).join(" ");
  const k = easeOutCubic(progressBetween(ms, 400, 1200));
  return (
    <svg
      width={1640}
      height={1640}
      viewBox="-820 -820 1640 1640"
      style={{ position: "absolute", left: 540 - 820, top: STAR_CENTER_Y - 820, opacity: k }}
    >
      <defs>
        <radialGradient id="arch-star-rays" r="0.5">
          <stop offset="0" stopColor="#FFD98A" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#F2B65A" stopOpacity="0.12" />
          <stop offset="1" stopColor="#F2B65A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="arch-star-glow" r="0.5">
          <stop offset="0" stopColor="#FFE3A0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFE3A0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={wedges} fill="url(#arch-star-rays)" transform={`rotate(${(ms / 1000) * 9})`} />
      <circle r={360} fill="url(#arch-star-glow)" />
    </svg>
  );
}

function DevsStarHero({ data, ms }: HeroProps) {
  const { eventsAttended } = data.member;
  const held = data.global.trackableEvents;
  const pct = held > 0 ? Math.min(100, Math.round((eventsAttended / held) * 100)) : 100;

  // Star pops in, then floats; it blinks every ~2.8s.
  const pop = easeOutBack(progressBetween(ms, 300, 800));
  const float = Math.sin((2 * Math.PI * Math.max(0, ms - 1100)) / 2400) * 12;
  const blink = (ms - 2600) % 2800 < 140 && ms > 2600;

  // Progress bar: one segment per event held (capped), filling in sequence.
  const segments = held > 0 ? Math.min(held, 30) : 20;
  const filled = Math.round((pct / 100) * segments);
  const barK = progressBetween(ms, 1500, 1100);
  const lit = Math.floor(barK * filled + 1e-6);
  const countAttended = Math.round(easeOutCubic(barK) * eventsAttended);
  const countPct = Math.round(easeOutCubic(barK) * pct);
  const BAR = { left: 140, width: 800, top: 940 };
  const gap = 6;
  const segW = (BAR.width - gap * (segments - 1)) / segments;

  // LEGENDARY tag drops in, tilted.
  const tagK = easeOutBack(progressBetween(ms, 900, 600));

  return (
    <Layer>
      <Rays ms={ms} />
      {SPARKLES.map((s, i) => {
        const k =
          ms < 1200
            ? 0
            : 0.25 + 0.75 * Math.abs(Math.sin(((ms - 1200) / 1000) * 1.7 + s.phase * 2));
        return <Sparkle key={i} x={s.x} y={s.y} size={s.size} k={k} />;
      })}

      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1080,
          height: 1920,
          transformOrigin: `540px ${STAR_CENTER_Y}px`,
          transform: `translateY(${float}px) scale(${pop}) rotate(${(1 - pop) * -40}deg)`,
          opacity: Math.min(1, pop * 2),
        }}
      >
        <PixelGrid
          rows={STAR}
          palette={STAR_SHADOW}
          cell={CELL}
          left={STAR_LEFT + 14}
          top={STAR_TOP + 18}
          style={{ opacity: 0.55 }}
        />
        <PixelGrid rows={STAR} palette={STAR_PALETTE} cell={CELL} left={STAR_LEFT} top={STAR_TOP} />
        {[6, 10].map((col) => (
          <div
            key={col}
            style={{
              position: "absolute",
              left: STAR_LEFT + col * CELL,
              top: STAR_TOP + (blink ? 9 : 8) * CELL + (blink ? CELL * 0.4 : 0),
              width: CELL,
              height: blink ? CELL * 0.4 : CELL * 2,
              background: COLORS.deepPurple,
            }}
          />
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          left: 540,
          top: 196,
          transform: `translateX(-50%) translateY(${(1 - tagK) * -40}px) rotate(-3deg) scale(${0.5 + 0.5 * tagK})`,
          opacity: Math.min(1, tagK * 1.5),
          padding: "10px 30px 8px",
          background: "linear-gradient(to bottom, #FFD27A, #E9A84A)",
          border: "4px solid #8A4A16",
          borderRadius: 14,
          boxShadow: "0 8px 0 #8A4A16",
          ...pixelLabel(30, "#3A1A06"),
          fontWeight: 700,
        }}
      >
        Legendary
      </div>

      <Layer style={rise(ms, 1300, 500, 20)}>
        <div
          style={{
            position: "absolute",
            left: BAR.left,
            top: BAR.top - 56,
            width: BAR.width,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span style={{ ...pixelLabel(32, COLORS.gold), fontWeight: 700 }}>
            {held > 0 ? `${countAttended} / ${held} events` : `${countAttended} events`}
          </span>
          <span style={{ ...pixelLabel(32, COLORS.white), fontWeight: 700 }}>{countPct}%</span>
        </div>
        {Array.from({ length: segments }, (_, i) => {
          const on = i < lit;
          const flash = on ? pulse(ms, 1500 + (i / Math.max(1, filled)) * 1100, 220) : 0;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: BAR.left + i * (segW + gap),
                top: BAR.top,
                width: segW,
                height: 28,
                borderRadius: 5,
                background: on ? (flash > 0.3 ? "#FFF1C9" : COLORS.gold) : "#3A2A5E",
                boxShadow: on ? "inset 0 -6px 0 #C07A2E" : "inset 0 -6px 0 #2A1D47",
                transform: `translateY(${-6 * flash}px)`,
              }}
            />
          );
        })}
      </Layer>
    </Layer>
  );
}

export function DevsStarVariant({ data, durationMs }: SlideProps) {
  const { ms, reduced } = useArchetypeClock(durationMs);
  return (
    <ArchetypeLayout
      archetype="devs-star"
      data={data}
      durationMs={durationMs}
      theme={THEME}
      hero={<DevsStarHero data={data} ms={ms} reduced={reduced} />}
    />
  );
}
