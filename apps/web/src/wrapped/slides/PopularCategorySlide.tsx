import { useRef } from "react";
import type { CSSProperties } from "react";
import gsap from "gsap";
import { PixelBackground } from "../components/PixelBackground";
import { CenteredText, Layer, PlacedImage } from "../components/Placed";
import { applyEnterExit, useSlideTimeline } from "../engine/Timeline";
import { tagQuip, tagShortLabel } from "../data/categoryCopy";
import type { SlideProps } from "../engine/SlideRegistry";
import { DISPLAY_FONT, TEXT_FONT } from "../theme/fonts";

const PODIUM_SRC = "/wrapped/popular-category/podium.png";

const inter: CSSProperties = {
  fontFamily: TEXT_FONT,
  fontWeight: 700,
  lineHeight: 1.5,
  color: "#FFFFFF",
};
const podiumLabel: CSSProperties = {
  fontFamily: DISPLAY_FONT,
  lineHeight: 1.5,
  color: "#FFFFFF",
  textTransform: "uppercase",
};

/** The podium art is a trio sheet; each column crops to one block. */
const PODIUM_CROP_X = -123.18;
const PODIUM_CROP_W = 339.07;

// Podium reveal: each pillar rises up from below the frame carrying its
// label — 1st place (middle) first, then 2nd (left), then 3rd (right).
const RISE_S = 0.8;
const RISE_STARTS_S = { first: 0.4, second: 1.0, third: 1.45 } as const;
const QUIP_DELAY_MS = (RISE_STARTS_S.third + RISE_S) * 1000;
const PODIUM_EXIT_S = 0.7;

/** Widest a podium label may get, canvas px — about the width of a pillar top. */
const LABEL_MAX_W = 420;
/** Rough average glyph advance of the display font, in ems (upper case). */
const LABEL_ADVANCE_EM = 0.9;
const LABEL_LINE_HEIGHT = 1.5;

/** The design's label size, shrunk so long tag names still fit on their pillar. */
const labelSize = (text: string, designSize: number) =>
  Math.min(designSize, Math.floor(LABEL_MAX_W / (Math.max(1, text.length) * LABEL_ADVANCE_EM)));

/**
 * A pillar's label. `designTop`/`designSize` are the Figma box for a short
 * label; a longer one shrinks to fit, and keeps its bottom where the design's
 * sits so it still rests on its pillar instead of floating above it.
 */
function PodiumLabel({
  text,
  centerX,
  designTop,
  designSize,
}: {
  text: string | undefined;
  centerX: number;
  designTop: number;
  designSize: number;
}) {
  if (!text) return null;
  const size = labelSize(text, designSize);
  const top = designTop + LABEL_LINE_HEIGHT * (designSize - size);
  return (
    <CenteredText centerX={centerX} top={top} style={{ ...podiumLabel, fontSize: size }}>
      {text}
    </CenteredText>
  );
}

/** How far below its resting spot a pillar starts: just far enough that its label is off-canvas. */
const riseDistance = (labelTop: number) => 1920 - labelTop + 40;

export function PopularCategorySlide({ data, durationMs }: SlideProps) {
  const headingRef = useRef<HTMLDivElement>(null);
  const quipRef = useRef<HTMLDivElement>(null);
  const podiumRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLDivElement>(null);
  const secondRef = useRef<HTMLDivElement>(null);
  const thirdRef = useRef<HTMLDivElement>(null);
  // Ranked by attendees already (get_wrapped); the podium shows the top three.
  const [first, second, third] = data.global.topEventTypes.map((t) => tagShortLabel(t.tag));

  useSlideTimeline((duration) => {
    const tl = gsap.timeline();
    if (headingRef.current) applyEnterExit(tl, headingRef.current, duration);
    if (quipRef.current) applyEnterExit(tl, quipRef.current, duration, { delayMs: QUIP_DELAY_MS });
    const pillars = [
      [firstRef, RISE_STARTS_S.first, riseDistance(992)],
      [secondRef, RISE_STARTS_S.second, riseDistance(1343)],
      [thirdRef, RISE_STARTS_S.third, riseDistance(1556)],
    ] as const;
    for (const [ref, start, distance] of pillars) {
      if (ref.current) {
        tl.fromTo(
          ref.current,
          { y: distance },
          { y: 0, duration: RISE_S, ease: "power3.out" },
          start,
        );
      }
    }
    if (podiumRef.current) {
      tl.fromTo(
        podiumRef.current,
        { opacity: 1 },
        { opacity: 0, duration: PODIUM_EXIT_S, ease: "power2.in", immediateRender: false },
        duration / 1000 - PODIUM_EXIT_S,
      );
    }
    return tl;
  }, durationMs);

  return (
    <PixelBackground durationMs={durationMs}>
      {/* The spotlight truss over this scene is the shared StoryTruss, carried over from the Attendees slide. */}

      <Layer ref={headingRef}>
        <CenteredText centerX={540} top={867} style={{ ...inter, fontSize: 32 }}>
          OUR MOST POPULAR EVENTS WERE
        </CenteredText>
      </Layer>
      <Layer ref={quipRef}>
        <CenteredText centerX={544.5} top={915} style={{ ...inter, fontSize: 24 }}>
          {tagQuip(data.global.topEventTypes[0]?.tag)}
        </CenteredText>
      </Layer>

      {/* Back to front, as grouped in Figma: 1st (middle), 2nd (left), 3rd (right). */}
      <Layer ref={podiumRef}>
        <Layer ref={firstRef}>
          <PlacedImage
            src={PODIUM_SRC}
            left={313}
            top={970}
            width={453}
            height={1024}
            crop={{ left: PODIUM_CROP_X, top: 0, width: PODIUM_CROP_W, height: 100 }}
          />
          <PodiumLabel text={first} centerX={544.5} designTop={992} designSize={96} />
        </Layer>
        <Layer ref={secondRef}>
          <PodiumLabel text={second} centerX={281} designTop={1343} designSize={64} />
          <PlacedImage
            src={PODIUM_SRC}
            left={54}
            top={1417}
            width={453}
            height={875}
            crop={{ left: PODIUM_CROP_X, top: -17.03, width: PODIUM_CROP_W, height: 117.03 }}
          />
        </Layer>
        <Layer ref={thirdRef}>
          <PodiumLabel text={third} centerX={820.5} designTop={1556} designSize={64} />
          <PlacedImage
            src={PODIUM_SRC}
            left={594}
            top={1630}
            width={453}
            height={876}
            crop={{ left: PODIUM_CROP_X, top: -16.89, width: PODIUM_CROP_W, height: 116.89 }}
          />
        </Layer>
      </Layer>
    </PixelBackground>
  );
}

PopularCategorySlide.preload = [PODIUM_SRC, "/wrapped/shared/spotlight-truss.png"];
