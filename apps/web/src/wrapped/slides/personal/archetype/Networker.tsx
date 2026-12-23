import { useCallback } from "react";
import type { SlideProps } from "../../../engine/SlideRegistry";
import { WrappedLanyard } from "../../../components/lanyard/WrappedLanyard";
import { networkerBadgeFaces } from "../../../components/lanyard/badgeFaces";
import { COLORS } from "../../../theme/fonts";
import { ArchetypeLayout, useArchetypeClock } from "./shared";
import type { HeroProps, VariantTheme } from "./shared";

/**
 * THE NETWORKER: a "HELLO, I'M A" badge on the 3D lanyard, with a QR code to
 * the DEVS sign-up page. It swings in on its strap; drag it to swing it, tap
 * it to flip it to the member's industry stats.
 */

const THEME: VariantTheme = {
  accent: COLORS.lilac,
  border: ["#B98AF0", "#666666"],
  word: { face: "#F4EEFF", shadow: "#4B2A9E" },
};

function NetworkerHero({ data }: HeroProps) {
  const faces = useCallback(() => networkerBadgeFaces(data.member, data.period.label), [data]);
  return (
    <WrappedLanyard
      faces={faces}
      left={0}
      top={190}
      width={1080}
      height={830}
      size={0.74}
      strapLength={0.26}
    />
  );
}

export function NetworkerVariant({ data, durationMs }: SlideProps) {
  const { ms, reduced } = useArchetypeClock(durationMs);
  return (
    <ArchetypeLayout
      archetype="networker"
      data={data}
      durationMs={durationMs}
      theme={THEME}
      hero={<NetworkerHero data={data} ms={ms} reduced={reduced} />}
    />
  );
}
