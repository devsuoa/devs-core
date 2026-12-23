import type { CSSProperties } from "react";
import { PixelBackground } from "../../components/PixelBackground";
import { CenteredText, Layer } from "../../components/Placed";
import { useSlideClock } from "../../engine/Timeline";
import type { SlideProps } from "../../engine/SlideRegistry";
import {
  Blurb,
  MASCOT_PRELOAD,
  Mascot,
  PixelWord,
  SlideHeading,
  clamp01,
  easeOutBack,
  easeOutCubic,
  fitPixelWord,
  pixelLabel,
  prefersReducedMotion,
  progressBetween,
} from "../../components/kit";
import { COLORS } from "../../theme/fonts";

/**
 * "Okay, enough about us" pivot into the personal slides: an overhead light
 * flickers on, its spotlight finds the mascot as she drops onto the stage and
 * waves, then "LET'S TALK / ABOUT YOU" stamps in. Every frame is a pure
 * function of the slide clock.
 */

// ---------- Layout (canvas px) ----------
const CX = 540;
/** Where the cone starts (the top edge, from an off-screen light), and where it hits the floor. */
const BEAM_TOP = 0;
const FLOOR_Y = 1075;
const BEAM_TOP_HALF = 46;
const BEAM_FLOOR_HALF = 260;
const MASCOT_SIZE = 560;
/** wave.png's feet sit ~89% of the way down its square box. */
const MASCOT_TOP = FLOOR_Y - MASCOT_SIZE * 0.89;
const LINE_1 = "LET'S TALK";
const LINE_2 = "ABOUT YOU";
const WORD_SIZE = fitPixelWord(LINE_1, 108, 960);

// ---------- Timing (ms) ----------
/** Light flicker: [start, end) windows when the beam is on before it settles. */
const FLICKER_ON: Array<[number, number]> = [
  [180, 260],
  [340, 380],
  [470, 560],
];
const BEAM_STEADY_MS = 650;
const MASCOT_DROP = { start: 450, dur: 520 };
const STAMP_1 = 1000;
const STAMP_2 = 1220;
const STAMP_DUR = 320;
const BLURB_MS = 1500;
const TAP_MS = 1850;
const BLINK_PERIOD_MS = 900;
const EXIT_MS = 700;
/** Reduced motion: everything in its settled state. */
const SETTLED_MS = 2600;

function beamPower(t: number): number {
  if (t >= BEAM_STEADY_MS) return 1;
  return FLICKER_ON.some(([a, b]) => t >= a && t < b) ? 0.75 : 0.08;
}

/** A word stamping in: drops from oversized, overshoots slightly, settles. */
function stampStyle(t: number, start: number): CSSProperties {
  const p = progressBetween(t, start, STAMP_DUR);
  if (p <= 0) return { opacity: 0 };
  const scale = 1 + 0.7 * (1 - easeOutBack(p));
  return { opacity: clamp01(p * 3), transform: `translateX(-50%) scale(${scale})` };
}

function Spotlight({ power }: { power: number }) {
  const left = CX - BEAM_FLOOR_HALF;
  const width = BEAM_FLOOR_HALF * 2;
  const tip = BEAM_FLOOR_HALF - BEAM_TOP_HALF;
  return (
    <svg
      width={width}
      height={1920 - BEAM_TOP}
      viewBox={`0 0 ${width} ${1920 - BEAM_TOP}`}
      style={{
        position: "absolute",
        left,
        top: BEAM_TOP,
        opacity: power,
        pointerEvents: "none",
        mixBlendMode: "screen",
      }}
    >
      <defs>
        <linearGradient id="aby-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E9DDFF" stopOpacity="0.85" />
          <stop
            offset={(FLOOR_Y - BEAM_TOP) / (1920 - BEAM_TOP)}
            stopColor="#B98AF0"
            stopOpacity="0.32"
          />
          <stop offset="1" stopColor="#B98AF0" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="aby-pool" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#D6C2FF" stopOpacity="0.35" />
          <stop offset="1" stopColor="#B98AF0" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Cone down to the floor, then a fainter spill past it. */}
      <polygon
        points={`${tip},0 ${width - tip},0 ${width},${FLOOR_Y - BEAM_TOP} ${width + 40},${1920 - BEAM_TOP} ${-40},${1920 - BEAM_TOP} 0,${FLOOR_Y - BEAM_TOP}`}
        fill="url(#aby-beam)"
      />
      {/* Pool of light on the floor. */}
      <ellipse
        cx={width / 2}
        cy={FLOOR_Y - BEAM_TOP}
        rx={width / 2 + 30}
        ry={46}
        fill="url(#aby-pool)"
      />
    </svg>
  );
}

export function AboutYouSlide({ data, durationMs }: SlideProps) {
  const elapsedMs = useSlideClock(durationMs);
  const reduced = prefersReducedMotion();
  const t = reduced ? SETTLED_MS : elapsedMs;

  const exitK = reduced ? 1 : clamp01((durationMs - elapsedMs) / EXIT_MS);
  const exitStyle: CSSProperties = {
    opacity: exitK,
    transform: `translateY(${-40 * (1 - exitK)}px)`,
  };

  const power = beamPower(t);

  // Mascot: falls into the spotlight, squashes on landing, then sways and waves.
  const drop = progressBetween(t, MASCOT_DROP.start, MASCOT_DROP.dur);
  const fallY = -900 * (1 - drop) ** 2;
  const sinceLand = t - (MASCOT_DROP.start + MASCOT_DROP.dur);
  const squash =
    sinceLand >= 0 && sinceLand < 260 ? 0.12 * Math.sin((Math.PI * sinceLand) / 260) : 0;
  const settled = Math.max(0, sinceLand - 260);
  const sway = reduced
    ? 0
    : 4 * Math.sin((2 * Math.PI * settled) / 700) * Math.min(1, settled / 300);
  const bob = reduced ? 0 : 8 * Math.abs(Math.sin((Math.PI * settled) / 700));
  const glow = drop >= 1 ? 1 : 0.35 * drop;

  const headingK = easeOutCubic(progressBetween(t, 120, 450));
  const blurbK = easeOutCubic(progressBetween(t, BLURB_MS, 450));
  const tapOn =
    t >= TAP_MS && (reduced || Math.floor((t - TAP_MS) / (BLINK_PERIOD_MS / 2)) % 2 === 0);

  const name = data.member.firstName?.trim();
  const blurb = name ? `${name}, here's your year in DEVS.` : "Here's your year in DEVS.";

  return (
    <PixelBackground durationMs={durationMs}>
      <Layer style={exitStyle}>
        <Spotlight power={power} />

        <SlideHeading top={262} size={50}>
          <span
            style={{
              display: "inline-block",
              opacity: headingK,
              transform: `translateY(${20 * (1 - headingK)}px)`,
            }}
          >
            OKAY, ENOUGH ABOUT US.
          </span>
        </SlideHeading>

        {/* Glow on the floor under the mascot, brightest once she's landed. */}
        <div
          style={{
            position: "absolute",
            left: CX - 230,
            top: FLOOR_Y - 34,
            width: 460,
            height: 68,
            borderRadius: "50%",
            background:
              "radial-gradient(closest-side, rgba(255,255,255,0.7), rgba(201,190,221,0.25) 60%, transparent)",
            opacity: glow * power,
            transform: `scaleX(${1 + 0.15 * squash * 4})`,
          }}
        />
        <Mascot
          pose="wave"
          left={CX - MASCOT_SIZE / 2}
          top={MASCOT_TOP}
          size={MASCOT_SIZE}
          style={{
            opacity: drop > 0 ? 1 : 0,
            transformOrigin: "50% 89%",
            transform: `translateY(${fallY - bob}px) rotate(${sway}deg) scale(${1 + squash}, ${1 - squash})`,
          }}
        />

        <PixelWord top={1226} size={WORD_SIZE} style={stampStyle(t, STAMP_1)}>
          {LINE_1}
        </PixelWord>
        <PixelWord top={1226 + WORD_SIZE * 1.22} size={WORD_SIZE} style={stampStyle(t, STAMP_2)}>
          {LINE_2}
        </PixelWord>

        <Blurb top={1590} size={42} weight={600}>
          <span
            style={{
              display: "inline-block",
              opacity: blurbK,
              transform: `translateY(${16 * (1 - blurbK)}px)`,
            }}
          >
            {blurb}
          </span>
        </Blurb>

        <CenteredText
          centerX={CX}
          top={1790}
          style={{ ...pixelLabel(30, COLORS.mist), opacity: t < TAP_MS ? 0 : tapOn ? 0.75 : 0.15 }}
        >
          TAP TO CONTINUE
        </CenteredText>
      </Layer>
    </PixelBackground>
  );
}

AboutYouSlide.preload = MASCOT_PRELOAD.filter((src) => src.includes("wave"));
