import type { WrappedData, WrappedTeam } from "../../../../lib/wrappedTypes";
import type { SlideProps } from "../../../engine/SlideRegistry";
import { Layer } from "../../../components/Placed";
import { easeOutBack, easeOutCubic, pixelLabel, progressBetween } from "../../../components/kit";
import { COLORS } from "../../../theme/fonts";
import { ArchetypeLayout, rise, useArchetypeClock } from "./shared";
import type { HeroProps, VariantTheme } from "./shared";

/** The mascot's head, used here instead of the full body. */
export const HEAD_SRC = "/wrapped/mascot/head.png";

/**
 * ALL-ROUNDER: a diamond radar of the member's four team counts (Tech top,
 * Social right, Industry bottom, Comps left) drawing out from the centre,
 * with the mascot standing in the middle.
 */

const THEME: VariantTheme = {
  accent: COLORS.lilac,
  border: ["#B98AF0", "#666666"],
  word: {
    face: [COLORS.green, "#C9BEDD", COLORS.pink, COLORS.lilac, COLORS.orange],
    direction: "to right",
    shadow: "#3A1C70",
  },
};

const CENTER = { x: 540, y: 620 };
const R = 300;

const AXES: Array<{ team: WrappedTeam; label: string; color: string; dx: number; dy: number }> = [
  { team: "tech", label: "Tech", color: COLORS.green, dx: 0, dy: -1 },
  { team: "social", label: "Social", color: COLORS.pink, dx: 1, dy: 0 },
  { team: "industry", label: "Industry", color: COLORS.lilac, dx: 0, dy: 1 },
  { team: "competitions", label: "Comps", color: COLORS.orange, dx: -1, dy: 0 },
];

/** "Unlocked by": which half of the balanced rule they met. */
function balancedReason(data: WrappedData): string {
  const counts = Object.values(data.member.eventsByTeam);
  const total = counts.reduce((a, b) => a + b, 0);
  const max = Math.max(...counts);
  if (total > 0 && max / total <= 0.35) return "No team over 35% of your events";
  if (counts.filter((c) => c === max).length > 1) return "A tie for your top team";
  return "A balanced mix across the teams";
}

function AllRounderHero({ data, ms }: HeroProps) {
  const byTeam = data.member.eventsByTeam;
  const max = Math.max(1, ...AXES.map((a) => byTeam[a.team]));
  const gridK = easeOutCubic(progressBetween(ms, 200, 700));
  // Each spoke grows out in turn, with a springy overshoot.
  const spoke = (i: number) => easeOutBack(progressBetween(ms, 700 + i * 160, 700));
  const pts = AXES.map((a, i) => {
    const r = R * (byTeam[a.team] / max) * spoke(i);
    return { x: a.dx * r, y: a.dy * r, a, i };
  });
  // Gentle breathing once drawn.
  const breathe = 1 + 0.025 * Math.sin((2 * Math.PI * Math.max(0, ms - 1800)) / 2200);
  const mascotK = easeOutBack(progressBetween(ms, 500, 600));
  const hop = Math.abs(Math.sin((Math.PI * Math.max(0, ms - 1800)) / 700)) * 14;

  const diamond = (s: number) => `0,${-R * s} ${R * s},0 0,${R * s} ${-R * s},0`;

  const labelPos = [
    { x: CENTER.x, y: CENTER.y - R - 92, inline: true },
    { x: CENTER.x + R + 112, y: CENTER.y - 46, inline: false },
    { x: CENTER.x, y: CENTER.y + R + 42, inline: true },
    { x: CENTER.x - R - 112, y: CENTER.y - 46, inline: false },
  ];

  return (
    <Layer>
      <svg
        width={1080}
        height={1100}
        viewBox={`${-CENTER.x} ${-CENTER.y} 1080 1100`}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        <g opacity={gridK} transform={`scale(${0.6 + 0.4 * gridK})`}>
          {[1, 2 / 3, 1 / 3].map((s) => (
            <polygon
              key={s}
              points={diamond(s)}
              fill="none"
              stroke="rgba(201,190,221,0.28)"
              strokeWidth={4}
            />
          ))}
          <line x1={0} y1={-R} x2={0} y2={R} stroke="rgba(201,190,221,0.2)" strokeWidth={3} />
          <line x1={-R} y1={0} x2={R} y2={0} stroke="rgba(201,190,221,0.2)" strokeWidth={3} />
        </g>
        <g transform={`scale(${breathe})`}>
          <polygon
            points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="rgba(185,138,240,0.28)"
            stroke="#C9A0FF"
            strokeWidth={8}
            strokeLinejoin="miter"
          />
          {pts.map((p) => (
            <rect
              key={p.a.team}
              x={p.x - 13}
              y={p.y - 13}
              width={26}
              height={26}
              fill={p.a.color}
              opacity={Math.min(1, spoke(p.i) * 2)}
              shapeRendering="crispEdges"
            />
          ))}
        </g>
      </svg>

      {/* The mascot's monitor head (489x378 art) at the centre of the chart. */}
      <img
        src={HEAD_SRC}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          left: CENTER.x - 130,
          top: CENTER.y - 100,
          width: 260,
          height: 201,
          maxWidth: "none",
          imageRendering: "pixelated",
          pointerEvents: "none",
          transformOrigin: "50% 90%",
          transform: `translateY(${-hop}px) scale(${mascotK})`,
          filter: "drop-shadow(0 10px 0 rgba(20,8,40,0.5))",
        }}
      />

      {AXES.map((a, i) => {
        const pos = labelPos[i];
        const k = progressBetween(ms, 900 + i * 160, 500);
        const n = Math.round(easeOutCubic(k) * byTeam[a.team]);
        return (
          <Layer key={a.team} style={rise(ms, 900 + i * 160, 500, 16)}>
            <div
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                transform: "translateX(-50%)",
                textAlign: "center",
                whiteSpace: "nowrap",
                display: "flex",
                flexDirection: pos.inline ? "row" : "column",
                alignItems: "center",
                gap: pos.inline ? 22 : 8,
              }}
            >
              <span style={{ ...pixelLabel(32, a.color), fontWeight: 700 }}>{a.label}</span>
              <span
                style={{
                  ...pixelLabel(pos.inline ? 44 : 56, a.color),
                  fontWeight: 700,
                  letterSpacing: 0,
                }}
              >
                {n}
              </span>
            </div>
          </Layer>
        );
      })}
    </Layer>
  );
}

export function AllRounderVariant({ data, durationMs }: SlideProps) {
  const { ms, reduced } = useArchetypeClock(durationMs);
  return (
    <ArchetypeLayout
      archetype="all-rounder"
      data={data}
      durationMs={durationMs}
      theme={THEME}
      unlockedBy={balancedReason(data)}
      hero={<AllRounderHero data={data} ms={ms} reduced={reduced} />}
    />
  );
}
