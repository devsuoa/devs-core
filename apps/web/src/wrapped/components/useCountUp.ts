import { useState } from "react";
import gsap from "gsap";
import { useSlideTimeline } from "../engine/Timeline";

/**
 * A GSAP-tweened proxy rather than a component-owned timer, so it stays frame-identical whether
 * scrubbed live or by the stepped render clock.
 */
export function useCountUp(durationMs: number, startMs = 300): number {
  const [progress, setProgress] = useState(0);

  useSlideTimeline((duration) => {
    const tl = gsap.timeline();
    const proxy = { p: 0 };
    const startS = startMs / 1000;
    tl.to(
      proxy,
      {
        p: 1,
        duration: Math.max(0.4, duration / 1000 - 1.1 - startS),
        ease: "power1.out",
        onUpdate: () => setProgress(proxy.p),
      },
      startS,
    );
    return tl;
  }, durationMs);

  return progress;
}

export function countUpValue(value: number, progress: number): string {
  return String(Math.round(Math.max(0, Math.min(1, progress)) * value));
}
