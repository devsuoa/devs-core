import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import Lanyard from "./Lanyard";
import { strapImage } from "./badgeFaces";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "../CanvasStage";

type Faces = { front: string; back: string };

/**
 * Taps that land on the card are kept from reaching the slideshow, so they don't advance it;
 * taps on the empty space around it still do.
 */
export function WrappedLanyard({
  faces,
  left,
  top,
  width,
  height,
  size = 0.62,
  strapLength = 0.42,
}: {
  faces: () => Promise<Faces>;
  left: number;
  top: number;
  width: number;
  height: number;
  size?: number;
  strapLength?: number;
}) {
  const [images, setImages] = useState<Faces & { strap?: string }>();
  const pressedCard = useRef(false);
  const facesRef = useRef(faces);

  useEffect(() => {
    let alive = true;
    Promise.all([facesRef.current(), strapImage()]).then(([f, strap]) => {
      if (alive) setImages({ ...f, strap });
    });
    return () => {
      alive = false;
    };
  }, []);

  const swallowCardClick = (e: MouseEvent) => {
    if (!pressedCard.current) return;
    pressedCard.current = false;
    e.stopPropagation();
  };

  return (
    <div
      onClickCapture={swallowCardClick}
      style={{ position: "absolute", inset: 0, pointerEvents: "auto", touchAction: "none" }}
    >
      <Lanyard
        frame={{
          x: left / CANVAS_WIDTH,
          y: top / CANVAS_HEIGHT,
          width: width / CANVAS_WIDTH,
          height: height / CANVAS_HEIGHT,
        }}
        frontImage={images?.front}
        backImage={images?.back}
        strapImage={images?.strap}
        strapColor="#7B4FD9"
        cardColor="#F3F0FA"
        finish="glossy"
        metal="silver"
        size={size}
        strapLength={strapLength}
        strapWidth={0.6}
        onCardPress={() => {
          pressedCard.current = true;
        }}
      />
    </div>
  );
}
