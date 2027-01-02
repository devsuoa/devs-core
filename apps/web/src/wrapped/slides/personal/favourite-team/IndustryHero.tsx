import { useCallback } from "react";
import { WrappedLanyard } from "../../../components/lanyard/WrappedLanyard";
import { industryPassFaces } from "../../../components/lanyard/badgeFaces";
import type { Member } from "./shared";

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
