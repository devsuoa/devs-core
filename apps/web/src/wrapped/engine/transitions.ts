import type { CardBox } from "../components/PixelCard";
import type { SlideConfig, TransitionKind } from "./SlideRegistry";

export interface SlideTransition {
  kind: TransitionKind;
  direction: 1 | -1;
}

export const TRANSITION_MS: Record<TransitionKind, number> = {
  dissolve: 700,
  crt: 450,
  parallax: 650,
};

export type SharedBox = CardBox;

export interface SharedState {
  box: SharedBox | undefined;
  lastBox: SharedBox | undefined;
  runStart: number;
}

export type SharedElementId = keyof NonNullable<SlideConfig["shared"]>;

export function sharedStateAt(
  slides: SlideConfig[],
  index: number,
  id: SharedElementId,
): SharedState {
  const boxAt = (i: number) => slides[i]?.shared?.[id];
  let last = index;
  while (last >= 0 && !boxAt(last)) last--;
  let runStart = last;
  while (runStart > 0 && boxAt(runStart - 1)) runStart--;
  return { box: boxAt(index), lastBox: last >= 0 ? boxAt(last) : undefined, runStart };
}
