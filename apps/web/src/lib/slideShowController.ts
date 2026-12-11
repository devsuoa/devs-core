import { useEffect, useState } from "react";

const SLIDES = [
  "/home/slideshow/7.png",
  "/home/slideshow/1.png",
  "/home/slideshow/2.png",
  "/home/slideshow/3.png",
  "/home/slideshow/4.png",
  "/home/slideshow/5.png",
  "/home/slideshow/6.png",
];

const INTERVAL_MS = 3000;

export function useSlideShowController() {
  const [index, setIndex] = useState(0);
  // stopped: the play/pause button (starts stopped for reduced motion). held: hover or focus.
  const [stopped, setStopped] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  );
  const [held, setHeld] = useState(false);
  const playing = !stopped && !held;

  useEffect(() => {
    if (!playing) return;
    const interval = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), INTERVAL_MS);
    return () => clearInterval(interval);
  }, [playing]);

  return {
    slide: SLIDES[index],
    index,
    total: SLIDES.length,
    stopped,
    next: () => setIndex((i) => (i + 1) % SLIDES.length),
    prev: () => setIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length),
    pause: () => setHeld(true),
    resume: () => setHeld(false),
    toggle: () => setStopped((s) => !s),
  };
}
