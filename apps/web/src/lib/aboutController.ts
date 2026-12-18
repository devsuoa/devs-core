import { gsap } from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function initAboutHorizontalScroll(containerEl: HTMLElement, trackEl: HTMLElement) {
  const getDistance = () => Math.max(0, trackEl.scrollWidth - window.innerWidth);

  const ctx = gsap.context(() => {
    gsap.to(trackEl, {
      x: () => -getDistance(),
      ease: "none",
      scrollTrigger: {
        trigger: containerEl,
        start: "top top",
        end: () => `+=${getDistance()}`,
        scrub: 1,
        pin: true,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      },
    });
  }, containerEl);

  // The photos load after the page is laid out, so the strip only reaches its full width then:
  // measure again whenever a photo changes size, or the strip would never move.
  const resized = new ResizeObserver(() => ScrollTrigger.refresh());
  for (const slide of trackEl.children) resized.observe(slide);

  return () => {
    resized.disconnect();
    ctx.revert();
  };
}
