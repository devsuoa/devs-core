import type { ComponentType } from "react";
import type { WrappedArchetype, WrappedData } from "../../../lib/wrappedTypes";
import { PixelBackground } from "../../components/PixelBackground";
import { MASCOT_PRELOAD } from "../../components/kit";
import type { SlideProps } from "../../engine/SlideRegistry";
import { AllRounderVariant } from "./archetype/AllRounder";
import { CodeMonkeyVariant } from "./archetype/CodeMonkey";
import { CompetitorVariant } from "./archetype/Competitor";
import { DevsStarVariant } from "./archetype/DevsStar";
import { GhostMemberVariant } from "./archetype/GhostMember";
import { NetworkerVariant } from "./archetype/Networker";
import { HEAD_SRC } from "./archetype/AllRounder";
import { PartyAnimalVariant } from "./archetype/PartyAnimal";

const VARIANTS: Record<WrappedArchetype, ComponentType<SlideProps>> = {
  "ghost-member": GhostMemberVariant,
  "devs-star": DevsStarVariant,
  "all-rounder": AllRounderVariant,
  "code-monkey": CodeMonkeyVariant,
  "party-animal": PartyAnimalVariant,
  networker: NetworkerVariant,
  competitor: CompetitorVariant,
};

export function resolveArchetype(data: WrappedData): WrappedArchetype {
  return data.member.archetype ?? (data.member.eventsAttended < 2 ? "ghost-member" : "all-rounder");
}

export function ArchetypeSlide({ data, durationMs }: SlideProps) {
  const archetype = resolveArchetype(data);
  const Variant = VARIANTS[archetype];
  const resolved =
    archetype === data.member.archetype ? data : { ...data, member: { ...data.member, archetype } };
  return (
    <PixelBackground durationMs={durationMs}>
      <Variant data={resolved} durationMs={durationMs} />
    </PixelBackground>
  );
}

ArchetypeSlide.preload = [...MASCOT_PRELOAD, HEAD_SRC];
