import type { ReactNode } from "react";
import {
  Mascot,
  clamp01,
  easeOutBack,
  easeOutCubic,
  pixelLabel,
  progressBetween,
} from "../../../components/kit";
import { COLORS, DISPLAY_FONT } from "../../../theme/fonts";
import { TEAM_ACCENT, TEAM_LABEL, seeded } from "./shared";
import type { WrappedTeam } from "../../../../lib/wrappedTypes";

/**
 * Heroes for the cases without one of the four teams:
 *  - UndecidedHero: no favourite yet (0 events). The mascot ponders while a
 *    roulette of the four teams spins and never lands.
 *  - MysteryHero: a favourite tag that isn't one of the four teams. The
 *    mascot waves under a spotlight with sparkles.
 */

const ORDER: WrappedTeam[] = ["tech", "industry", "social", "competitions"];

function MascotEntrance({ t, children }: { t: number; children: ReactNode }) {
  const k = progressBetween(t, 150, 650);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: clamp01(k * 3),
        transform: `translateY(${(1 - easeOutBack(k)) * 120}px)`,
      }}
    >
      {children}
    </div>
  );
}

export function UndecidedHero({ t }: { t: number }) {
  const tilt = 5 * Math.sin(t / 700);
  const bob = 10 * Math.sin(t / 450);
  // Roulette: the highlight hops team to team, never settling.
  const hop = Math.floor(Math.max(0, t - 900) / 260) % ORDER.length;
  const chipsK = easeOutCubic(progressBetween(t, 700, 500));
  return (
    <>
      <MascotEntrance t={t}>
        <Mascot
          pose="wave"
          left={540 - 210}
          top={400 + bob}
          size={420}
          style={{ transformOrigin: "50% 100%", transform: `rotate(${tilt}deg)` }}
        />
        {[0, 1, 2].map((i) => {
          // Question marks float up from the mascot's head on a loop.
          const cycle = 1800;
          const local = (((t - 500 + i * (cycle / 3)) % cycle) + cycle) % cycle;
          const p = local / cycle;
          const visible = t > 500 + i * 200;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: [330, 700, 520][i] + 18 * Math.sin(p * Math.PI * 2 + i),
                top: 400 - p * 150,
                fontFamily: DISPLAY_FONT,
                fontWeight: 700,
                fontSize: [90, 110, 70][i],
                lineHeight: 1,
                color: [COLORS.lilac, COLORS.white, COLORS.pink][i],
                textShadow: `0 6px 0 ${COLORS.purple}`,
                opacity: visible ? Math.sin(Math.PI * p) : 0,
              }}
            >
              ?
            </div>
          );
        })}
      </MascotEntrance>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 880,
          display: "flex",
          justifyContent: "center",
          gap: 18,
          opacity: chipsK,
          transform: `translateY(${(1 - chipsK) * 30}px)`,
        }}
      >
        {ORDER.map((team, i) => {
          const on = t >= 900 && i === hop;
          const accent = TEAM_ACCENT[team];
          return (
            <div
              key={team}
              style={{
                padding: "14px 22px",
                borderRadius: 14,
                border: `4px solid ${on ? accent.shadow : "#5A4E78"}`,
                background: on ? accent.deep : "rgba(20,10,40,0.6)",
                transform: `scale(${on ? 1.08 : 1})`,
                ...pixelLabel(26, on ? COLORS.white : COLORS.mist),
                fontWeight: 700,
              }}
            >
              {TEAM_LABEL[team]}
            </div>
          );
        })}
      </div>
    </>
  );
}

const SPARKLES = (() => {
  const rand = seeded(7);
  return Array.from({ length: 10 }, () => ({
    x: 160 + rand() * 760,
    y: 300 + rand() * 640,
    size: 8 + Math.round(rand() * 2) * 4,
    phase: rand() * 2000,
  }));
})();

function Sparkle({ x, y, size, k }: { x: number; y: number; size: number; k: number }) {
  // A pixel "+" sparkle.
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity: k,
        transform: `scale(${0.5 + 0.5 * k})`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: -size / 2,
          top: -size * 1.5,
          width: size,
          height: size * 3,
          background: COLORS.white,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -size * 1.5,
          top: -size / 2,
          width: size * 3,
          height: size,
          background: COLORS.white,
        }}
      />
    </div>
  );
}

export function MysteryHero({ t }: { t: number }) {
  const lightK = easeOutCubic(progressBetween(t, 0, 700));
  const bob = 8 * Math.sin(t / 500);
  return (
    <>
      <svg
        width={1080}
        height={1100}
        style={{ position: "absolute", left: 0, top: 0, opacity: 0.85 * lightK }}
      >
        <defs>
          <linearGradient id="ft-spot" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
            <stop offset="1" stopColor="#C9A8FF" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <polygon
          points={`${500 + 20 * Math.sin(t / 900)},200 ${580 + 20 * Math.sin(t / 900)},200 860,940 220,940`}
          fill="url(#ft-spot)"
        />
        <ellipse cx={540} cy={930} rx={320} ry={46} fill="#FFFFFF" opacity={0.18} />
      </svg>
      {SPARKLES.map((s, i) => {
        const p = ((t + s.phase) % 1400) / 1400;
        return (
          <Sparkle key={i} x={s.x} y={s.y} size={s.size} k={t > 400 ? Math.sin(Math.PI * p) : 0} />
        );
      })}
      <MascotEntrance t={t}>
        <Mascot pose="wave" left={540 - 230} top={440 + bob} size={460} />
        <div
          style={{
            position: "absolute",
            left: 540,
            top: 330,
            transform: `translateX(-50%) rotate(-4deg) scale(${easeOutBack(progressBetween(t, 700, 450))})`,
            padding: "12px 24px",
            borderRadius: 14,
            background: COLORS.card,
            border: `4px solid ${COLORS.lilac}`,
            whiteSpace: "nowrap",
            maxWidth: 900,
            overflow: "hidden",
            ...pixelLabel(28, COLORS.white),
            fontWeight: 700,
          }}
        >
          ONE OF A KIND
        </div>
      </MascotEntrance>
    </>
  );
}
