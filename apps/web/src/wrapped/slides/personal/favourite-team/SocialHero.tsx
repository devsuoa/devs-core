import {
  Mascot,
  clamp01,
  easeOutBack,
  easeOutCubic,
  pixelLabel,
  progressBetween,
} from "../../../components/kit";
import type { MascotPose } from "../../../components/kit";
import { clip, seeded, teamEvents } from "./shared";
import type { Member } from "./shared";

/**
 * Social: a disco ball with light beams sweeping the room, three polaroids
 * of their most recent social events (the mascot dancing in each, a
 * different move per photo) and confetti drifting down.
 */

const BALL = { x: 540, y: 330, r: 80 };
const BALL_IN = 0;

/** Screen-space degrees (0 = right, 90 = straight down). */
const BEAMS = [
  { base: 165, len: 1200, spread: 5, speed: 0.55, phase: 0 },
  { base: 128, len: 1300, spread: 4, speed: 0.7, phase: 1.3 },
  { base: 98, len: 1300, spread: 3.5, speed: 0.6, phase: 2.1 },
  { base: 62, len: 1300, spread: 4, speed: 0.5, phase: 0.6 },
  { base: 15, len: 1200, spread: 5, speed: 0.8, phase: 3.0 },
];

function Beams({ t }: { t: number }) {
  const k = easeOutCubic(progressBetween(t, BALL_IN + 500, 700));
  return (
    <svg
      width={1080}
      height={1920}
      style={{ position: "absolute", left: 0, top: 0, opacity: k, mixBlendMode: "screen" }}
    >
      <defs>
        <radialGradient
          id="ft-beam"
          cx={BALL.x}
          cy={BALL.y}
          r={1100}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
          <stop offset="1" stopColor="#C9A8FF" stopOpacity={0} />
        </radialGradient>
      </defs>
      {BEAMS.map((b, i) => {
        const a =
          ((b.base + 14 * Math.sin((t / 1000) * b.speed * Math.PI + b.phase)) * Math.PI) / 180;
        const s = (b.spread * Math.PI) / 180;
        const p1 = [BALL.x + Math.cos(a - s) * b.len, BALL.y + Math.sin(a - s) * b.len];
        const p2 = [BALL.x + Math.cos(a + s) * b.len, BALL.y + Math.sin(a + s) * b.len];
        return (
          <polygon
            key={i}
            points={`${BALL.x},${BALL.y} ${p1.join(",")} ${p2.join(",")}`}
            fill="url(#ft-beam)"
          />
        );
      })}
    </svg>
  );
}

const BALL_SHADES = ["#F4EEFF", "#C9BEDD", "#9B86C9", "#6E5AA8", "#E4D8FF"];

function DiscoBall({ t }: { t: number }) {
  const drop = easeOutBack(progressBetween(t, BALL_IN, 700));
  const cell = 16;
  const n = Math.ceil((BALL.r * 2) / cell);
  const frame = Math.floor(t / 140);
  const spin = (t / 40) % cell;
  const cells = [];
  for (let row = 0; row < n; row++) {
    for (let col = -1; col < n; col++) {
      const shade =
        BALL_SHADES[(row * 7 + col * 3 + frame + ((row * col) % 5)) % BALL_SHADES.length];
      cells.push(
        <rect
          key={`${row}-${col}`}
          x={BALL.x - BALL.r + col * cell + spin}
          y={BALL.y - BALL.r + row * cell}
          width={cell - 2}
          height={cell - 2}
          fill={shade}
        />,
      );
    }
  }
  return (
    <div
      style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - drop) * -420}px)` }}
    >
      <div
        style={{
          position: "absolute",
          left: BALL.x - 260,
          top: BALL.y - 260,
          width: 520,
          height: 520,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(255,255,255,0.45) 0%, rgba(201,168,255,0.18) 35%, rgba(201,168,255,0) 70%)",
          opacity: 0.8 + 0.2 * Math.sin(t / 180),
        }}
      />
      <div
        style={{
          position: "absolute",
          left: BALL.x - 3,
          top: 176,
          width: 6,
          height: BALL.y - BALL.r - 176,
          background: "#D9D2E8",
        }}
      />
      <svg width={1080} height={700} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <clipPath id="ft-ball">
            <circle cx={BALL.x} cy={BALL.y} r={BALL.r} />
          </clipPath>
          <radialGradient
            id="ft-ball-shade"
            cx={BALL.x - 25}
            cy={BALL.y - 25}
            r={BALL.r * 1.4}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.15} />
            <stop offset="1" stopColor="#1A0B33" stopOpacity={0.55} />
          </radialGradient>
        </defs>
        <g clipPath="url(#ft-ball)">
          <rect
            x={BALL.x - BALL.r}
            y={BALL.y - BALL.r}
            width={BALL.r * 2}
            height={BALL.r * 2}
            fill="#3A2A60"
          />
          {cells}
          <circle cx={BALL.x} cy={BALL.y} r={BALL.r} fill="url(#ft-ball-shade)" />
        </g>
      </svg>
    </div>
  );
}

const CONFETTI_COLORS = ["#E8954A", "#B98AF0", "#8FD8E8", "#E59BE0", "#F2B65A"];
const CONFETTI = (() => {
  const rand = seeded(42);
  return Array.from({ length: 18 }, (_, i) => ({
    x: 50 + rand() * 980,
    y0: rand() * 960,
    v: 35 + rand() * 55,
    wobble: 10 + rand() * 20,
    phase: rand() * Math.PI * 2,
    size: 16 + Math.round(rand() * 3) * 4,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  }));
})();
const CONFETTI_TOP = 160;
const CONFETTI_BAND = 980;

function Confetti({ t }: { t: number }) {
  const k = clamp01(t / 700);
  return (
    <>
      {CONFETTI.map((c, i) => {
        const y = (c.y0 + (c.v * t) / 1000) % CONFETTI_BAND;
        const edge = Math.min(y / 120, (CONFETTI_BAND - y) / 120, 1);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: c.x + c.wobble * Math.sin(t / 600 + c.phase),
              top: CONFETTI_TOP + y,
              width: c.size,
              height: c.size,
              background: c.color,
              opacity: k * edge,
              transform: `rotate(${Math.round((t / 1000) * 90 + c.phase * 30) % 360 > 180 ? 0 : 45}deg)`,
            }}
          />
        );
      })}
    </>
  );
}

const PHOTO_BG = [
  ["#B44FB8", "#C866C6"],
  ["#5B3BC0", "#6D4BD4"],
  ["#3F4FB8", "#4F60CC"],
];

const LAYOUTS: Record<number, { x: number; y: number; rot: number }[]> = {
  1: [{ x: 540, y: 640, rot: -3 }],
  2: [
    { x: 375, y: 650, rot: -7 },
    { x: 705, y: 640, rot: 6 },
  ],
  3: [
    { x: 250, y: 705, rot: -10 },
    { x: 540, y: 610, rot: 0 },
    { x: 830, y: 705, rot: 9 },
  ],
};
const POL_W = 320;
const POL_H = 400;
const PHOTO = 280;
/** Most recent event sits in the middle; draw order keeps it on top. */
const SLOT_ORDER: Record<number, number[]> = { 1: [0], 2: [0, 1], 3: [1, 0, 2] };

function Polaroid({
  caption,
  slot,
  index,
  bg,
  t,
}: {
  caption: string;
  slot: { x: number; y: number; rot: number };
  index: number;
  bg: string[];
  t: number;
}) {
  const start = 400 + index * 220;
  const k = progressBetween(t, start, 650);
  const bob = 6 * Math.sin(t / 700 + index * 1.7);
  const pose = `dance-${(index * 2 + Math.floor(Math.max(0, t - start) / 430)) % 5}` as MascotPose;
  const beat = (Math.max(0, t - start) % 430) / 430;
  const hop = 14 * Math.sin(Math.PI * beat);
  return (
    <div
      style={{
        position: "absolute",
        left: slot.x - POL_W / 2,
        top: slot.y - POL_H / 2,
        width: POL_W,
        height: POL_H,
        background: "#F6F3FC",
        borderRadius: 10,
        boxShadow: "0 16px 0 rgba(20,8,40,0.35), 0 24px 50px rgba(10,0,30,0.4)",
        opacity: clamp01(k * 2.5),
        transform: `translateY(${(1 - easeOutCubic(k)) * -260 + bob}px) rotate(${slot.rot + (1 - easeOutBack(k)) * 25}deg) scale(${0.7 + 0.3 * easeOutBack(k)})`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 20,
          top: 20,
          width: PHOTO,
          height: PHOTO,
          overflow: "hidden",
          backgroundColor: bg[0],
          backgroundImage: `repeating-conic-gradient(${bg[1]} 0 25%, transparent 0 50%)`,
          backgroundSize: "56px 56px",
        }}
      >
        <Mascot pose={pose} left={30} top={34 - hop} size={220} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          top: PHOTO + 20,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          ...pixelLabel(24, "#2A1A6A"),
          fontWeight: 700,
          lineHeight: 1.15,
          overflowWrap: "anywhere",
        }}
      >
        <div
          style={{
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 3,
            overflow: "hidden",
          }}
        >
          {caption}
        </div>
      </div>
    </div>
  );
}

export function SocialHero({ member, t }: { member: Member; t: number }) {
  const events = teamEvents(member, "social").slice(0, 3);
  const captions = events.length > 0 ? events.map((e) => clip(e.name, 26)) : ["SOCIAL NIGHT"];
  const layout = LAYOUTS[captions.length];
  const order = SLOT_ORDER[captions.length];
  return (
    <>
      <Beams t={t} />
      <Confetti t={t} />
      {/* order[i] is caption i's slot; the middle (most recent) photo is drawn last so it sits on top. */}
      {captions
        .map((caption, i) => ({
          caption,
          i,
          slot: order[i],
          z: captions.length === 3 && order[i] === 1 ? 9 : order[i],
        }))
        .sort((a, b) => a.z - b.z)
        .map(({ caption, i, slot }) => (
          <Polaroid
            key={i}
            caption={caption}
            slot={layout[slot]}
            index={i}
            bg={PHOTO_BG[slot % PHOTO_BG.length]}
            t={t}
          />
        ))}
      <DiscoBall t={t} />
    </>
  );
}
