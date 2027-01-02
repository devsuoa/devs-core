import { createContext, useContext } from "react";

export type WrappedActions = {
  onShare: () => void;
  sharing: boolean;
  shareError: string | null;
  onReplay: () => void;
};

export const WrappedActionsContext = createContext<WrappedActions | null>(null);

export function useWrappedActions(): WrappedActions | null {
  return useContext(WrappedActionsContext);
}
