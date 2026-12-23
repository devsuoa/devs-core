import { createContext, useContext } from "react";

/**
 * Actions the slideshow offers to slides that have buttons (the recap's
 * Share / Replay). Provided by WrappedSlideshow; null outside it (previews).
 */
export type WrappedActions = {
  /** Save/share the recap as a PNG. */
  onShare: () => void;
  sharing: boolean;
  shareError: string | null;
  /** Restart the story from the first slide. */
  onReplay: () => void;
};

export const WrappedActionsContext = createContext<WrappedActions | null>(null);

export function useWrappedActions(): WrappedActions | null {
  return useContext(WrappedActionsContext);
}
