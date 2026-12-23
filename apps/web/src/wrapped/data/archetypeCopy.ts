import type { WrappedArchetype } from "../../lib/wrappedTypes";

/**
 * Words for each DEVS archetype, shared by the archetype slide and the recap.
 * The rules that assign them live in SQL (public.wrapped_archetype); see
 * WrappedArchetype in src/lib/wrappedTypes.ts.
 */
export type ArchetypeCopy = {
  /** Display name, e.g. "THE NETWORKER". */
  label: string;
  /** One or two sentences under the name. */
  description: string;
  /** "Unlocked by" line: the rule that gave it to them. */
  unlockedBy: string;
  /** Closing line at the bottom of the slide. `{next}` is replaced with next year. */
  tagline: string;
};

export const ARCHETYPE_COPY: Record<WrappedArchetype, ArchetypeCopy> = {
  "ghost-member": {
    label: "GHOST MEMBER",
    description: "You signed up, then disappeared. But we saved you a slice anyway.",
    unlockedBy: "Fewer than 2 events attended",
    tagline: "{next} is a fresh start.",
  },
  "devs-star": {
    label: "DEVS STAR",
    description: "You were at basically everything. We check you're free before planning events.",
    unlockedBy: "90%+ of all events attended",
    tagline: "Honestly? Apply for exec.",
  },
  "all-rounder": {
    label: "ALL-ROUNDER",
    description:
      "Workshop Tuesday, party Friday, networking in between. Perfectly balanced, as all things should be",
    unlockedBy: "A balanced mix across the teams",
    tagline: "Jack of all teams, master of all.",
  },
  "code-monkey": {
    label: "CODE MONKEY",
    description:
      "Workshop? You're there. Laptop open, three tabs of docs, already ahead of the slides.",
    unlockedBy: "Mostly Tech events",
    tagline: "Will code for bananas.",
  },
  "party-animal": {
    label: "PARTY ANIMAL",
    description: "Game nights, quiz nights, cocktail nights. If DEVS hosted, you were there.",
    unlockedBy: "Mostly Social events",
    tagline: "The group chat's favourite plus-one.",
  },
  networker: {
    label: "THE NETWORKER",
    description: "Lanyard on, LinkedIn open.",
    unlockedBy: "Mostly Industry events",
    tagline: "Recruiters have you on speed dial.",
  },
  competitor: {
    label: "COMPETITOR",
    description:
      "Hackathons, case comps, tech races. If there was a leaderboard, you were climbing it.",
    unlockedBy: "Mostly Competitions events",
    tagline: "GGEZ",
  },
};

/** Tagline with `{next}` filled in from the period's end year. */
export function archetypeTagline(archetype: WrappedArchetype, periodEnd: string): string {
  const year = Number(periodEnd.slice(0, 4));
  return ARCHETYPE_COPY[archetype].tagline.replace(
    "{next}",
    Number.isFinite(year) ? String(year + 1) : "Next year",
  );
}
