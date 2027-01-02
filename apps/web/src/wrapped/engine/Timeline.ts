import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
// Side-effect-only: pulls in gsap's ambient `namespace gsap { ... }` types
// (used below as `gsap.core.Timeline`) without binding a local `gsap` name
// or including the runtime in this module's output.
import type {} from "gsap";

/**
 * Slide components must NEVER call requestAnimationFrame or Date.now() directly: they read
 * elapsed time via `useSlideClock`, so a slide renders identically live or under the stepped
 * clock.
 */

interface LiveClockValue {
  mode: "live";
  paused?: boolean;
}

interface SteppedClockValue {
  mode: "stepped";
  elapsedMs: number;
}

type ClockContextValue = LiveClockValue | SteppedClockValue;

const ClockContext = createContext<ClockContextValue>({ mode: "live" });

export function LiveClockProvider({
  paused = false,
  children,
}: {
  paused?: boolean;
  children: ReactNode;
}) {
  return createElement(ClockContext.Provider, { value: { mode: "live", paused } }, children);
}

export function SteppedClockProvider({
  elapsedMs,
  children,
}: {
  elapsedMs: number;
  children: ReactNode;
}) {
  return createElement(ClockContext.Provider, { value: { mode: "stepped", elapsedMs } }, children);
}

export function useSlideClock(durationMs: number): number {
  const clock = useContext(ClockContext);
  const paused = clock.mode === "live" && clock.paused === true;
  const [liveElapsedMs, setLiveElapsedMs] = useState(0);
  const elapsedRef = useRef(0);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    elapsedRef.current = 0;
    setLiveElapsedMs(0);
  }, [durationMs]);

  useEffect(() => {
    if (clock.mode !== "live" || paused) return;
    let last: number | null = null;

    const tick = (now: number) => {
      if (last !== null)
        elapsedRef.current = Math.min(elapsedRef.current + (now - last), durationMs);
      last = now;
      setLiveElapsedMs(elapsedRef.current);
      if (elapsedRef.current < durationMs) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [clock.mode, paused, durationMs]);

  return clock.mode === "stepped" ? clock.elapsedMs : liveElapsedMs;
}

/**
 * Where this slide starts on the whole story's timeline (sum of the
 * durations before it). Only for visuals that should read as one continuous
 * world across slides — e.g. PixelBackground's checker drift, so two slides
 * crossfading over each other show the same checker, not a doubled one.
 */
const SlideTimeOffsetContext = createContext(0);

export function SlideTimeOffsetProvider({
  offsetMs,
  children,
}: {
  offsetMs: number;
  children: ReactNode;
}) {
  return createElement(SlideTimeOffsetContext.Provider, { value: offsetMs }, children);
}

export function useSlideTimeOffset(): number {
  return useContext(SlideTimeOffsetContext);
}

export type SlideTimelineFactory = (durationMs: number) => gsap.core.Timeline;

export interface SlideTimelineHandle {
  timeline: gsap.core.Timeline;
  seek(elapsedMs: number): void;
  destroy(): void;
}

export function createSlideTimeline(
  factory: SlideTimelineFactory,
  durationMs: number,
): SlideTimelineHandle {
  const timeline = factory(durationMs);
  timeline.pause(0);

  return {
    timeline,
    seek(elapsedMs: number) {
      const clampedSeconds = Math.max(0, Math.min(elapsedMs, durationMs)) / 1000;
      timeline.seek(clampedSeconds, false);
    },
    destroy() {
      timeline.revert();
    },
  };
}

/** `factory` should be stable: wrap it in `useCallback`/`useMemo` at the call site. */
export function useSlideTimeline(
  factory: SlideTimelineFactory,
  durationMs: number,
): gsap.core.Timeline | null {
  const elapsedMs = useSlideClock(durationMs);
  const handleRef = useRef<SlideTimelineHandle | null>(null);
  const [, forceUpdate] = useState(0);

  useLayoutEffect(() => {
    handleRef.current = createSlideTimeline(factory, durationMs);
    forceUpdate((n) => n + 1);
    return () => {
      handleRef.current?.destroy();
      handleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationMs]);

  useLayoutEffect(() => {
    handleRef.current?.seek(elapsedMs);
  }, [elapsedMs, durationMs]);

  return handleRef.current?.timeline ?? null;
}

export function applyEnterExit(
  timeline: gsap.core.Timeline,
  targets: gsap.TweenTarget,
  durationMs: number,
  opts: { enterMs?: number; exitMs?: number; delayMs?: number } = {},
): void {
  const enterS = (opts.enterMs ?? 700) / 1000;
  const exitS = (opts.exitMs ?? 700) / 1000;
  const delayS = (opts.delayMs ?? 0) / 1000;
  const totalS = durationMs / 1000;

  // fromTo with explicit endpoints on both sides — not .from()/.to(), which
  // infer the "other" endpoint from the target's current inline style. That
  // inference breaks the moment a tween is torn down and rebuilt against the
  // same DOM node (e.g. React StrictMode's dev-mode double-invoke of
  // effects): killing the first tween leaves opacity:0 sitting in the
  // element's style, so a freshly-created .from() reads that as its "to"
  // value and animates 0 -> 0, i.e. nothing visibly renders.
  timeline.fromTo(
    targets,
    { opacity: 0, y: 40 },
    { opacity: 1, y: 0, duration: enterS, ease: "power2.out" },
    delayS,
  );
  // immediateRender: false — otherwise this exit tween stamps its opacity:1
  // start state on creation, un-hiding targets that are still waiting out
  // `delayMs` before their enter.
  timeline.fromTo(
    targets,
    { opacity: 1, y: 0 },
    { opacity: 0, y: -40, duration: exitS, ease: "power2.in", immediateRender: false },
    Math.max(delayS + enterS, totalS - exitS),
  );
}
