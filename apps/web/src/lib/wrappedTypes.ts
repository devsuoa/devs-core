export type WrappedTopEventType = {
  tag: string;
  attendees: number;
  events: number;
};

export type WrappedTeam = "tech" | "industry" | "social" | "competitions";

export const WRAPPED_TEAMS: readonly WrappedTeam[] = ["tech", "industry", "social", "competitions"];

/** Computed in SQL (public.wrapped_archetype). */
export type WrappedArchetype =
  | "ghost-member"
  | "devs-star"
  | "all-rounder"
  | "code-monkey"
  | "party-animal"
  | "networker"
  | "competitor";

export type WrappedAttendedEvent = {
  name: string;
  date: string;
  team: WrappedTeam | null;
};

export type WrappedLeaderboardRow = {
  position: number;
  name: string;
  events: number;
  isYou: boolean;
};

export type WrappedData = {
  period: {
    label: string;
    start: string;
    end: string;
  };
  global: {
    eventsHeld: number;
    collaborativeEvents: number;
    totalAttendees: number;
    /**
     * Seats marked present. Null unless attendance was recorded for more than
     * half of the events with RSVPs in the period.
     */
    confirmedAttendees: number | null;
    topEventTypes: WrappedTopEventType[];
    execCount: number;
    kpopChoreos: number;
    /**
     * Events in the period whose attendance is tracked through RSVPs, i.e.
     * eventsHeld minus external sign-up events (which never count for anyone's
     * personal stats). The "Y" in personal "X of Y events" stats and the base
     * of the devs-star 90% rule.
     */
    trackableEvents: number;
    rankedMembers: number;
  };
  member: {
    firstName: string | null;
    lastName: string | null;
    memberSince: string;
    membershipDays: number;
    membershipMonths: number;
    eventsAttended: number;
    attendedEvents: WrappedAttendedEvent[];
    eventsByTeam: Record<WrappedTeam, number>;
    favouriteTeam: string | null;
    /** 1–100, or null when the member attended 0 events. */
    topPercent: number | null;
    rank: number | null;
    leaderboard: WrappedLeaderboardRow[];
    archetype: WrappedArchetype | null;
    archetypeRarity: number | null;
  };
};

export type WrappedLookupResult =
  | { status: "ok"; data: WrappedData }
  | { status: "not_found" }
  | { status: "rate_limited" }
  | { status: "error" };
