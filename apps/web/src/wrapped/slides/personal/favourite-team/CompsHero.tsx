import {
  clamp01,
  easeOutBack,
  easeOutCubic,
  pixelLabel,
  progressBetween,
} from "../../../components/kit";
import { COLORS } from "../../../theme/fonts";
import { clip, teamEvents } from "./shared";
import type { Member } from "./shared";

/**
 * Competitions: an arcade cabinet screen with scanlines — "1UP" and a
 * HI-SCORE that ticks up, a pixel trophy, and their comps events cleared one
 * by one like levels.
 */

const BEZEL = { left: 114, top: 232, width: 852, height: 836 };
const SCREEN_INSET = 26;
const SCREEN_W = BEZEL.width - 2 * SCREEN_INSET;
const SCREEN_H = BEZEL.height - 2 * SCREEN_INSET;

const TROPHY = [
  "...GGGGGGGGGG...",
  "GGGGLLGGGGGDGGGG",
  "G..GLLGGGGGDG..G",
  "G..GLGGGGGGDG..G",
  "G..GLGGGGGGDG..G",
  ".G.GGGGGGGGDG.G.",
  "..GGGGGGGGGDGG..",
  "....GGGGGGDD....",
  ".....GGGGDD.....",
  "......GGDD......",
  "......GGDD......",
  ".....GGGGDD.....",
  "....GGGGGGDD....",
  "..BBBBBBBBBBBB..",
  "..bbbbbbbbbbbb..",
  "..bbbbbbbbbbbb..",
];
const TROPHY_FILL: Record<string, string> = {
  G: "#F2B65A",
  L: "#FFE6A8",
  D: "#C98A2E",
  B: "#9A6432",
  b: "#6E4320",
};
const PX = 16;

function Trophy({ left, top }: { left: number; top: number }) {
  return (
    <svg
      width={TROPHY[0].length * PX}
      height={TROPHY.length * PX}
      style={{ position: "absolute", left, top, shapeRendering: "crispEdges" }}
    >
      {TROPHY.flatMap((row, y) =>
        [...row].map((ch, x) =>
          TROPHY_FILL[ch] ? (
            <rect
              key={`${x}-${y}`}
              x={x * PX}
              y={y * PX}
              width={PX}
              height={PX}
              fill={TROPHY_FILL[ch]}
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

const ROWS_TOP = 470;
const ROW_PITCH = 66;
const ROW_START = 1000;
const ROW_EVERY = 360;
const MAX_NAME = 18;

export function CompsHero({ member, t }: { member: Member; t: number }) {
  const events = teamEvents(member, "competitions");
  const total = Math.max(member.eventsByTeam.competitions, events.length);
  const names = events.map((e) => e.name.toUpperCase());
  const rows: { label: string; more: boolean }[] =
    names.length === 0
      ? [{ label: "COMPETITIONS", more: false }]
      : total <= 4 && names.length >= total
        ? names.map((label) => ({ label, more: false }))
        : [
            ...names.slice(0, 3).map((label) => ({ label, more: false })),
            { label: `+${total - Math.min(3, names.length)} MORE`, more: true },
          ];

  const screenIn = easeOutCubic(progressBetween(t, 0, 500));
  const power = clamp01((t - 250) / 250); // CRT power-on
  const trophyK = progressBetween(t, 450, 600);
  const cleared = rows.filter((_, i) => t >= ROW_START + i * ROW_EVERY + 200).length;
  const score = Math.round((total * cleared) / rows.length);
  const oneUpOn = t < 2200 || Math.floor(t / 450) % 2 === 0;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: screenIn,
        transform: `translateY(${(1 - screenIn) * 50}px)`,
      }}
    >
      <div
        style={{
          position: "absolute",
          ...BEZEL,
          borderRadius: 60,
          background: "linear-gradient(#34313A, #26242B)",
          boxShadow: "0 22px 0 #1A1820, 0 40px 70px rgba(10,0,30,0.45)",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: SCREEN_INSET - 6,
            top: SCREEN_INSET - 6,
            width: SCREEN_W,
            height: SCREEN_H,
            borderRadius: 38,
            border: "6px solid #08060E",
            background:
              "radial-gradient(ellipse at 50% 40%, #33276E 0%, #221852 55%, #150F34 100%)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              opacity: power,
              transform: `scaleY(${0.02 + 0.98 * easeOutCubic(power)})`,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 44,
                top: 36,
                ...pixelLabel(30, COLORS.white),
                fontWeight: 700,
                opacity: oneUpOn ? 1 : 0,
              }}
            >
              1UP
            </div>
            <div
              style={{
                position: "absolute",
                right: 44,
                top: 36,
                ...pixelLabel(30, COLORS.mist),
                fontWeight: 700,
              }}
            >
              HI-SCORE {String(score).padStart(2, "0")}
            </div>
            <div
              style={{
                position: "absolute",
                inset: 0,
                transformOrigin: `${SCREEN_W / 2}px 250px`,
                opacity: clamp01(trophyK * 3),
                transform: `translateY(${(1 - easeOutBack(trophyK)) * 80 + 6 * Math.sin(t / 500)}px) scale(${0.6 + 0.4 * easeOutBack(trophyK)})`,
              }}
            >
              <Trophy left={SCREEN_W / 2 - 6 - (TROPHY[0].length * PX) / 2} top={130} />
            </div>
            {rows.map((row, i) => {
              const start = ROW_START + i * ROW_EVERY;
              if (t < start) return null;
              const label = clip(row.label, MAX_NAME);
              const typed = Math.min(label.length, Math.floor((t - start) / 22) + 1);
              const clearAt = start + 200;
              // CLEAR flashes in, blinking twice before it holds.
              const sinceClear = t - clearAt;
              const clearOn =
                sinceClear >= 0 && (sinceClear > 360 || Math.floor(sinceClear / 90) % 2 === 0);
              return (
                <div
                  key={i}
                  style={{ position: "absolute", left: 0, right: 0, top: ROWS_TOP + i * ROW_PITCH }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: 44,
                      ...pixelLabel(30, row.more ? COLORS.mist : COLORS.white),
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {label.slice(0, typed)}
                  </div>
                  <div
                    style={{
                      position: "absolute",
                      right: 44,
                      ...pixelLabel(30, row.more ? COLORS.mist : COLORS.orange),
                      fontWeight: 700,
                      opacity: clearOn ? 1 : 0,
                    }}
                  >
                    CLEAR
                  </div>
                </div>
              );
            })}
          </div>
          {/* Scanlines, rolling slowly. */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage:
                "repeating-linear-gradient(to bottom, rgba(0,0,0,0.28) 0 3px, rgba(255,255,255,0.025) 3px 7px)",
              backgroundPosition: `0 ${(t / 60) % 7}px`,
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 32,
              boxShadow: "inset 0 0 80px rgba(0,0,0,0.6)",
              pointerEvents: "none",
            }}
          />
        </div>
      </div>
    </div>
  );
}
