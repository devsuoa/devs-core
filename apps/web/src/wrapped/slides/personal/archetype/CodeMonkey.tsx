import type { SlideProps } from "../../../engine/SlideRegistry";
import { Layer } from "../../../components/Placed";
import { easeOutBack, easeOutCubic, progressBetween } from "../../../components/kit";
import { COLORS, DISPLAY_FONT, MONO_FONT } from "../../../theme/fonts";
import { ArchetypeLayout, PixelGrid, PixelLabelAt, pulse, rise, useArchetypeClock } from "./shared";
import type { HeroProps, VariantTheme } from "./shared";

/**
 * CODE MONKEY: a pixel monkey in green headphones nodding to the beat,
 * code snippets typing themselves out around it, and "C O D E !" keycaps
 * pressed one after another (the last one lights up green).
 */

const THEME: VariantTheme = {
  accent: COLORS.green,
  border: ["#9BE29B", "#666666"],
  word: { face: ["#F2FFF2", "#B8F0B8"], shadow: "#2F7A3A" },
};

const BEAT_MS = 520;

// 14x13 monkey head. B fur, F face, D nose, M mouth. Eyes drawn on top (they blink).
const MONKEY = [
  "....BBBBBB....",
  "...BBBBBBBB...",
  "..BBFFBBFFBB..",
  ".BBFFFFFFFFBB.",
  "BFBFFFFFFFFBFB",
  "BFBFFFFFFFFBFB",
  ".BBFFFFFFFFBB.",
  "..BFFFDDFFFB..",
  "..BFFFFFFFFB..",
  "..BFMMMMMMFB..",
  "..BFFFMMFFFB..",
  "...BFFFFFFB...",
  "....BBBBBB....",
];
const MONKEY_PALETTE = { B: "#7A4A26", F: "#E6BE8A", D: "#5A3418", M: "#6B3A1C" };
const MONKEY_SHADOW = Object.fromEntries(Object.keys(MONKEY_PALETTE).map((k) => [k, "#1A0E2E"]));
const CELL = 28;
const HEAD = { w: 14 * CELL, h: 13 * CELL, left: 540 - 7 * CELL, top: 262 };

// Banana: Y yellow, O outline/tips.
const BANANA = ["....OO", "....YO", "...YYO", "..YYY.", "YYYY..", "OYY..."];
const BANANA_PALETTE = { Y: "#F2D45A", O: "#9A6A1A" };

const SNIPPETS = [
  { text: 'git commit -m "fix"', left: 40, top: 236, start: 600 },
  { text: "npm run dev", left: 790, top: 330, start: 1100 },
  { text: "const bananas = {n};", left: 50, top: 640, start: 1500 },
  { text: "git push --force", left: 720, top: 600, start: 2000 },
];

const KEYS = ["C", "O", "D", "E", "!"];
const KEY = { size: 120, gap: 22, top: 760 };
const KEYS_FROM_MS = 1300;
const KEY_STEP_MS = 260;

function Headphones({ ms }: { ms: number }) {
  const k = easeOutBack(progressBetween(ms, 700, 500));
  const cup = (side: -1 | 1) => (
    <div
      style={{
        position: "absolute",
        left: side < 0 ? -34 : HEAD.w - 50,
        top: 4.2 * CELL,
        width: 84,
        height: 112,
        borderRadius: 18,
        background: COLORS.green,
        boxShadow: "inset 0 -14px 0 #5DB86A, 0 8px 0 #1A0E2E",
        transform: `scale(${k})`,
      }}
    />
  );
  return (
    <>
      <svg
        width={HEAD.w + 40}
        height={HEAD.h}
        style={{
          position: "absolute",
          left: -20,
          top: -24,
          overflow: "visible",
          opacity: Math.min(1, k * 2),
        }}
      >
        <path
          d={`M 22 ${4.6 * CELL + 24} C 22 -30, ${HEAD.w + 18} -30, ${HEAD.w + 18} ${4.6 * CELL + 24}`}
          fill="none"
          stroke="#2D2A33"
          strokeWidth={22}
          strokeLinecap="square"
        />
      </svg>
      {cup(-1)}
      {cup(1)}
    </>
  );
}

function MonkeyHead({ ms }: { ms: number }) {
  const enter = easeOutBack(progressBetween(ms, 200, 700));
  const beat = Math.max(0, ms - 1000) / BEAT_MS;
  const nod = ms > 1000 ? Math.abs(Math.sin(Math.PI * beat)) : 0;
  const tilt = ms > 1000 ? 4 * Math.sin(Math.PI * beat * 0.5) : 0;
  const blink = ms > 2000 && (ms - 2000) % 3100 < 150;
  return (
    <div
      style={{
        position: "absolute",
        left: HEAD.left,
        top: HEAD.top,
        width: HEAD.w,
        height: HEAD.h,
        transformOrigin: "50% 90%",
        transform: `translateY(${(1 - enter) * -500 + nod * 14}px) rotate(${tilt}deg)`,
        opacity: Math.min(1, enter * 3),
      }}
    >
      <PixelGrid
        rows={MONKEY}
        palette={MONKEY_SHADOW}
        cell={CELL}
        left={12}
        top={16}
        style={{ opacity: 0.6 }}
      />
      <PixelGrid rows={MONKEY} palette={MONKEY_PALETTE} cell={CELL} />
      {[4, 8].map((col) => (
        <div
          key={col}
          style={{
            position: "absolute",
            left: col * CELL,
            top: blink ? 5.2 * CELL : 4 * CELL,
            width: CELL * 2,
            height: blink ? CELL * 0.5 : CELL * 2,
            background: "#1A1020",
          }}
        />
      ))}
      <Headphones ms={ms} />
    </div>
  );
}

function Keycap({ ch, i, ms }: { ch: string; i: number; ms: number }) {
  const total = KEYS.length * (KEY.size + KEY.gap) - KEY.gap;
  const left = 540 - total / 2 + i * (KEY.size + KEY.gap);
  const stagger = i % 2 ? -18 : 0;
  const enter = easeOutBack(progressBetween(ms, 800 + i * 70, 450));
  const pressAt = KEYS_FROM_MS + i * KEY_STEP_MS;
  // Pressed in sequence, and again every 8 beats.
  const press = ms >= pressAt ? pulse((ms - pressAt) % (BEAT_MS * 8), 0, 220) : 0;
  const last = i === KEYS.length - 1;
  const lit = last && ms >= pressAt;
  const face = lit ? COLORS.green : "#2E2B38";
  const side = lit ? "#4FA65C" : "#15131C";
  const depth = 14 - 10 * press;
  return (
    <div
      style={{
        position: "absolute",
        left,
        top: KEY.top + stagger + (14 - depth),
        width: KEY.size,
        height: KEY.size,
        borderRadius: 18,
        background: face,
        border: `4px solid ${lit ? "#C8F5C8" : "#4A4658"}`,
        boxShadow: `0 ${depth}px 0 ${side}, 0 ${depth + 10}px 20px rgba(0,0,0,0.3)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: DISPLAY_FONT,
        fontWeight: 700,
        fontSize: 52,
        color: lit ? "#1F4A26" : COLORS.white,
        opacity: Math.min(1, enter * 2),
        transform: `translateY(${(1 - enter) * 60}px)`,
      }}
    >
      {ch}
    </div>
  );
}

function CodeMonkeyHero({ data, ms }: HeroProps) {
  const tech = data.member.eventsByTeam.tech;
  const total = data.member.eventsAttended;
  const bananaBob = (p: number) => 10 * Math.sin((2 * Math.PI * ms) / 1400 + p);
  return (
    <Layer>
      {SNIPPETS.map((s, i) => {
        const text = s.text.replace("{n}", String(tech));
        const typed = Math.floor(Math.max(0, ms - s.start) / 55);
        const drift = Math.sin(ms / 1500 + i) * 6;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: s.left,
              top: s.top + drift,
              fontFamily: MONO_FONT,
              fontSize: 30,
              color: "rgba(201,190,221,0.42)",
              whiteSpace: "pre",
            }}
          >
            {text.slice(0, typed)}
            <span style={{ opacity: typed < text.length || Math.floor(ms / 500) % 2 ? 1 : 0 }}>
              ▌
            </span>
          </div>
        );
      })}

      <MonkeyHead ms={ms} />

      <PixelGrid
        rows={BANANA}
        palette={BANANA_PALETTE}
        cell={11}
        left={830}
        top={480 + bananaBob(0)}
        style={{
          opacity: easeOutCubic(progressBetween(ms, 1200, 400)),
          transform: `rotate(${10 * Math.sin(ms / 700)}deg)`,
        }}
      />
      <PixelGrid
        rows={BANANA}
        palette={BANANA_PALETTE}
        cell={10}
        left={110}
        top={470 + bananaBob(2)}
        style={{
          opacity: easeOutCubic(progressBetween(ms, 1500, 400)),
          transform: `scaleX(-1) rotate(${-12 + 8 * Math.sin(ms / 800)}deg)`,
        }}
      />

      {KEYS.map((ch, i) => (
        <Keycap key={i} ch={ch} i={i} ms={ms} />
      ))}

      <Layer style={rise(ms, 2700, 500, 16)}>
        <PixelLabelAt top={960} size={30} color={COLORS.green} style={{ fontWeight: 700 }}>
          {tech} of your {total} events were tech
        </PixelLabelAt>
      </Layer>
    </Layer>
  );
}

export function CodeMonkeyVariant({ data, durationMs }: SlideProps) {
  const { ms, reduced } = useArchetypeClock(durationMs);
  return (
    <ArchetypeLayout
      archetype="code-monkey"
      data={data}
      durationMs={durationMs}
      theme={THEME}
      hero={<CodeMonkeyHero data={data} ms={ms} reduced={reduced} />}
    />
  );
}
