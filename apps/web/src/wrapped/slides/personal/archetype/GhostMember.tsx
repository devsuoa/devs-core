import type { SlideProps } from "../../../engine/SlideRegistry";
import { Layer } from "../../../components/Placed";
import { easeOutCubic, progressBetween } from "../../../components/kit";
import { COLORS } from "../../../theme/fonts";
import { ArchetypeLayout, PixelGrid, PixelLabelAt, rise, useArchetypeClock } from "./shared";
import type { HeroProps, VariantTheme } from "./shared";

/**
 * GHOST MEMBER: a translucent pixel ghost that fades in, floats up and down
 * over its shadow, glances side to side and flickers now and then, in front
 * of faint outlined block shapes that haunt in and out.
 */

const THEME: VariantTheme = {
  accent: "#BDB4D6",
  border: ["#BDB4D6", "#666666"],
  word: { face: "#F1EEFA", shadow: "#6F6596" },
};

// 14x14 ghost body; G body, M mouth. Eyes drawn on top so they can glance around.
const GHOST = [
  ".....GGGG.....",
  "...GGGGGGGG...",
  "..GGGGGGGGGG..",
  ".GGGGGGGGGGGG.",
  ".GGGGGGGGGGGG.",
  "GGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGG",
  "GGGGGMMMMGGGGG",
  "GGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGG",
  "GG.GGG..GGG.GG",
  "G...GG..GG...G",
];
const GHOST_PALETTE = { G: "#E6E1F5", M: "#7A6FA6" };
const CELL = 28;
const GHOST_W = 14 * CELL;
const GHOST_LEFT = 540 - GHOST_W / 2;
const GHOST_TOP = 380;

/** Faint outlined block shapes behind the ghost (cells of 60px). */
const BLOCKS: Array<{ cells: Array<[number, number]>; left: number; top: number; phase: number }> =
  [
    {
      cells: [
        [0, 0],
        [1, 0],
        [2, 0],
        [1, 1],
        [1, 2],
      ],
      left: 110,
      top: 380,
      phase: 0,
    },
    {
      cells: [
        [0, 0],
        [0, 1],
        [1, 1],
        [0, 2],
      ],
      left: 470,
      top: 340,
      phase: 1.7,
    },
    {
      cells: [
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
        [1, 1],
      ],
      left: 760,
      top: 390,
      phase: 3.1,
    },
  ];
const BLOCK_CELL = 64;

function blockPath(cells: Array<[number, number]>): string {
  // Outline each cell's exposed edges, so the shape reads as one outline.
  const has = (x: number, y: number) => cells.some(([cx, cy]) => cx === x && cy === y);
  let d = "";
  for (const [x, y] of cells) {
    if (!has(x, y - 1)) d += `M${x} ${y}h1`;
    if (!has(x, y + 1)) d += `M${x} ${y + 1}h1`;
    if (!has(x - 1, y)) d += `M${x} ${y}v1`;
    if (!has(x + 1, y)) d += `M${x + 1} ${y}v1`;
  }
  return d;
}

function GhostHero({ data, ms }: HeroProps) {
  const fade = easeOutCubic(progressBetween(ms, 200, 1400));
  const s = ms / 1000;
  const float = -22 * Math.sin((2 * Math.PI * s) / 2.6);
  const lift = (float + 22) / 44; // 0 low … 1 high
  // A quick flicker every ~3.4s.
  const flickerPhase = (ms - 2200) % 3400;
  const flicker =
    ms > 2200 && flickerPhase < 240 ? (Math.floor(flickerPhase / 60) % 2 ? 0.35 : 0.8) : 1;
  // Eyes glance left, centre, right, centre.
  const glance = ms < 1800 ? 0 : [0, -1, 0, 1][Math.floor((ms - 1800) / 1100) % 4];
  const n = data.member.eventsAttended;

  return (
    <Layer>
      {BLOCKS.map((b, i) => {
        const k = easeOutCubic(progressBetween(ms, 500 + i * 250, 800));
        const haunt = 0.55 + 0.45 * Math.sin(s * 1.3 + b.phase);
        return (
          <svg
            key={i}
            width={3 * BLOCK_CELL}
            height={3 * BLOCK_CELL}
            viewBox="0 0 3 3"
            style={{
              position: "absolute",
              left: b.left,
              top: b.top + 8 * Math.sin(s * 0.9 + b.phase),
              opacity: 0.32 * k * haunt,
              overflow: "visible",
            }}
          >
            <path
              d={blockPath(b.cells)}
              stroke="#D8D0F0"
              strokeWidth={0.06}
              fill="none"
              strokeLinecap="square"
            />
          </svg>
        );
      })}

      {/* Shadow: smaller and fainter as the ghost rises. */}
      <div
        style={{
          position: "absolute",
          left: 540 - 130,
          top: 910,
          width: 260,
          height: 34,
          borderRadius: "50%",
          background: "rgba(8,3,18,0.6)",
          opacity: fade * (0.85 - 0.35 * lift),
          transform: `scale(${1 - 0.22 * lift})`,
          filter: "blur(2px)",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1080,
          height: 1000,
          transform: `translateY(${float + (1 - fade) * 40}px)`,
          opacity: 0.78 * fade * flicker,
          filter: "drop-shadow(0 0 30px rgba(230,225,245,0.45))",
        }}
      >
        <PixelGrid
          rows={GHOST}
          palette={GHOST_PALETTE}
          cell={CELL}
          left={GHOST_LEFT}
          top={GHOST_TOP}
        />
        {[3, 9].map((col) => (
          <div
            key={col}
            style={{
              position: "absolute",
              left: GHOST_LEFT + (col + glance * 0.5) * CELL,
              top: GHOST_TOP + 4 * CELL,
              width: CELL * 2,
              height: CELL * 3,
              background: COLORS.deepPurple,
            }}
          />
        ))}
      </div>

      <Layer style={rise(ms, 1600, 500, 16)}>
        <PixelLabelAt top={1000} size={30} color="#BDB4D6">
          Events attended: {n}
          {data.global.trackableEvents > 0 ? ` / ${data.global.trackableEvents}` : ""}
        </PixelLabelAt>
      </Layer>
    </Layer>
  );
}

export function GhostMemberVariant({ data, durationMs }: SlideProps) {
  const { ms, reduced } = useArchetypeClock(durationMs);
  return (
    <ArchetypeLayout
      archetype="ghost-member"
      data={data}
      durationMs={durationMs}
      theme={THEME}
      hero={<GhostHero data={data} ms={ms} reduced={reduced} />}
    />
  );
}
