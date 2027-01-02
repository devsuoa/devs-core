export interface CardBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function PixelCardSurface() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 80,
        border: "5px solid transparent",
        background:
          "linear-gradient(#1C1C1B, #1C1C1B) padding-box, linear-gradient(to bottom, #D478FB, #666666) border-box",
      }}
    />
  );
}
