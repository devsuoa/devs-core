import React, { useCallback, useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { isFeatureEnabled } from "../lib/featureFlags";
import { fetchWrapped } from "../lib/wrappedController";
import { ANALYTICS_STARTED, capture } from "../lib/posthog";
import type { WrappedData } from "../lib/wrappedTypes";
import WrappedEmailForm, { type WrappedFormNotice } from "../components/wrapped/WrappedEmailForm";
import WrappedSlideshow from "../components/wrapped/WrappedSlideshow";
import { WRAPPED_START_ASSETS } from "../components/wrapped/slides";
import { loadAssets } from "../wrapped/engine/preload";
import WrappedErrorBoundary from "../components/wrapped/WrappedErrorBoundary";
import { reportWrappedCrash, takeCrashedWrappedSession } from "../lib/wrappedCrashMonitor";

type WrappedPageState =
  | { phase: "form"; notice: WrappedFormNotice }
  | { phase: "loading" }
  | { phase: "ready"; data: WrappedData };

/**
 * /wrapped: email form → slideshow on the same route.
 * The email is kept in component state only and never put in the URL.
 */
const WrappedExperience: React.FC = () => {
  const [state, setState] = useState<WrappedPageState>({ phase: "form", notice: null });
  const requestId = useRef(0);
  const visitTracked = useRef(false);
  // A slideshow from an earlier load of this tab that never closed: the tab
  // crashed or was killed. Taken once, before a new slideshow can start.
  const crashedSession = useRef<ReturnType<typeof takeCrashedWrappedSession> | undefined>(
    undefined,
  );
  if (crashedSession.current === undefined) crashedSession.current = takeCrashedWrappedSession();
  // Start downloading the opening slides' art as soon as the page opens; the
  // slideshow only starts once it has loaded. Later slides load as it plays.
  const assetsReady = useRef<Promise<void> | null>(null);

  useEffect(() => {
    assetsReady.current ??= loadAssets(WRAPPED_START_ASSETS);
  }, []);

  useEffect(() => {
    const trackVisit = () => {
      if (!visitTracked.current) visitTracked.current = Boolean(capture("wrapped_page_opened"));
      if (crashedSession.current && reportWrappedCrash(crashedSession.current)) {
        crashedSession.current = null;
      }
    };

    trackVisit();
    window.addEventListener(ANALYTICS_STARTED, trackVisit);
    return () => window.removeEventListener(ANALYTICS_STARTED, trackVisit);
  }, []);

  const trackSlide = useCallback(
    (slideId: string, position: number, total: number, period: string) => {
      capture("wrapped_slide_reached", {
        period,
        slide_id: slideId,
        slide_number: position,
        slide_count: total,
      });
    },
    [],
  );

  const lookup = useCallback(async (email: string) => {
    const id = ++requestId.current;
    setState({ phase: "loading" });
    assetsReady.current ??= loadAssets(WRAPPED_START_ASSETS);
    const [result] = await Promise.all([fetchWrapped(email), assetsReady.current]);
    if (id !== requestId.current) return;

    if (result.status === "ok") {
      setState({ phase: "ready", data: result.data });
      capture("wrapped_opened", { period: result.data.period.label });
    } else {
      setState({ phase: "form", notice: result.status });
    }
  }, []);

  // Closing clears the data and returns to the form.
  const close = useCallback(() => {
    requestId.current++;
    setState({ phase: "form", notice: null });
  }, []);

  if (state.phase === "ready") {
    return (
      <WrappedErrorBoundary onClose={close}>
        <WrappedSlideshow data={state.data} onClose={close} onSlideReached={trackSlide} />
      </WrappedErrorBoundary>
    );
  }

  return (
    <WrappedEmailForm
      loading={state.phase === "loading"}
      notice={state.phase === "form" ? state.notice : null}
      onSubmit={lookup}
    />
  );
};

const Wrapped: React.FC = () => {
  if (!isFeatureEnabled("wrapped_page_is_enabled")) {
    return <Navigate to="/404" replace />;
  }
  return <WrappedExperience />;
};

export default Wrapped;
