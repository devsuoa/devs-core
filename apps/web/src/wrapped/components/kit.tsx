import type { CSSProperties, ReactNode, Ref } from "react";
import { BODY_FONT, COLORS, DISPLAY_FONT, TEXT_FONT } from "../theme/fonts";
import { CenteredText } from "./Placed";
import { useExportMode } from "./exportMode";

/**
 * Shared building blocks for the personal slides, so every slide reads as one
 * system. All positions/sizes are canvas px on the fixed 1080x1920 canvas.
 */

export const CANVAS_CENTER_X = 540;

/** "YOUR FAVOURITE TEAM WAS" style heading: Pixelify Sans, bold, white, upper case. */
export function SlideHeading({
  top,
  children,
  size = 48,
  centerX = CANVAS_CENTER_X,
  color = COLORS.white,
}: {
  top: number;
  children: ReactNode;
  size?: number;
  centerX?: number;
  color?: string;
}) {
  return (
    <CenteredText
      centerX={centerX}
      top={top}
      style={{
        fontFamily: TEXT_FONT,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1.25,
        color,
        textTransform: "uppercase",
      }}
    >
      {children}
    </CenteredText>
  );
}

/** Sentence-case body copy in lilac (Rethink Sans). Wraps within `width`. */
export function Blurb({
  top,
  children,
  width = 880,
  size = 36,
  centerX = CANVAS_CENTER_X,
  color = COLORS.mist,
  weight = 500,
}: {
  top: number;
  children: ReactNode;
  width?: number;
  size?: number;
  centerX?: number;
  color?: string;
  weight?: number;
}) {
  return (
    <CenteredText
      centerX={centerX}
      top={top}
      width={width}
      style={{ fontFamily: BODY_FONT, fontWeight: weight, fontSize: size, lineHeight: 1.35, color }}
    >
      {children}
    </CenteredText>
  );
}

/**
 * Big extruded pixel word ("LET'S TALK ABOUT YOU", "INDUSTRY", "TOP"):
 * Silkscreen bold with a stepped drop shadow underneath. Silkscreen bold
 * advances ~0.875em per glyph, so a word is ~0.875 * size * length wide.
 */
export function PixelWord({
  children,
  centerX = CANVAS_CENTER_X,
  top,
  size,
  face = "#F4EEFF",
  shadow = COLORS.purple,
  depth,
  style,
}: {
  children: ReactNode;
  centerX?: number;
  top: number;
  size: number;
  face?: string;
  shadow?: string;
  /** Shadow depth, px. Defaults to ~8% of the size. */
  depth?: number;
  style?: CSSProperties;
}) {
  const d = Math.max(2, Math.round(depth ?? size * 0.08));
  const exporting = useExportMode();
  const copy = (dy: number) => (
    <span
      aria-hidden="true"
      style={{ position: "absolute", left: 0, right: 0, top: dy, color: shadow }}
    >
      {children}
    </span>
  );
  return (
    <CenteredText
      centerX={centerX}
      top={top}
      style={{
        fontFamily: DISPLAY_FONT,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1.1,
        color: face,
        textShadow: exporting
          ? undefined
          : `0 ${d}px 0 ${shadow}, 0 ${Math.round(d / 2)}px 0 ${shadow}`,
        ...style,
      }}
    >
      {exporting ? (
        // Safari's PNG capture drops text-shadow: draw the shadow as copies behind the face.
        <span style={{ position: "relative", display: "inline-block" }}>
          {copy(d)}
          {copy(Math.round(d / 2))}
          <span style={{ position: "relative" }}>{children}</span>
        </span>
      ) : (
        children
      )}
    </CenteredText>
  );
}

/** Width a PixelWord of `text` takes at `size` (Silkscreen bold ~0.875em per glyph). */
export const pixelWordWidth = (text: string, size: number) => text.length * size * 0.875;

/** Largest PixelWord size (<= max) that keeps `text` within `maxWidth`. */
export const fitPixelWord = (text: string, max: number, maxWidth: number) =>
  Math.min(max, Math.floor(maxWidth / (Math.max(1, text.length) * 0.875)));

/** Small pixel label ("ADMIT ONE", "JAN", "RANK"): Silkscreen regular, tracked out. */
export const pixelLabel = (size: number, color: string = COLORS.mist): CSSProperties => ({
  fontFamily: DISPLAY_FONT,
  fontWeight: 400,
  fontSize: size,
  lineHeight: 1.2,
  letterSpacing: "0.12em",
  color,
  textTransform: "uppercase",
});

/**
 * Dark rounded card with a gradient border, as on the stat cards. Place it
 * with left/top/width/height; children are positioned inside it (relative).
 */
export function Panel({
  left,
  top,
  width,
  height,
  children,
  border = ["#D478FB", "#666666"],
  fill = COLORS.card,
  radius = 64,
  style,
  ref,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  children?: ReactNode;
  /** Border gradient, top to bottom. */
  border?: readonly [string, string];
  fill?: string;
  radius?: number;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      style={{
        position: "absolute",
        left,
        top,
        width,
        height,
        borderRadius: radius,
        border: "5px solid transparent",
        background: `linear-gradient(${fill}, ${fill}) padding-box, linear-gradient(to bottom, ${border[0]}, ${border[1]}) border-box`,
        boxShadow: "0 18px 40px rgba(0,0,0,0.35)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ---------- The DEVS mascot (full body) ----------

const ROBOT_SRC = "/wrapped/kpop-choreos/robot.png";
/** 5-pose dancing sprite sheet: each pose is a 423x434 window into a 2172x724 sheet. */
const ROBOT_BOX = { width: 423, height: 434 };
const ROBOT_SHEET = { width: 2172, height: 724, top: -182 };
const ROBOT_POSE_X = [40, 441.5, 857.5, 1273, 1723.5];

export type MascotPose =
  /** Black suit, waving (public/branding/deva_wave.png). */
  | "wave"
  /** Hanging from one hand (intro slide art). */
  | "hang"
  /** Dance poses 0–4 from the K-pop slide's sprite sheet (black suit). */
  | "dance-0"
  | "dance-1"
  | "dance-2"
  | "dance-3"
  | "dance-4";

const STILL_SRC: Record<"wave" | "hang", string> = {
  wave: "/wrapped/mascot/wave.png",
  hang: "/wrapped/intro/hanging-deva.png",
};

export const MASCOT_PRELOAD = [STILL_SRC.wave, STILL_SRC.hang, ROBOT_SRC];

/**
 * The full-body DEVS mascot. `size` is the box width; stills are square,
 * dance poses keep the sheet's 423:434 aspect. Animate it with `style`
 * (transform) driven by the slide clock.
 */
export function Mascot({
  pose,
  left,
  top,
  size,
  style,
}: {
  pose: MascotPose;
  left: number;
  top: number;
  size: number;
  style?: CSSProperties;
}) {
  const base: CSSProperties = {
    position: "absolute",
    left,
    top,
    pointerEvents: "none",
    imageRendering: "pixelated",
    ...style,
  };
  if (pose === "wave" || pose === "hang") {
    return (
      <img
        src={STILL_SRC[pose]}
        alt=""
        draggable={false}
        style={{ ...base, width: size, height: size, maxWidth: "none" }}
      />
    );
  }
  const n = Number(pose.slice("dance-".length));
  const k = size / ROBOT_BOX.width;
  return (
    <div style={{ ...base, width: size, height: ROBOT_BOX.height * k, overflow: "hidden" }}>
      <img
        src={ROBOT_SRC}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          left: -ROBOT_POSE_X[n] * k,
          top: ROBOT_SHEET.top * k,
          width: ROBOT_SHEET.width * k,
          height: ROBOT_SHEET.height * k,
          maxWidth: "none",
        }}
      />
    </div>
  );
}

// ---------- Clock-driven animation helpers (pure functions of elapsed time) ----------

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeOutCubic = (t: number) => 1 - (1 - clamp01(t)) ** 3;
export const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp01(t);
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};
/** 0 → 1 over [startMs, startMs + durMs]. */
export const progressBetween = (elapsedMs: number, startMs: number, durMs: number) =>
  clamp01((elapsedMs - startMs) / durMs);

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
