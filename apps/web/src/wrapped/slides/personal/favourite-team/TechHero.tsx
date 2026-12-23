import { Mascot, easeOutBack, easeOutCubic, progressBetween } from "../../../components/kit";
import { COLORS, MONO_FONT } from "../../../theme/fonts";
import { clip, teamEvents } from "./shared";
import type { Member } from "./shared";

/**
 * Tech: a terminal window types out `devs wrapped --favourite-team`, scans
 * their events, lists their tech events (each tagged TECH) and lands on the
 * result, character by character from the slide clock, with a blinking block
 * cursor. The mascot drops out from behind the window and hangs off its edge.
 */

const WIN = { left: 64, top: 232, width: 952, height: 650 };
const BAR_H = 84;
const FONT = 34;
const LINE_H = 56;
const BODY_PAD = { left: 44, top: 34 };

const C = {
  prompt: COLORS.green,
  text: "#ECE8F4",
  dim: "#8A8494",
  tag: COLORS.lilac,
  ok: COLORS.green,
};

type Seg = { text: string; color: string };
type Line = { segs: Seg[]; msPerChar: number };

const NAME_COL = 22;
const MAX_LISTED = 4;

function buildLines(member: Member): Line[] {
  const events = teamEvents(member, "tech");
  const count = Math.max(member.eventsByTeam.tech, events.length);
  const shown = count > MAX_LISTED ? events.slice(0, MAX_LISTED) : events;
  const more = count - shown.length;
  const out: Line[] = [
    {
      segs: [
        { text: "$ ", color: C.prompt },
        { text: "devs wrapped --favourite-team", color: C.text },
      ],
      msPerChar: 34,
    },
    {
      segs: [
        {
          text: `> scanning ${member.eventsAttended} event${member.eventsAttended === 1 ? "" : "s"}...`,
          color: C.dim,
        },
      ],
      msPerChar: 14,
    },
  ];
  for (const e of shown) {
    out.push({
      segs: [
        { text: "> ", color: C.dim },
        { text: clip(e.name, NAME_COL - 2).padEnd(NAME_COL), color: C.text },
        { text: "TECH", color: C.tag },
      ],
      msPerChar: 9,
    });
  }
  if (more > 0) {
    out.push({
      segs: [
        { text: `> ${`+${more} more`.padEnd(NAME_COL)}`, color: C.dim },
        { text: "TECH", color: C.dim },
      ],
      msPerChar: 9,
    });
  }
  out.push({
    segs: [
      {
        text: `✓ result: TECH (${member.eventsByTeam.tech}/${member.eventsAttended})`,
        color: C.ok,
      },
    ],
    msPerChar: 18,
  });
  return out;
}

const TYPE_START = 500;
/** "$ " is on screen from the start; typing begins after it. */
const PRE_TYPED = 2;
const LINE_PAUSE = 110;
const CMD_PAUSE = 320;

/** When each line starts and ends typing. */
function schedule(lines: Line[]) {
  let at = TYPE_START;
  return lines.map((line, i) => {
    const len = line.segs.reduce((s, g) => s + g.text.length, 0);
    const pre = i === 0 ? PRE_TYPED : 0;
    const start = at;
    const end = start + (len - pre) * line.msPerChar;
    at = end + (i === 0 ? CMD_PAUSE : LINE_PAUSE);
    return { start, end, len, pre };
  });
}

function Cursor({ on }: { on: boolean }) {
  return (
    <span
      style={{
        display: "inline-block",
        width: FONT * 0.6,
        height: FONT * 1.1,
        verticalAlign: "-0.2em",
        background: C.prompt,
        opacity: on ? 1 : 0,
      }}
    />
  );
}

/** Pendulum swing of the hanging mascot after it drops (degrees). */
function hangSwing(t: number, dropAt: number) {
  const s = t - dropAt;
  const idle = 2 * Math.sin(t / 650);
  if (s <= 0) return idle;
  return 10 * Math.exp(-s / 900) * Math.sin((2 * Math.PI * s) / 1100) + idle;
}

const HANG_SIZE = 300;
const GRIP_X = 900;

export function TechHero({ member, t }: { member: Member; t: number }) {
  const lines = buildLines(member);
  const times = schedule(lines);
  const doneAt = times[times.length - 1].end + LINE_PAUSE;
  const first = (member.firstName ?? "").trim().split(/\s+/)[0]?.toLowerCase() || "member";
  const title = `${clip(first, 12)}@devs: ~/wrapped`;

  const winK = easeOutCubic(progressBetween(t, 0, 500));
  const blink = Math.floor(t / 530) % 2 === 0;

  // Mascot slides down from behind the window once the command has run.
  const dropAt = times[0].end + 200;
  const drop = easeOutBack(progressBetween(t, dropAt, 600));
  const hangTop = WIN.top + WIN.height - HANG_SIZE * 0.11 - 22;

  // Which line is being typed (cursor follows it).
  let activeLine = -1;
  times.forEach((tm, i) => {
    if (t >= (i === 0 ? 0 : tm.start)) activeLine = i;
  });
  const finished = t >= doneAt;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: winK,
        transform: `translateY(${(1 - winK) * 50}px)`,
      }}
    >
      {/* Behind the window: hidden until it drops. */}
      <Mascot
        pose="hang"
        left={GRIP_X - HANG_SIZE * 0.69}
        top={hangTop}
        size={HANG_SIZE}
        style={{
          transformOrigin: "69% 11%",
          transform: `translateY(${(1 - drop) * -(HANG_SIZE + 20)}px) rotate(${hangSwing(t, dropAt + 400)}deg)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          ...WIN,
          borderRadius: 28,
          background: "#0F0C15",
          border: "4px solid #3A3644",
          boxShadow: "0 18px 0 rgba(15,8,30,0.55), 0 36px 70px rgba(10,0,30,0.45)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "relative",
            height: BAR_H,
            background: "#2A2732",
            borderBottom: "3px solid #3A3644",
          }}
        >
          {["#EF6F6C", "#F2B65A", COLORS.green].map((c, i) => (
            <div
              key={c}
              style={{
                position: "absolute",
                left: 34 + i * 50,
                top: (BAR_H - 30) / 2,
                width: 30,
                height: 30,
                background: c,
              }}
            />
          ))}
          <div
            style={{
              position: "absolute",
              right: 34,
              top: 0,
              lineHeight: `${BAR_H}px`,
              fontFamily: MONO_FONT,
              fontSize: 26,
              color: C.dim,
              letterSpacing: "0.04em",
            }}
          >
            {title}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: BODY_PAD.left,
            top: BAR_H + BODY_PAD.top,
            right: 30,
            fontFamily: MONO_FONT,
            fontSize: FONT,
            lineHeight: `${LINE_H}px`,
            whiteSpace: "pre",
          }}
        >
          {lines.map((line, i) => {
            const tm = times[i];
            if (i > activeLine) return null;
            const typed =
              i === 0 && t < tm.start
                ? tm.pre
                : Math.min(tm.len, tm.pre + Math.floor((t - tm.start) / line.msPerChar) + 1);
            let left = typed;
            return (
              <div key={i} style={{ height: LINE_H }}>
                {line.segs.map((seg, j) => {
                  const take = Math.max(0, Math.min(seg.text.length, left));
                  left -= take;
                  return (
                    <span key={j} style={{ color: seg.color }}>
                      {seg.text.slice(0, take)}
                    </span>
                  );
                })}
                {i === activeLine && !finished && (
                  <Cursor on={t < tm.start || typed >= tm.len ? blink : true} />
                )}
              </div>
            );
          })}
          {finished && (
            <div style={{ height: LINE_H }}>
              <span style={{ color: C.prompt }}>$ </span>
              <Cursor on={blink} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
