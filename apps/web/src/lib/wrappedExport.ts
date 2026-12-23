import { toBlob } from "html-to-image";
import {
  WRAPPED_ASPECT_RATIO,
  WRAPPED_EXPORT_LAYOUT_WIDTH_PX,
  WRAPPED_EXPORT_WIDTH_PX,
} from "./wrappedConstants";

export function wrappedExportFileName(periodLabel: string): string {
  const slug = periodLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `devs-wrapped-${slug || "recap"}.png`;
}

/** Layout size (CSS px) of the off-screen node that gets captured. */
export const WRAPPED_EXPORT_LAYOUT = {
  width: WRAPPED_EXPORT_LAYOUT_WIDTH_PX,
  height: Math.round(WRAPPED_EXPORT_LAYOUT_WIDTH_PX / WRAPPED_ASPECT_RATIO),
};

async function renderPng(node: HTMLElement): Promise<Blob> {
  if (document.fonts) {
    await document.fonts.ready;
  }

  const options = {
    width: WRAPPED_EXPORT_LAYOUT.width,
    height: WRAPPED_EXPORT_LAYOUT.height,
    pixelRatio: WRAPPED_EXPORT_WIDTH_PX / WRAPPED_EXPORT_LAYOUT.width,
    backgroundColor: "#000000",
    // Assets are same-origin and versioned by deploy, so no cache busting. With
    // it on, every pass re-downloaded and re-encoded every image, a big memory
    // spike on phones.
    cacheBust: false,
  };

  // Safari only paints the images (mascot, background canvas) into the capture
  // once they have been decoded by an earlier pass, so the first capture or two
  // come out without them. Render a few times and keep the last one.
  const capture = async (opts: typeof options & { skipFonts?: boolean }) => {
    let last: Blob | null = null;
    for (let i = 0; i < 3; i++) last = await toBlob(node, opts);
    return last;
  };

  let blob: Blob | null = null;
  try {
    blob = await capture(options);
  } catch {
    // Cross-origin font CSS (Google Fonts) can fail to inline; retry without
    // embedding web fonts so the export still works.
    blob = await capture({ ...options, skipFonts: true });
  }
  if (!blob) {
    throw new Error("Could not create image.");
  }
  return blob;
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Capture `node` as a PNG (WRAPPED_EXPORT_WIDTH_PX wide) and share it with the
 * Web Share API on touch devices that support sharing files, otherwise download it.
 */
export async function saveWrappedPng(node: HTMLElement, periodLabel: string): Promise<void> {
  const blob = await renderPng(node);
  const fileName = wrappedExportFileName(periodLabel);
  const file = new File([blob], fileName, { type: "image/png" });

  const isTouchDevice = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  if (
    isTouchDevice &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title: "My DEVS Wrapped" });
      return;
    } catch (err) {
      // User closed the share sheet: nothing else to do.
      if (err instanceof DOMException && err.name === "AbortError") return;
      // Any other share failure: fall back to a download.
    }
  }

  download(blob, fileName);
}
