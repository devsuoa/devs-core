import type { CSSProperties, ReactNode, Ref } from "react";

/** Positions here are canvas pixels straight from the Figma frames, not responsive layout. */

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  rotate?: number;
  opacity?: number;
}

export interface ImageCrop {
  left: number;
  top: number;
  width: number;
  height: number;
}

function boxStyle({ left, top, width, height, rotate, opacity }: Box): CSSProperties {
  return {
    position: "absolute",
    left,
    top,
    width,
    height,
    transform: rotate ? `rotate(${rotate}deg)` : undefined,
    opacity,
    pointerEvents: "none",
  };
}

interface PlacedImageProps extends Box {
  src: string;
  crop?: ImageCrop;
  fit?: "cover" | "fill";
  radius?: CSSProperties["borderRadius"];
}

export function PlacedImage({ src, crop, fit = "cover", radius, ...box }: PlacedImageProps) {
  const imgStyle: CSSProperties = crop
    ? {
        position: "absolute",
        left: `${crop.left}%`,
        top: `${crop.top}%`,
        width: `${crop.width}%`,
        height: `${crop.height}%`,
        maxWidth: "none",
      }
    : { display: "block", width: "100%", height: "100%", objectFit: fit };

  return (
    <div
      style={{
        ...boxStyle(box),
        overflow: crop || radius ? "hidden" : undefined,
        borderRadius: radius,
      }}
    >
      <img src={src} alt="" draggable={false} style={imgStyle} />
    </div>
  );
}

interface CenteredTextProps {
  centerX: number;
  top: number;
  width?: number;
  style?: CSSProperties;
  children: ReactNode;
}

export function CenteredText({ centerX, top, width, style, children }: CenteredTextProps) {
  return (
    <div
      data-wrapped-text
      style={{
        position: "absolute",
        left: centerX,
        top,
        width,
        transform: "translateX(-50%)",
        textAlign: "center",
        whiteSpace: width ? "normal" : "nowrap",
        margin: 0,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Lets GSAP animate its children as one unit, without fighting their own transforms (rotations,
 * translateX(-50%)).
 */
export function Layer({
  children,
  style,
  ref,
}: {
  children: ReactNode;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} style={{ position: "absolute", inset: 0, pointerEvents: "none", ...style }}>
      {children}
    </div>
  );
}
