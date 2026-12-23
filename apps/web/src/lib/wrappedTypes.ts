export type WrappedTopEventType = {
  tag: string;
  /** Distinct people (RSVP seats) across events with this tag. */
  attendees: number;
  /** Events held with this tag in the period. */
  events: number;
};

/** The four DEVS teams, i.e. the normalised `events.tag` values. */
export type WrappedTeam = "tech" | "industry" | "social" | "competitions";

export const WRAPPED_TEAMS: readonly WrappedTeam[] = ["tech", "industry", "social", "competitions"];

/**
 * A member's DEVS archetype, computed in SQL (public.wrapped_archetype), in
 * precedence order:
 *  1. ghost-member  – fewer than 2 events attended
 *  2. devs-star     – attended at least 90% of the period's trackable events
 *  3. all-rounder   – balanced: no team is more than 35% of their events, or
 *                     the top teams are tied
 *  4. code-monkey / party-animal / networker / competitor – most events were
 *     Tech / Social / Industry / Competitions
 */
export type WrappedArchetype =
  | "ghost-member"
  | "devs-star"
  | "all-rounder"
  | "code-monkey"
  | "party-animal"
  | "networker"
  | "competitor";

/** One event this member attended (their own data only). */
export type WrappedAttendedEvent = {
  name: string;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  /** Normalised team, or null when the event's tag isn't one of the four teams. */
  team: WrappedTeam | null;
};

/** A row of the "High Scores" table on the Top X% slide. */
export type WrappedLeaderboardRow = {
  /** 1-based position, ordered by events desc (the viewer first among ties). */
  position: number;
  /** "R.PATEL" style: first initial + surname, upper case. "YOU" for the viewer. */
  name: string;
  events: number;
  isYou: boolean;
};

export type WrappedData = {
  period: {
    label: string;
    /** ISO date (YYYY-MM-DD). */
    start: string;
    /** ISO date (YYYY-MM-DD). */
    end: string;
  };
  global: {
    eventsHeld: number;
    collaborativeEvents: number;
    /** Distinct (event, person) RSVP seats. */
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
    /** Members with at least 1 attended event (the N in "ranked #X out of N"). */
    rankedMembers: number;
  };
  member: {
    firstName: string | null;
    lastName: string | null;
    /** ISO timestamp of members.created_at. */
    memberSince: string;
    membershipDays: number;
    membershipMonths: number;
    eventsAttended: number;
    /** This member's events, oldest first. */
    attendedEvents: WrappedAttendedEvent[];
    /** This member's attended events per team (events with other tags aren't counted). */
    eventsByTeam: Record<WrappedTeam, number>;
    favouriteTeam: string | null;
    /** 1–100, or null when the member attended 0 events. */
    topPercent: number | null;
    /** 1-based rank (ties share the better rank), or null with 0 events. */
    rank: number | null;
    /**
     * Top 3 rows plus the viewer and their neighbours either side, ordered by
     * position, no duplicates. Empty with 0 events.
     */
    leaderboard: WrappedLeaderboardRow[];
    archetype: WrappedArchetype | null;
    /** Percent (1–100) of all members who got the same archetype, or null. */
    archetypeRarity: number | null;
  };
};

/** Result handed to the UI. */
export type WrappedLookupResult =
  | { status: "ok"; data: WrappedData }
  | { status: "not_found" }
  | { status: "rate_limited" }
  | { status: "error" };
