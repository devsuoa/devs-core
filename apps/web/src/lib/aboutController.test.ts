import { afterEach, expect, it, vi } from "vitest";
import ScrollTrigger from "gsap/ScrollTrigger";
import { initAboutHorizontalScroll } from "./aboutController";

afterEach(() => vi.unstubAllGlobals());

it("measures the strip again when its photos change size, and stops on cleanup", () => {
  let onResize = () => {};
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    vi.fn(function (this: unknown, cb: () => void) {
      onResize = cb;
      return { observe, disconnect };
    }),
  );
  const refresh = vi.spyOn(ScrollTrigger, "refresh").mockImplementation(() => {});
  const container = document.createElement("section");
  const track = document.createElement("div");
  track.append(document.createElement("div"), document.createElement("div"));
  container.append(track);
  document.body.append(container);

  // The photos haven't loaded yet, so the strip is no wider than the screen.
  const stop = initAboutHorizontalScroll(container, track);
  expect(observe).toHaveBeenCalledTimes(2);

  onResize();
  expect(refresh).toHaveBeenCalled();

  stop();
  expect(disconnect).toHaveBeenCalled();
  container.remove();
});
