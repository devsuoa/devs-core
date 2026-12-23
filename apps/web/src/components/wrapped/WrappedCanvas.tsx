import type { ReactNode } from "react";
import { WRAPPED_ASPECT_RATIO } from "../../lib/wrappedConstants";

type Props = {
  children: ReactNode;
  offscreen?: ReactNode;
};

export default function WrappedCanvas({ children, offscreen }: Props) {
  return (
    <div
      className="ph-no-capture rr-block fixed inset-0 z-[1000] flex items-center justify-center bg-black"
      data-lenis-prevent
    >
      <div
        className="relative h-full w-full overflow-hidden bg-black text-white"
        style={{ maxWidth: `calc(100dvh * ${WRAPPED_ASPECT_RATIO})` }}
      >
        {children}
      </div>
      {offscreen}
    </div>
  );
}
