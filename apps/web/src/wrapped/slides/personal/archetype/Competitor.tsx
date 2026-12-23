import type { SlideProps } from "../../../engine/SlideRegistry";
import { Layer } from "../../../components/Placed";
import {
  Mascot,
  easeOutBack,
  easeOutCubic,
  pixelLabel,
  progressBetween,
} from "../../../components/kit";
import type { MascotPose } from "../../../components/kit";
import { COLORS, DISPLAY_FONT } from "../../../theme/fonts";
import {
  ArchetypeLayout,
  PixelGrid,
  PixelLabelAt,
  pulse,
  rise,
  seeded,
  useArchetypeClock,
} from "./shared";
import type { HeroProps, VariantTheme } from "./shared";

/**
 * COMPETITOR: an arcade victory screen. A blinking "PLAYER 1" HUD, a pixel
 * trophy that drops onto a first-place podium with a shine sweeping across
 * it, and the mascot doing a victory dance beside it.
 */

const THEME: VariantTheme = {
  accent: COLORS.orange,
  border: ["#E8954A", "#666666"],
  word: { face: ["#FFE29A", "#F2B65A", "#E8954A"], shadow: "#6E2E0C" },
};

const BEAT_MS = 480;
const DANCE_FROM_MS = 1500;

// 15x14 trophy. O outline, G gold, H highlight, D shade, S star.
const TROPHY = [
  "..OOOOOOOOOOO..",
  "..OHGGGGGGGDO..",
  "OOOHGGGSGGGDOOO",
  "O.OHGGSSSGGDO.O",
  "O.OHGGGSGGGDO.O",
  ".OOHGGGGGGGDOO.",
  "...OHGGGGGDO...",
  "....OGGGGDO....",
  ".....OGGDO.....",
  "......OGO......",
  "......OGO......",
  "....OOOOOOO....",
  "...OHGGGGGDO...",
  "...OOOOOOOOO...",
];
const TROPHY_PALETTE = { O: "#8A4A16", G: "#F2B65A", H: "#FFE8A8", D: "#D08A36", S: "#FFF6DA" };
const T_CELL = 22;
const TROPHY_W = 15 * T_CELL;
const TROPHY_H = 14 * T_CELL;

const PODIUM = { left: 190, top: 770, width: 380, height: 190 };
const TROPHY_LEFT = PODIUM.left + PODIUM.width / 2 - TROPHY_W / 2;
const TROPHY_TOP = PODIUM.top - TROPHY_H + 4;

const DANCER = { size: 340, centerX: 790, feetY: 960 };

const SHINE_PALETTE = { x: "rgba(255,250,230,0.75)" };
/** The trophy's gold cells inside a diagonal band at `k` (0..1 across), as a pixel overlay. */
function shineRows(k: number): string[] {
  const pos = -4 + k * 26;
  return TROPHY.map((row, r) =>
    [...row]
      .map((ch, c) => ("GHDS".includes(ch) && Math.abs(c + r * 0.6 - pos) < 1.5 ? "x" : "."))
      .join(""),
  );
}

function Trophy({ ms }: { ms: number }) {
  const drop = easeOutBack(progressBetween(ms, 500, 700));
  const bob = ms > 1400 ? 6 * Math.sin((2 * Math.PI * (ms - 1400)) / 1800) : 0;
  // A shine band sweeps across every 2.4s.
  const shine = ms > 1600 ? ((ms - 1600) % 2400) / 700 : -1;
  return (
    <div
      style={{
        position: "absolute",
        left: TROPHY_LEFT,
        top: TROPHY_TOP,
        width: TROPHY_W,
        height: TROPHY_H,
        transform: `translateY(${(1 - drop) * -700 + bob}px)`,
        opacity: Math.min(1, drop * 3),
      }}
    >
      <PixelGrid
        rows={TROPHY}
        palette={{ O: "#3A1806", G: "#3A1806", H: "#3A1806", D: "#3A1806", S: "#3A1806" }}
        cell={T_CELL}
        left={10}
        top={12}
        style={{ opacity: 0.45 }}
      />
      <PixelGrid rows={TROPHY} palette={TROPHY_PALETTE} cell={T_CELL} />
      {shine >= 0 && shine <= 1 && (
        <PixelGrid rows={shineRows(shine)} palette={SHINE_PALETTE} cell={T_CELL} />
      )}
    </div>
  );
}

function Podium({ ms }: { ms: number }) {
  const k = easeOutCubic(progressBetween(ms, 200, 500));
  return (
    <div
      style={{
        position: "absolute",
        ...PODIUM,
        transform: `translateY(${(1 - k) * 80}px)`,
        opacity: k,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: PODIUM.width,
          height: 34,
          background: "#FFC27A",
          borderRadius: "10px 10px 0 0",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 30,
          width: PODIUM.width,
          height: PODIUM.height - 30,
          background: "linear-gradient(to bottom, #E8954A, #B4581E)",
          boxShadow: "inset -18px 0 0 rgba(0,0,0,0.18), 0 16px 0 #5A2408",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: DISPLAY_FONT,
          fontWeight: 700,
          fontSize: 110,
          color: "#FFF1DC",
          textShadow: "0 8px 0 #7A3510",
        }}
      >
        1
      </div>
    </div>
  );
}

function VictoryDancer({ ms }: { ms: number }) {
  const enter = easeOutBack(progressBetween(ms, 900, 600));
  const since = Math.max(0, ms - DANCE_FROM_MS);
  const dancing = ms >= DANCE_FROM_MS;
  const beat = Math.floor(since / BEAT_MS);
  const frac = (since % BEAT_MS) / BEAT_MS;
  // Victory poses: the arm-up ones (0, 4) on every other beat.
  const pose = dancing ? [0, 2, 4, 1, 0, 3, 4, 2][beat % 8] : 1;
  const lift = dancing ? Math.sin(Math.PI * frac) * 22 : 0;
  const h = (434 / 423) * DANCER.size;
  return (
    <div
      style={{
        position: "absolute",
        left: DANCER.centerX - DANCER.size / 2,
        top: DANCER.feetY - h * 0.87,
        width: DANCER.size,
        height: h,
        transformOrigin: "50% 87%",
        transform: `translateX(${(1 - enter) * 400}px) translateY(${-lift}px)`,
        opacity: Math.min(1, enter * 2),
      }}
    >
      <Mascot pose={`dance-${pose}` as MascotPose} left={0} top={0} size={DANCER.size} />
    </div>
  );
}

/** Pixel sparks bursting from the trophy on the beat. */
function Sparks({ ms }: { ms: number }) {
  if (ms < DANCE_FROM_MS) return null;
  const since = ms - DANCE_FROM_MS;
  const burst = Math.floor(since / (BEAT_MS * 4));
  const k = (since % (BEAT_MS * 4)) / (BEAT_MS * 2);
  if (k > 1) return null;
  const cx = TROPHY_LEFT + TROPHY_W / 2;
  const cy = TROPHY_TOP + 90;
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + seeded(burst * 10 + i) * 0.5;
        const r = 60 + 190 * easeOutCubic(k);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: cx + Math.cos(a) * r - 7,
              top: cy + Math.sin(a) * r - 7,
              width: 14,
              height: 14,
              background: i % 2 ? COLORS.gold : COLORS.orange,
              opacity: 1 - k,
            }}
          />
        );
      })}
    </>
  );
}

function CompetitorHero({ data, ms }: HeroProps) {
  const comps = data.member.eventsByTeam.competitions;
  const hudK = easeOutCubic(progressBetween(ms, 100, 500));
  const blinkOn = ms < 1200 || Math.floor((ms - 1200) / 500) % 2 === 0;
  const scoreK = easeOutCubic(progressBetween(ms, 1200, 900));
  const score = String(Math.round(scoreK * comps * 1000)).padStart(6, "0");
  const flash = pulse(ms, 2100, 300);
  return (
    <Layer>
      <div
        style={{
          position: "absolute",
          left: 110,
          right: 110,
          top: 222,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          opacity: hudK,
        }}
      >
        <div>
          <div
            style={{
              ...pixelLabel(34, COLORS.orange),
              fontWeight: 700,
              opacity: blinkOn ? 1 : 0.15,
            }}
          >
            Player 1
          </div>
          <div style={{ ...pixelLabel(22, COLORS.mist), marginTop: 10 }}>Ready</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ ...pixelLabel(22, COLORS.mist) }}>Hi-score</div>
          <div
            style={{
              ...pixelLabel(34, COLORS.gold),
              fontWeight: 700,
              marginTop: 10,
              letterSpacing: "0.06em",
            }}
          >
            {score}
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 540 - 300,
          top: TROPHY_TOP - 40,
          width: 600,
          height: 480,
          borderRadius: "50%",
          background: "radial-gradient(closest-side, rgba(242,182,90,0.35), rgba(242,182,90,0))",
          opacity: easeOutCubic(progressBetween(ms, 900, 700)) * (0.8 + 0.2 * Math.sin(ms / 400)),
        }}
      />
      <Podium ms={ms} />
      <Trophy ms={ms} />
      <Sparks ms={ms} />
      <VictoryDancer ms={ms} />

      <Layer style={rise(ms, 1600, 500, 16)}>
        <PixelLabelAt
          top={1020}
          size={30}
          color={COLORS.orange}
          style={{ fontWeight: 700, transform: `translateX(-50%) scale(${1 + 0.08 * flash})` }}
        >
          {comps} {comps === 1 ? "comp" : "comps"} entered
        </PixelLabelAt>
      </Layer>
    </Layer>
  );
}

export function CompetitorVariant({ data, durationMs }: SlideProps) {
  const { ms, reduced } = useArchetypeClock(durationMs);
  return (
    <ArchetypeLayout
      archetype="competitor"
      data={data}
      durationMs={durationMs}
      theme={THEME}
      hero={<CompetitorHero data={data} ms={ms} reduced={reduced} />}
    />
  );
}
