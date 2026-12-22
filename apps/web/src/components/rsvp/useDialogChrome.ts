import React, { useEffect, useRef, useState } from "react";

/**
 * How the RSVP dialog sits on the page: it stops the page scrolling behind it, and decides when a
 * tap outside or Escape may close it (never while submitting, never on phones).
 */
export function useDialogChrome(open: boolean, loading: boolean, onClose: () => void) {
  /** Desktop / mouse-primary: allow tap-outside to close. Touch-primary (typical phones): off — avoids Android/iOS stray events while typing or scrolling. */
  const [backdropTapDismiss, setBackdropTapDismiss] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches,
  );
  /** Tailwind `md` breakpoint: phones / narrow layouts only dismiss via explicit cancel (no backdrop, no Escape). */
  const [narrowViewport, setNarrowViewport] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches,
  );
  /** Backdrop + Escape dismiss — disabled on mobile-sized viewports and on touch-primary wide screens. */
  const allowChromeDismiss = backdropTapDismiss && !narrowViewport;
  /** Only close on backdrop when press started and ended on overlay — extra guard when backdrop tap is enabled. */
  const backdropCloseGestureRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const sync = () => setBackdropTapDismiss(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setNarrowViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  /** Stop page scroll behind the modal (especially on mobile). */
  useEffect(() => {
    if (!open) return;

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [open]);

  const onBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!allowChromeDismiss || loading) return;
    if (e.target === e.currentTarget) {
      backdropCloseGestureRef.current = true;
    }
  };

  const onBackdropPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      allowChromeDismiss &&
      backdropCloseGestureRef.current &&
      e.target === e.currentTarget &&
      !loading
    ) {
      onClose();
    }
    backdropCloseGestureRef.current = false;
  };

  const onBackdropPointerCancel = () => {
    backdropCloseGestureRef.current = false;
  };

  return {
    allowChromeDismiss,
    onBackdropPointerDown,
    onBackdropPointerUp,
    onBackdropPointerCancel,
  };
}
