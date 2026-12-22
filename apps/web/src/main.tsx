import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import Lenis from "lenis";

import "lenis/dist/lenis.css";
import "./main.css";
import App from "./App";
import "./lib/posthog";

// Smooth scrolling. Bundled from npm (it used to load from unpkg with no integrity check).
new Lenis({
  autoRaf: true,
  autoToggle: true,
  anchors: true,
  allowNestedScroll: true,
  naiveDimensions: true,
  stopInertiaOnNavigate: true,
  lerp: 0.15,
  wheelMultiplier: 1.2,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

Promise.all([
  document.fonts ? document.fonts.ready : Promise.resolve(),
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  ),
]).then(() => {
  window.dispatchEvent(new Event("app-ready"));
});
