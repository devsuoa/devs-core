import type { ComponentType } from "react";
import type { WrappedData } from "../../lib/wrappedTypes";
import type { CardBox } from "../components/PixelCard";
import { IntroSlide } from "../slides/IntroSlide";
import { SocietyEventsSlide } from "../slides/SocietyEventsSlide";
import { JointEventsSlide } from "../slides/JointEventsSlide";
import { AttendeesSlide } from "../slides/AttendeesSlide";
import { PopularCategorySlide } from "../slides/PopularCategorySlide";
import { ExecGrowthSlide } from "../slides/ExecGrowthSlide";
import { KpopChoreoSlide } from "../slides/KpopChoreoSlide";
import { AboutYouSlide } from "../slides/personal/AboutYouSlide";
import { MemberForSlide } from "../slides/personal/MemberForSlide";
import { EventsAttendedSlide } from "../slides/personal/EventsAttendedSlide";
import { FavouriteTeamSlide } from "../slides/personal/FavouriteTeamSlide";
import { TopPercentSlide } from "../slides/personal/TopPercentSlide";
import { ArchetypeSlide } from "../slides/personal/ArchetypeSlide";
import { RecapSlide } from "../slides/personal/RecapSlide";

export interface SlideProps {
  data: WrappedData;
  durationMs: number;
}

/** How a slide enters, coming from the previous one. */
export type TransitionKind = "dissolve" | "crt" | "parallax";

/**
 * A slide component, plus optional warm-up hooks run while the slide before
 * it is still playing, so its own transition never stalls:
 *  - `preload`: images it shows, fetched and decoded ahead (engine/preload).
 *  - `prepare`: other expensive up-front work, e.g. simulating a physics drop.
 */
export type SlideComponent = ComponentType<SlideProps> & {
  preload?: readonly string[];
  prepare?: (durationMs: number) => void;
};

export interface SlideConfig {
  id: string;
  durationMs: number;
  component: SlideComponent;
  /** How this slide enters, coming from the previous one. Omitted on the first slide. */
  transitionIn?: TransitionKind;
  /**
   * Elements this slide shares with its neighbours, and where they sit. Each
   * is drawn once by the stage (engine/SharedElements) and morphs between
   * consecutive slides' boxes instead of vanishing and reappearing.
   *  - `card`: the stat card; slides put their text on it with <OnCard>.
   *  - `truss`: the spotlight truss rig over the stage scenes.
   */
  shared?: { card?: CardBox; truss?: CardBox };
}

// Card boxes, canvas px, from the Figma frames.
const INTRO_CARD: CardBox = { left: 85, top: 643, width: 909, height: 579 };
const SOCIETY_EVENTS_CARD: CardBox = { left: 107, top: 695, width: 866, height: 541 };
const JOINT_EVENTS_CARD: CardBox = { left: 107, top: 689.5, width: 866, height: 541 };
const EXEC_GROWTH_CARD: CardBox = { left: 58, top: 768, width: 964, height: 364 };

// Spotlight truss: the same rig over the concert stage, then pulled back and
// scaled up over the podium (same aspect ratio, so it's a pure move + scale).
const ATTENDEES_TRUSS: CardBox = { left: -14, top: -32, width: 1107, height: 919 };
const POPULAR_CATEGORY_TRUSS: CardBox = { left: -306, top: -162, width: 1692, height: 1405 };

/**
 * The society-wide slides, in story order. All designed slides play as one
 * contiguous run in the slideshow (see src/components/wrapped/slides/index.tsx),
 * so the shared card and truss can carry over between them.
 */
export const SOCIETY_SLIDES = {
  intro: { id: "intro", durationMs: 4000, component: IntroSlide, shared: { card: INTRO_CARD } },
  eventsHeld: {
    id: "events-held",
    durationMs: 6500,
    component: SocietyEventsSlide,
    transitionIn: "dissolve",
    shared: { card: SOCIETY_EVENTS_CARD },
  },
  collaborativeEvents: {
    id: "collaborative-events",
    durationMs: 5000,
    component: JointEventsSlide,
    transitionIn: "dissolve",
    shared: { card: JOINT_EVENTS_CARD },
  },
  totalAttendees: {
    id: "total-attendees",
    durationMs: 5000,
    component: AttendeesSlide,
    transitionIn: "dissolve",
    shared: { truss: ATTENDEES_TRUSS },
  },
  topEventTypes: {
    id: "top-event-types",
    durationMs: 6000,
    component: PopularCategorySlide,
    transitionIn: "dissolve",
    shared: { truss: POPULAR_CATEGORY_TRUSS },
  },
  execs: {
    id: "execs",
    durationMs: 8000, // long enough for every exec's photo to drop and pile up
    component: ExecGrowthSlide,
    transitionIn: "dissolve",
    shared: { card: EXEC_GROWTH_CARD },
  },
  kpopChoreos: {
    id: "kpop-choreos",
    durationMs: 5000,
    component: KpopChoreoSlide,
    transitionIn: "dissolve",
  },
} satisfies Record<string, SlideConfig>;

/**
 * The personal slides, after the society run. The "about you" pivot powers on
 * like an old TV; every personal boundary after it is a two-speed parallax push.
 * The favourite-team and archetype slides pick their variant from the data.
 */
export const PERSONAL_SLIDES = {
  aboutYou: { id: "about-you", durationMs: 4500, component: AboutYouSlide, transitionIn: "crt" },
  memberFor: {
    id: "member-for",
    durationMs: 6500,
    component: MemberForSlide,
    transitionIn: "parallax",
  },
  eventsAttended: {
    id: "events-attended",
    durationMs: 7000,
    component: EventsAttendedSlide,
    transitionIn: "parallax",
  },
  favouriteTeam: {
    id: "favourite-team",
    durationMs: 7500,
    component: FavouriteTeamSlide,
    transitionIn: "parallax",
  },
  topPercent: {
    id: "top-percent",
    durationMs: 7500,
    component: TopPercentSlide,
    transitionIn: "parallax",
  },
  archetype: {
    id: "archetype",
    durationMs: 9000,
    component: ArchetypeSlide,
    transitionIn: "parallax",
  },
  // Last slide: autoplay stops here, so it holds (no exit fade) for Share / Replay.
  recap: { id: "recap", durationMs: 15000, component: RecapSlide, transitionIn: "parallax" },
} satisfies Record<string, SlideConfig>;
