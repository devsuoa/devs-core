import { useCallback } from "react";
import { WrappedLanyard } from "../../../components/lanyard/WrappedLanyard";
import { industryPassFaces } from "../../../components/lanyard/badgeFaces";
import type { Member } from "./shared";

/**
 * Industry: an "INDUSTRY PASS" on the 3D lanyard. It swings in on its strap;
 * drag it to swing it, tap it to flip it to the member's career events.
 */
export function IndustryHero({
  member,
  periodLabel,
}: {
  member: Member;
  t: number;
  periodLabel: string;
}) {
  const faces = useCallback(() => industryPassFaces(member, periodLabel), [member, periodLabel]);
  return (
    <WrappedLanyard
      faces={faces}
      left={0}
      top={190}
      width={1080}
      height={900}
      size={0.7}
      strapLength={0.3}
    />
  );
}
