import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "./theme/tokens.css";
import type { WrappedData } from "../lib/wrappedTypes";
import { CANVAS_HEIGHT, CANVAS_WIDTH, CanvasStage } from "./components/CanvasStage";
import { SlideSlot } from "./engine/SlideSlot";
import { StoryCard, StoryTruss } from "./engine/SharedElements";
import { TRANSITION_MS, sharedStateAt } from "./engine/transitions";
import type { SharedElementId, SlideTransition } from "./engine/transitions";
import { preloadImages } from "./engine/preload";
import { LiveClockProvider } from "./engine/Timeline";
import type { SlideConfig } from "./engine/SlideRegistry";

/** Comfortably past the longest transition before warming up upcoming slides. */
const PREPARE_AFTER_MS = 1000;
/** Slack past a transition's length before the outgoing slide is dropped regardless. */
const FINISH_FALLBACK_MS = 1500;

function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type StageState = {
  current: number;
  /** Each visit gets a fresh slide clock, including quick reversals. */
  visit: number;
  /** The outgoing slide, kept mounted underneath while a transition plays. */
  previous: number | null;
  transition: SlideTransition | null;
};

/**
 * Scale for the fixed 1080x1920 canvas to fit its container's width, so the
 * whole design fits inside the Wrapped frame. On taller phones the stage is
 * centered in the extra vertical space.
 */
function useFitWidthScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setScale(entry.contentRect.width / CANVAS_WIDTH);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, scale };
}

type Props = {
  /** The run of designed slides, in story order. */
  slides: SlideConfig[];
  /** Which of `slides` is showing; the slideshow owns navigation and autoplay. */
  index: number;
  data: WrappedData;
  /** Freeze every slide's animation clock (the story is paused). */
  paused?: boolean;
};

/**
 * Plays the designed slides (src/wrapped/slides) on their fixed
 * 1080x1920 canvas, scaled to the Wrapped frame's width. A trimmed-down version
 * of the design repo's StoryController: navigation comes from the slideshow,
 * while this handles each boundary's transition, the shared stat card and
 * spotlight truss, and warming up the next slides' art.
 */
export default function StoryStage({ slides, index, data, paused = false }: Props) {
  const { ref, scale } = useFitWidthScale();
  const [state, setState] = useState<StageState>({
    current: index,
    visit: 0,
    previous: null,
    transition: null,
  });

  // A new index starts that boundary's transition (owned by the later slide,
  // so going back replays it in reverse). Adjusted during render rather than
  // in an effect, so the new slide never flashes in without its transition.
  if (state.current !== index) {
    const adjacent = Math.abs(index - state.current) === 1;
    const kind =
      adjacent && !prefersReducedMotion()
        ? slides[Math.max(index, state.current)]?.transitionIn
        : undefined;
    const direction = index > state.current ? 1 : -1;
    setState(
      kind
        ? {
            current: index,
            visit: state.visit + 1,
            previous: state.current,
            transition: { kind, direction },
          }
        : { current: index, visit: state.visit + 1, previous: null, transition: null },
    );
  }

  const { current, visit, previous, transition } = state;

  // The outgoing slide stays mounted until the incoming one has landed
  // (onEntered), so a late-starting animation never uncovers an empty stage.
  // The timer is only a fallback in case the animation never reports in.
  const finishTransition = useCallback(
    () =>
      setState((s) => (s.visit === visit && s.previous !== null ? { ...s, previous: null } : s)),
    [visit],
  );
  useEffect(() => {
    if (previous === null || !transition) return;
    const timer = window.setTimeout(
      finishTransition,
      TRANSITION_MS[transition.kind] + FINISH_FALLBACK_MS,
    );
    return () => window.clearTimeout(timer);
  }, [previous, transition, finishTransition]);

  /** Each slide's start on the run's timeline (sum of the durations before it). */
  const offsetsMs = useMemo(() => {
    let total = 0;
    return slides.map((s) => {
      const start = total;
      total += s.durationMs;
      return start;
    });
  }, [slides]);

  // Warm up this and the next slide's art while this one plays, so its images
  // are decoded before its transition starts. Only one ahead: warming two ahead
  // held too much decoded art at once for lower-memory phones.
  useEffect(() => {
    const upcoming = [current, current + 1].map((i) => slides[i]).filter(Boolean);
    for (const s of upcoming) {
      if (s.component.preload) preloadImages(s.component.preload);
    }
    // Heavier prep (e.g. physics) waits until the transition has finished and
    // the page is idle, so it never hitches an animation.
    const prepare = () => {
      for (const s of upcoming) s.component.prepare?.(s.durationMs);
    };
    let idleHandle: number | undefined;
    const settleTimer = window.setTimeout(() => {
      idleHandle = window.requestIdleCallback
        ? window.requestIdleCallback(prepare)
        : window.setTimeout(prepare, 0);
    }, PREPARE_AFTER_MS);
    return () => {
      window.clearTimeout(settleTimer);
      if (idleHandle !== undefined) (window.cancelIdleCallback ?? window.clearTimeout)(idleHandle);
    };
  }, [slides, current]);

  if (!slides[current]) return null;

  const leavingIndex =
    previous !== null && previous !== current && slides[previous] ? previous : null;
  const transitioning = leavingIndex !== null;
  const mounted = leavingIndex !== null ? [leavingIndex, current] : [current];
  const transitionS = transitioning && transition ? TRANSITION_MS[transition.kind] / 1000 : 0;
  const sharedProps = (id: SharedElementId) => ({
    state: sharedStateAt(slides, current, id),
    durationS: transitionS,
    appearing: leavingIndex === null || !slides[leavingIndex].shared?.[id],
  });

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden bg-black">
      {scale > 0 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            transform: `translate(-50%, -50%) scale(${scale})`,
            transformOrigin: "center center",
          }}
        >
          <LiveClockProvider paused={paused}>
            <CanvasStage>
              {mounted.map((i) => (
                <SlideSlot
                  key={i === current ? visit : visit - 1}
                  slide={slides[i]}
                  data={data}
                  offsetMs={offsetsMs[i]}
                  leaving={i !== current}
                  transition={transitioning ? transition : null}
                  animateIn={transitioning && i === current}
                  onEntered={finishTransition}
                />
              ))}
              <StoryTruss {...sharedProps("truss")} />
              <StoryCard {...sharedProps("card")} />
            </CanvasStage>
          </LiveClockProvider>
        </div>
      ) : null}
    </div>
  );
}
