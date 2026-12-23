/**
 * Fetches and decodes images ahead of time, so a slide's art is ready the
 * moment it mounts. Without this, image-heavy slides (the poster collage,
 * the exec headshots) start downloading/decoding multi-MB files right as
 * their transition begins, which stalls the transition mid-animation.
 *
 * Only the promise is kept, not the decoded image: holding every slide's
 * decoded bitmap for the whole session ran iOS Safari out of memory. Once
 * decoded, the file stays in the browser cache, so the slide's own <img>
 * still shows it straight away.
 */
const pending = new Map<string, Promise<void>>();

function load(url: string): Promise<void> {
  const existing = pending.get(url);
  if (existing) return existing;
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  // A failed preload is fine — the slide's own <img> will just load it normally.
  const ready = img.decode().catch(() => undefined);
  pending.set(url, ready);
  return ready;
}

export function preloadImages(urls: readonly string[]): void {
  for (const url of urls) void load(url);
}

/** Resolves once every image (and the page's web fonts) has loaded or failed. */
export async function loadAssets(urls: readonly string[]): Promise<void> {
  await Promise.all([...urls.map(load), document.fonts?.ready]);
}
