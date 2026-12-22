import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import Lenis from "lenis";

import "lenis/dist/lenis.css";
import "./main.css";
import App from "./App";
import "./lib/posthog";

// After a deploy, an open tab asks for page files that no longer exist. Reload to get the new ones,
// at most once every 10 seconds so a file that is really missing can't cause a reload loop.
window.addEventListener("vite:preloadError", (event) => {
  const last = Number(sessionStorage.getItem("reloadedForNewVersion") ?? 0);
  if (Date.now() - last < 10_000) return;
  sessionStorage.setItem("reloadedForNewVersion", String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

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
