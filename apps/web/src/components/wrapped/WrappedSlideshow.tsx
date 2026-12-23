import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type { WrappedData } from "../../lib/wrappedTypes";
import { WRAPPED_EXPORT_LAYOUT, saveWrappedPng } from "../../lib/wrappedExport";
import WrappedCanvas from "./WrappedCanvas";
import { WRAPPED_SLIDES } from "./slides";
import StoryStage from "../../wrapped/StoryStage";
import { CANVAS_HEIGHT, CANVAS_WIDTH, CanvasStage } from "../../wrapped/components/CanvasStage";
import { RecapExport } from "../../wrapped/slides/personal/RecapSlide";
import { WrappedActionsContext, type WrappedActions } from "../../wrapped/engine/actions";
import {
  clearWrappedMarker,
  markWrappedExporting,
  markWrappedSlide,
  watchWrappedSession,
} from "../../lib/wrappedCrashMonitor";

type Props = {
  data: WrappedData;
  onClose: () => void;
  onSlideReached?: (slideId: string, position: number, total: number, period: string) => void;
};

const INTERACTIVE_SELECTOR = "button, a, input, select, textarea, [role='button']";

export default function WrappedSlideshow({ data, onClose, onSlideReached }: Props) {
  const slides = WRAPPED_SLIDES;
  const lastIndex = slides.length - 1;

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  /** How far through its hold the current slide is (0..1), for the progress bar. */
  const [progress, setProgress] = useState({ index: 0, value: 0 });
  /** Time the current slide has played, kept across pauses; reset when `index` changes. */
  const elapsed = useRef({ index: 0, ms: 0 });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const furthestSlide = useRef(-1);

  // Crash detection: remember the slide showing, and forget it on a normal close.
  useEffect(() => {
    markWrappedSlide({
      period: data.period.label,
      slideId: slides[index].id,
      slideNumber: index + 1,
      slideCount: slides.length,
    });
  }, [data.period.label, index, slides]);
  useEffect(() => {
    const stopWatching = watchWrappedSession();
    return () => {
      stopWatching();
      clearWrappedMarker();
    };
  }, []);

  useEffect(() => {
    if (!onSlideReached || index <= furthestSlide.current) return;
    furthestSlide.current = index;
    onSlideReached(slides[index].id, index + 1, slides.length, data.period.label);
  }, [data.period.label, index, onSlideReached, slides]);

  const goNext = useCallback(() => setIndex((i) => Math.min(lastIndex, i + 1)), [lastIndex]);
  /** Jump to a slide with a fresh hold. Without the reset, returning to a slide
   *  that already played out would find its time used up and skip straight on. */
  const goTo = useCallback((target: number) => {
    elapsed.current = { index: target, ms: 0 };
    setIndex(target);
  }, []);
  const navigate = useCallback(
    (direction: -1 | 1) => {
      const target = index + direction;
      if (target < 0 || target > lastIndex) return;
      setPlaying(true);
      goTo(target);
    },
    [index, lastIndex, goTo],
  );

  const togglePlay = useCallback(() => {
    // On the finished last slide, play restarts the story.
    if (!playing && index === lastIndex) goTo(0);
    setPlaying(!playing);
  }, [playing, index, lastIndex, goTo]);

  // Auto-advance, and the progress bar's fill, off one clock. Pausing keeps
  // the time played so far; navigating restarts it. Stops on the last slide.
  useEffect(() => {
    if (!playing) return;
    if (index >= lastIndex) {
      setPlaying(false);
      return;
    }
    const holdMs = slides[index].durationMs;
    if (elapsed.current.index !== index) elapsed.current = { index, ms: 0 };

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      elapsed.current.ms += now - last;
      last = now;
      const value = Math.min(1, elapsed.current.ms / holdMs);
      setProgress({ index, value });
      if (value >= 1) {
        goNext();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, playing, lastIndex, goNext, slides]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const onInteractive = Boolean(target?.closest?.(INTERACTIVE_SELECTOR));
      switch (e.key) {
        case "ArrowRight":
          e.preventDefault();
          navigate(1);
          break;
        case "ArrowLeft":
          e.preventDefault();
          navigate(-1);
          break;
        case " ":
        case "Spacebar":
          if (onInteractive) return;
          e.preventDefault();
          togglePlay();
          break;
        case "Escape":
          e.preventDefault();
          onClose();
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, togglePlay, onClose]);

  const onTap = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest(INTERACTIVE_SELECTOR)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width / 2) {
      navigate(-1);
    } else {
      navigate(1);
    }
  };

  const onSave = useCallback(async () => {
    if (!exportRef.current || saving) return;
    setSaving(true);
    setSaveError(null);
    markWrappedExporting(true);
    try {
      await saveWrappedPng(exportRef.current, data.period.label);
    } catch (err) {
      console.error("Wrapped export failed:", err);
      setSaveError("Couldn't save the image. Please try again.");
    } finally {
      markWrappedExporting(false);
      setSaving(false);
    }
  }, [saving, data.period.label]);

  const replay = useCallback(() => {
    goTo(0);
    setPlaying(true);
  }, [goTo]);

  const actions = useMemo<WrappedActions>(
    () => ({ onShare: onSave, sharing: saving, shareError: saveError, onReplay: replay }),
    [onSave, saving, saveError, replay],
  );

  // The off-screen export copy of the recap is only mounted from the slide
  // before the recap on (so its images have loaded by the time Save is
  // pressed). Keeping it mounted for the whole story held its art in memory
  // from the first slide.
  const showExport = index >= lastIndex - 1 || saving;

  return (
    <WrappedCanvas
      offscreen={
        // Off-screen copy of the recap used only for PNG export (no controls).
        showExport && (
          <div
            aria-hidden="true"
            style={{
              position: "fixed",
              left: -10000,
              top: 0,
              pointerEvents: "none",
            }}
          >
            <div
              ref={exportRef}
              className="relative overflow-hidden bg-black"
              style={{ width: WRAPPED_EXPORT_LAYOUT.width, height: WRAPPED_EXPORT_LAYOUT.height }}
            >
              {/* The designed recap at its native 1080x1920, scaled to the export layout. */}
              <div
                style={{
                  width: CANVAS_WIDTH,
                  height: CANVAS_HEIGHT,
                  transform: `scale(${WRAPPED_EXPORT_LAYOUT.width / CANVAS_WIDTH})`,
                  transformOrigin: "top left",
                }}
              >
                <CanvasStage>
                  <RecapExport data={data} />
                </CanvasStage>
              </div>
            </div>
          </div>
        )
      }
    >
      {/* Slide + tap zones (left half = back, right half = next) */}
      <div
        className="absolute inset-0 pt-16"
        onClick={onTap}
        role="group"
        aria-roledescription="slide"
        aria-label={`Slide ${index + 1} of ${slides.length}`}
      >
        {/* Full-bleed under the controls; stays mounted so each boundary gets its transition. */}
        <WrappedActionsContext.Provider value={actions}>
          {/* Pausing freezes the slide's animation too, except on the last slide, where
              autoplay stops by itself and the recap still has to finish building in. */}
          <StoryStage
            slides={slides}
            index={index}
            data={data}
            paused={!playing && index !== lastIndex}
          />
        </WrappedActionsContext.Provider>
      </div>

      {/* Controls overlay */}
      <div className="absolute inset-x-0 top-0 z-10 flex flex-col gap-2 px-3 pt-3">
        <div className="flex gap-1" aria-hidden="true">
          {slides.map((s, i) => {
            const fill =
              i < index || (i === index && index === lastIndex)
                ? 1
                : i === index && progress.index === index
                  ? progress.value
                  : 0;
            return (
              <div key={s.id} className="h-1 flex-1 overflow-hidden bg-white/30">
                <div className="h-full bg-white" style={{ width: `${fill * 100}%` }} />
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between text-sm">
          <span aria-live="polite">
            {index + 1} / {slides.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? "Pause slideshow" : "Play slideshow"}
              className="px-2 py-1"
            >
              {playing ? "❚❚" : "▶"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Wrapped"
              className="px-2 py-1"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    </WrappedCanvas>
  );
}
