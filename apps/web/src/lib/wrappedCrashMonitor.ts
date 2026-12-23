import { capture, getAnalytics } from "./posthog";

/**
 * Detects Wrapped sessions that died mid-slideshow.
 *
 * When a phone runs out of memory, the browser kills or reloads the tab
 * without firing any error, so nothing can be reported at the time. Instead,
 * the slideshow keeps a marker in sessionStorage (current slide, timings)
 * while it plays and removes it when it closes normally. If the marker is
 * still there the next time /wrapped loads in that tab, the last slideshow
 * crashed, and it is reported then as `wrapped_crash_detected`.
 *
 * sessionStorage can be missing or throw (private mode, blocked storage),
 * so every access is guarded and failures are ignored.
 */

const MARKER_KEY = "devs_wrapped_in_progress";

type Marker = {
  period: string;
  slideId: string;
  slideNumber: number;
  slideCount: number;
  startedAt: number;
  slideAt: number;
  /** The tab was hidden at some point, so iOS may have evicted it in the background. */
  backgrounded: boolean;
  /** A PNG export was running. */
  exporting: boolean;
};

function read(): Marker | null {
  try {
    const raw = sessionStorage.getItem(MARKER_KEY);
    return raw ? (JSON.parse(raw) as Marker) : null;
  } catch {
    return null;
  }
}

function write(marker: Marker) {
  try {
    sessionStorage.setItem(MARKER_KEY, JSON.stringify(marker));
  } catch {
    // Storage unavailable: crash detection is best-effort.
  }
}

function update(patch: Partial<Marker>) {
  const marker = read();
  if (marker) write({ ...marker, ...patch });
}

/** Records the slide now showing. Starts a new marker when none exists. */
export function markWrappedSlide(slide: {
  period: string;
  slideId: string;
  slideNumber: number;
  slideCount: number;
}) {
  const now = Date.now();
  const existing = read();
  write({
    backgrounded: false,
    exporting: false,
    ...existing,
    ...slide,
    startedAt: existing?.startedAt ?? now,
    slideAt: now,
  });
}

export function markWrappedExporting(exporting: boolean) {
  update({ exporting });
}

/** The slideshow closed normally (or its error was already reported). */
export function clearWrappedMarker() {
  try {
    sessionStorage.removeItem(MARKER_KEY);
  } catch {
    // Ignore.
  }
}

/**
 * Watches the open slideshow: notes when the tab is hidden, and reports
 * uncaught errors and rejections that happen while it plays. Returns a cleanup.
 */
export function watchWrappedSession(): () => void {
  const onVisibility = () => {
    if (document.visibilityState === "hidden") update({ backgrounded: true });
  };
  const onError = (event: ErrorEvent) => {
    reportWrappedError(event.error ?? event.message, "window_error");
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    reportWrappedError(event.reason, "unhandled_rejection");
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}

export function reportWrappedError(error: unknown, source: string) {
  const marker = read();
  getAnalytics()?.captureException(error, {
    wrapped_source: source,
    period: marker?.period,
    slide_id: marker?.slideId,
    slide_number: marker?.slideNumber,
  });
}

/**
 * Takes the marker left by a slideshow that never closed, if any. Call once
 * when /wrapped loads, before a new slideshow can start.
 */
export function takeCrashedWrappedSession(): Marker | null {
  const marker = read();
  if (marker) clearWrappedMarker();
  return marker;
}

/** Sends a crashed session to PostHog. Returns whether it was sent. */
export function reportWrappedCrash(marker: Marker): boolean {
  const now = Date.now();
  return Boolean(
    capture("wrapped_crash_detected", {
      period: marker.period,
      slide_id: marker.slideId,
      slide_number: marker.slideNumber,
      slide_count: marker.slideCount,
      seconds_on_slide: Math.round((now - marker.slideAt) / 1000),
      seconds_since_start: Math.round((now - marker.startedAt) / 1000),
      backgrounded: marker.backgrounded,
      exporting: marker.exporting,
      device_memory_gb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
      device_pixel_ratio: window.devicePixelRatio,
      screen_width: window.screen?.width,
      screen_height: window.screen?.height,
    }),
  );
}
