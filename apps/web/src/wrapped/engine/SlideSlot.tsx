import { useState } from "react";
import { motion } from "framer-motion";
import type { TargetAndTransition } from "framer-motion";
import { CardLayerProvider } from "../components/OnCard";
import { CANVAS_WIDTH } from "../components/CanvasStage";
import { SlideTimeOffsetProvider } from "./Timeline";
import type { WrappedData } from "../../lib/wrappedTypes";
import type { SlideConfig } from "./SlideRegistry";
import { TRANSITION_MS } from "./transitions";
import type { SlideTransition } from "./transitions";

const EASE = [0.65, 0, 0.35, 1] as const;

type Layer = "base" | "card";

interface SlotMotion {
  initial: TargetAndTransition;
  present: TargetAndTransition;
  leaving: TargetAndTransition;
}

/**
 * Outgoing card text clears immediately, so the shared card underneath can carry straight on
 * into the next slide's text.
 */
function slotMotion(layer: Layer, { kind, direction }: SlideTransition): SlotMotion {
  const settled = { opacity: 1, x: 0, scaleY: 1 };
  switch (kind) {
    case "dissolve":
      return {
        initial: { opacity: 0 },
        present: settled,
        leaving: layer === "base" ? settled : { opacity: 0 },
      };
    case "crt":
      return {
        initial: { scaleY: 0.004 },
        present: settled,
        leaving: layer === "base" ? settled : { opacity: 0 },
      };
    case "parallax":
      return {
        initial: { x: direction * CANVAS_WIDTH },
        present: settled,
        leaving:
          layer === "base"
            ? { x: -direction * CANVAS_WIDTH * 0.35 }
            : { x: -direction * CANVAS_WIDTH, opacity: 0 },
      };
  }
}

interface SlideSlotProps {
  slide: SlideConfig;
  data: WrappedData;
  offsetMs: number;
  leaving: boolean;
  transition: SlideTransition | null;
  animateIn: boolean;
  onEntered?: () => void;
}

/**
 * Both layers stay mounted (same React key) as the slide goes from incoming to outgoing, so its
 * clock and timelines carry on uninterrupted.
 */
export function SlideSlot({
  slide,
  data,
  offsetMs,
  leaving,
  transition,
  animateIn,
  onEntered,
}: SlideSlotProps) {
  const [cardLayerEl, setCardLayerEl] = useState<HTMLDivElement | null>(null);
  const SlideComponent = slide.component;

  // Keep animating toward the last transition's targets after the stage clears
  // it. Dropping the target mid-flight (a heavy slide can start its animation
  // late) would freeze the slide partway across the screen.
  const [motionTransition, setMotionTransition] = useState(transition);
  if (transition && transition !== motionTransition) setMotionTransition(transition);
  const durationS = motionTransition ? TRANSITION_MS[motionTransition.kind] / 1000 : 0;

  const layerProps = (layer: Layer, zIndex: number) => {
    const m = motionTransition ? slotMotion(layer, motionTransition) : null;
    return {
      initial: animateIn && m ? m.initial : false,
      animate: m ? (leaving ? m.leaving : m.present) : undefined,
      transition: { duration: durationS, ease: EASE },
      style: { position: "absolute", inset: 0, zIndex, transformOrigin: "50% 50%" } as const,
    };
  };

  // Slides with a card wait one render for their card layer to exist, so the
  // OnCard content is there when the slide's timelines are first built.
  const card = slide.shared?.card;
  const ready = !card || cardLayerEl;

  return (
    <>
      <motion.div
        {...layerProps("base", leaving ? 1 : 2)}
        onAnimationComplete={animateIn && !leaving ? onEntered : undefined}
        data-wrapped-slide={slide.id}
        data-wrapped-leaving={leaving || undefined}
        inert={leaving}
      >
        {ready ? (
          <SlideTimeOffsetProvider offsetMs={offsetMs}>
            <CardLayerProvider
              value={card && cardLayerEl ? { target: cardLayerEl, box: card } : null}
            >
              <SlideComponent data={data} durationMs={slide.durationMs} />
            </CardLayerProvider>
          </SlideTimeOffsetProvider>
        ) : null}
      </motion.div>
      {/* Only ever holds <OnCard> text, so it lets taps through to the slide's own buttons below. */}
      <motion.div
        ref={setCardLayerEl}
        inert={leaving}
        hidden={leaving}
        {...layerProps("card", leaving ? 6 : 7)}
        style={{ ...layerProps("card", leaving ? 6 : 7).style, pointerEvents: "none" }}
      />
    </>
  );
}
