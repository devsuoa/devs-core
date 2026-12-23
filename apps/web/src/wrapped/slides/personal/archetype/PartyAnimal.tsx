import type { SlideProps } from "../../../engine/SlideRegistry";
import { Layer } from "../../../components/Placed";
import { Mascot, easeOutBack, easeOutCubic, progressBetween } from "../../../components/kit";
import type { MascotPose } from "../../../components/kit";
import { COLORS } from "../../../theme/fonts";
import { ArchetypeLayout, PixelGrid, seeded, useArchetypeClock } from "./shared";
import type { HeroProps, VariantTheme } from "./shared";

/**
 * PARTY ANIMAL: the mascot in a party hat dancing on a perspective disco
 * floor whose tiles flash in patterns on the beat, under sweeping spotlights
 * and falling confetti. Everything keys off one beat clock.
 */

const THEME: VariantTheme = {
  accent: COLORS.pink,
  border: ["#E59BE0", "#666666"],
  word: { face: ["#FFFFFF", "#FBD9F8"], shadow: "#9C3F95", glow: "rgba(229,155,224,0.85)" },
};

const BEAT_MS = 460;
const DANCE_FROM_MS = 1000;

// ---------- Disco floor ----------

const FLOOR = {
  top: 790,
  bottom: 1070,
  cols: 9,
  topLeft: -60,
  topRight: 1140,
  bottomLeft: -420,
  bottomRight: 1500,
};
/** Row boundaries, far → near (rows get taller toward the viewer). */
const ROW_V = [0, 0.17, 0.37, 0.62, 1];
const TILE_COLORS = ["#5B6BE0", "#B98AF0", "#3A1F7A", "#6B3B6E", "#2B1C66", "#E59BE0"];

function floorPoint(col: number, v: number) {
  const u = col / FLOOR.cols;
  const left = FLOOR.topLeft + (FLOOR.bottomLeft - FLOOR.topLeft) * v;
  const right = FLOOR.topRight + (FLOOR.bottomRight - FLOOR.topRight) * v;
  return { x: left + (right - left) * u, y: FLOOR.top + (FLOOR.bottom - FLOOR.top) * v };
}

function tileColor(row: number, col: number, beat: number): string {
  const pattern = Math.floor(beat / 4) % 3;
  let v: number;
  if (pattern === 0) v = (row + col + beat) % 2 === 0 ? 1 : 2 + ((row * 3 + col) % 3);
  else if (pattern === 1) v = (col - row + beat + 40) % 4 === 0 ? 5 : (col + row) % 2 ? 0 : 2;
  else v = (Math.abs(col - 4) + row + 40 - beat) % 3 === 0 ? 1 : (col + row) % 2 ? 3 : 4;
  return TILE_COLORS[v];
}

function DiscoFloor({ ms }: { ms: number }) {
  const beat = Math.floor(Math.max(0, ms - DANCE_FROM_MS) / BEAT_MS);
  const lightsOn = ms >= DANCE_FROM_MS;
  const beatFrac = (Math.max(0, ms - DANCE_FROM_MS) % BEAT_MS) / BEAT_MS;
  const tiles = [];
  for (let r = 0; r < ROW_V.length - 1; r++) {
    // Rows slide in far → near.
    const k = easeOutCubic(progressBetween(ms, 250 + r * 110, 450));
    for (let c = 0; c < FLOOR.cols; c++) {
      const g = 0.06; // grout, as a fraction of the tile
      const v0 = ROW_V[r] + (ROW_V[r + 1] - ROW_V[r]) * g;
      const v1 = ROW_V[r + 1] - (ROW_V[r + 1] - ROW_V[r]) * g;
      const a = floorPoint(c + g, v0);
      const b = floorPoint(c + 1 - g, v0);
      const d = floorPoint(c + 1 - g, v1);
      const e = floorPoint(c + g, v1);
      const fill = lightsOn ? tileColor(r, c, beat) : TILE_COLORS[(r + c) % 2 ? 2 : 4];
      tiles.push(
        <polygon
          key={`${r}-${c}`}
          points={`${a.x},${a.y} ${b.x},${b.y} ${d.x},${d.y} ${e.x},${e.y}`}
          fill={fill}
          opacity={
            k * (fill === TILE_COLORS[1] || fill === TILE_COLORS[5] ? 1 - 0.25 * beatFrac : 0.92)
          }
          transform={`translate(0 ${(1 - k) * 60})`}
        />,
      );
    }
  }
  return (
    <svg
      width={1080}
      height={1100}
      style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
    >
      <defs>
        <linearGradient id="arch-floor-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0D0714" stopOpacity="0.55" />
          <stop offset="1" stopColor="#0D0714" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={`${FLOOR.topLeft},${FLOOR.top - 6} ${FLOOR.topRight},${FLOOR.top - 6} ${FLOOR.bottomRight},${FLOOR.bottom + 6} ${FLOOR.bottomLeft},${FLOOR.bottom + 6}`}
        fill="#140A26"
        opacity={easeOutCubic(progressBetween(ms, 200, 400))}
      />
      {tiles}
      <rect x={0} y={FLOOR.top} width={1080} height={70} fill="url(#arch-floor-fade)" />
    </svg>
  );
}

// ---------- Spotlights ----------

function Spotlights({ ms }: { ms: number }) {
  const k = easeOutCubic(progressBetween(ms, DANCE_FROM_MS - 200, 600));
  const beams = [
    { x: 80, color: "#E59BE0", phase: 0 },
    { x: 1000, color: "#7FD6F0", phase: Math.PI },
  ];
  return (
    <svg
      width={1080}
      height={1100}
      style={{ position: "absolute", left: 0, top: 0, opacity: 0.55 * k }}
    >
      <defs>
        {beams.map((b, i) => (
          <linearGradient key={i} id={`arch-beam-${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={b.color} stopOpacity="0.7" />
            <stop offset="1" stopColor={b.color} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {beams.map((b, i) => {
        const angle = 24 * Math.sin((2 * Math.PI * ms) / 3200 + b.phase) + (i === 0 ? -18 : 18);
        return (
          <polygon
            key={i}
            points="-22,0 22,0 190,980 -190,980"
            fill={`url(#arch-beam-${i})`}
            transform={`translate(${b.x} 150) rotate(${angle})`}
          />
        );
      })}
    </svg>
  );
}

// ---------- Confetti ----------

const CONFETTI_COLORS = [COLORS.pink, "#7FD6F0", COLORS.orange, COLORS.lilac, COLORS.gold];

function Confetti({ ms }: { ms: number }) {
  const t = ms / 1000;
  const k = easeOutCubic(progressBetween(ms, 600, 600));
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 190,
        width: 1080,
        height: 900,
        overflow: "hidden",
        opacity: k,
      }}
    >
      {Array.from({ length: 28 }, (_, i) => {
        const speed = 150 + seeded(i + 7) * 170;
        const span = 1200;
        const y = ((seeded(i + 31) * span + speed * t) % span) - 110;
        const x = seeded(i) * 1080 + 26 * Math.sin(t * (1.2 + seeded(i + 3)) + i);
        const size = 14 + Math.round(seeded(i + 11) * 10);
        const spin = Math.cos(t * (3 + seeded(i + 5) * 4) + i);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              transform: `scaleX(${0.25 + 0.75 * Math.abs(spin)})`,
            }}
          />
        );
      })}
    </div>
  );
}

// ---------- Dancer ----------

// Party hat: P pink, W white dots, Y gold pom-pom, D brim.
const HAT = [
  ".....Y.....",
  "....YYY....",
  ".....P.....",
  "....PPP....",
  "....PWP....",
  "...PPPPP...",
  "...PPPWP...",
  "..PWPPPPP..",
  "..PPPPWPP..",
  ".PPWPPPPPP.",
  ".PPPPPWPPP.",
  "DDDDDDDDDDD",
];
const HAT_PALETTE = { P: "#E59BE0", W: "#FFFFFF", Y: "#F2D45A", D: "#A8509F" };
const HAT_CELL = 13;
/** Where the hat sits on each dance pose's head, in sprite-sheet px within the 423-wide pose box. */
const HAT_ON_POSE = [
  { x: 214, y: 22, r: -16 },
  { x: 196, y: 44, r: -6 },
  { x: 214, y: 30, r: -14 },
  { x: 216, y: 44, r: 4 },
  { x: 206, y: 24, r: -18 },
];
const DANCER = { size: 560, feetY: 900 };
const POSE_BOX_W = 423;

function Dancer({ ms }: { ms: number }) {
  const dancing = ms >= DANCE_FROM_MS;
  const since = Math.max(0, ms - DANCE_FROM_MS);
  const beat = Math.floor(since / BEAT_MS);
  const frac = (since % BEAT_MS) / BEAT_MS;
  const pose = dancing ? beat % 5 : 1;
  const lift = dancing ? Math.sin(Math.PI * frac) * 30 : 0;
  const squash = dancing && frac < 0.15 ? Math.sin((Math.PI * frac) / 0.15) * 0.06 : 0;
  // Enter: drops onto the floor.
  const enter = easeOutBack(progressBetween(ms, 300, 700));
  const k = DANCER.size / POSE_BOX_W;
  const boxH = 434 * k;
  const top = DANCER.feetY - boxH * 0.87;
  const left = 540 - DANCER.size / 2;
  const hat = HAT_ON_POSE[pose];
  const hatW = 11 * HAT_CELL;
  const hatH = HAT.length * HAT_CELL;
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width: DANCER.size,
        height: boxH,
        transformOrigin: "50% 87%",
        transform: `translateY(${-lift - (1 - enter) * 700}px) scale(${1 + squash}, ${1 - squash})`,
        opacity: Math.min(1, enter * 3),
      }}
    >
      <Mascot pose={`dance-${pose}` as MascotPose} left={0} top={0} size={DANCER.size} />
      <div
        style={{
          position: "absolute",
          left: hat.x * k - hatW / 2,
          top: hat.y * k - hatH + 8,
          width: hatW,
          height: hatH,
          transformOrigin: "50% 100%",
          transform: `rotate(${hat.r + (dancing ? 6 * Math.sin(Math.PI * 2 * frac) : 0)}deg)`,
        }}
      >
        <PixelGrid rows={HAT} palette={HAT_PALETTE} cell={HAT_CELL} />
      </div>
    </div>
  );
}

function PartyAnimalHero({ ms }: HeroProps) {
  const shadowK = easeOutCubic(progressBetween(ms, 600, 400));
  const since = Math.max(0, ms - DANCE_FROM_MS);
  const frac = (since % BEAT_MS) / BEAT_MS;
  const lift = ms >= DANCE_FROM_MS ? Math.sin(Math.PI * frac) : 0;
  return (
    <Layer>
      <Spotlights ms={ms} />
      <DiscoFloor ms={ms} />
      <div
        style={{
          position: "absolute",
          left: 540 - 170,
          top: DANCER.feetY - 22,
          width: 340,
          height: 44,
          borderRadius: "50%",
          background: "rgba(10,4,20,0.55)",
          opacity: shadowK,
          transform: `scale(${1 - 0.25 * lift})`,
        }}
      />
      <Dancer ms={ms} />
      <Confetti ms={ms} />
    </Layer>
  );
}

export function PartyAnimalVariant({ data, durationMs }: SlideProps) {
  const { ms, reduced } = useArchetypeClock(durationMs);
  const since = Math.max(0, ms - DANCE_FROM_MS);
  const beatGlow = ms >= DANCE_FROM_MS ? 1 - (since % BEAT_MS) / BEAT_MS : 0;
  return (
    <ArchetypeLayout
      archetype="party-animal"
      data={data}
      durationMs={durationMs}
      theme={THEME}
      wordGlow={0.8 + 0.6 * beatGlow}
      hero={<PartyAnimalHero data={data} ms={ms} reduced={reduced} />}
    />
  );
}
