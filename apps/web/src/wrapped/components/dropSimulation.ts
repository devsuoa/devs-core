/**
 * Lives outside the component so slides can simulate ahead of time (`prepare`) instead of
 * stalling on mount.
 */
import type { ReactNode } from "react";
import Matter from "matter-js";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./CanvasStage";

export interface DropBody {
  shape: "circle" | "rect";
  /** Body size in canvas px. For circles, width is the diameter. */
  width: number;
  height: number;
  x: number;
  y: number;
  angle?: number;
  content: ReactNode;
}

export const STEP_MS = 1000 / 60;
const WALL = 400;

export interface DropOptions {
  floorY?: number;
  floorOpensAtMs?: number;
}

function simulate(
  bodies: DropBody[],
  frames: number,
  { floorY = CANVAS_HEIGHT, floorOpensAtMs }: DropOptions,
): Float32Array {
  const engine = Matter.Engine.create({ gravity: { x: 0, y: 1.8 } });
  const material = { restitution: 0.25, friction: 0.5, frictionAir: 0.008 };

  const floor = Matter.Bodies.rectangle(
    CANVAS_WIDTH / 2,
    floorY + WALL / 2,
    CANVAS_WIDTH + WALL * 2,
    WALL,
    { isStatic: true },
  );
  const bounds = [
    floor,
    Matter.Bodies.rectangle(-WALL / 2, 0, WALL, CANVAS_HEIGHT * 6, { isStatic: true }),
    Matter.Bodies.rectangle(CANVAS_WIDTH + WALL / 2, 0, WALL, CANVAS_HEIGHT * 6, {
      isStatic: true,
    }),
  ];
  const dynamic = bodies.map((b) => {
    const angle = ((b.angle ?? 0) * Math.PI) / 180;
    return b.shape === "circle"
      ? Matter.Bodies.circle(b.x, b.y, b.width / 2, { ...material, angle })
      : Matter.Bodies.rectangle(b.x, b.y, b.width, b.height, {
          ...material,
          angle,
          chamfer: { radius: 12 },
        });
  });
  Matter.Composite.add(engine.world, [...bounds, ...dynamic]);

  const openFrame = floorOpensAtMs === undefined ? Infinity : Math.round(floorOpensAtMs / STEP_MS);
  const out = new Float32Array(frames * bodies.length * 3);
  for (let f = 0; f < frames; f++) {
    if (f === openFrame) Matter.Composite.remove(engine.world, floor);
    dynamic.forEach((body, i) => {
      const o = (f * bodies.length + i) * 3;
      out[o] = body.position.x;
      out[o + 1] = body.position.y;
      out[o + 2] = body.angle;
    });
    Matter.Engine.update(engine, STEP_MS);
  }
  return out;
}

const tracks = new WeakMap<DropBody[], Map<string, Float32Array>>();

export function getDropTrack(
  bodies: DropBody[],
  durationMs: number,
  options: DropOptions = {},
): Float32Array {
  const frames = dropFrameCount(durationMs);
  const key = `${frames}:${options.floorY ?? CANVAS_HEIGHT}:${options.floorOpensAtMs ?? "closed"}`;
  let byKey = tracks.get(bodies);
  if (!byKey) tracks.set(bodies, (byKey = new Map()));
  let track = byKey.get(key);
  if (!track) byKey.set(key, (track = simulate(bodies, frames, options)));
  return track;
}

export function dropFrameCount(durationMs: number): number {
  return Math.ceil(durationMs / STEP_MS) + 1;
}
