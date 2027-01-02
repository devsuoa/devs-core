import {
  PERSONAL_SLIDES,
  SOCIETY_SLIDES,
  type SlideConfig,
} from "../../../wrapped/engine/SlideRegistry";

export const WRAPPED_SLIDES: SlideConfig[] = [
  SOCIETY_SLIDES.intro,
  SOCIETY_SLIDES.eventsHeld,
  SOCIETY_SLIDES.collaborativeEvents,
  SOCIETY_SLIDES.totalAttendees,
  SOCIETY_SLIDES.topEventTypes,
  SOCIETY_SLIDES.execs,
  SOCIETY_SLIDES.kpopChoreos,
  PERSONAL_SLIDES.aboutYou,
  PERSONAL_SLIDES.memberFor,
  PERSONAL_SLIDES.eventsAttended,
  PERSONAL_SLIDES.favouriteTeam,
  PERSONAL_SLIDES.topPercent,
  PERSONAL_SLIDES.archetype,
  PERSONAL_SLIDES.recap,
];

/**
 * How many slides' images load before the slideshow starts. Later slides are
 * warmed up one ahead as the story plays (StoryStage), so phones never hold
 * more than a couple of slides' decoded art at once. Loading more up front
 * (the poster collage on slide 2) crashed phones on the first slide.
 */
const START_PRELOAD_SLIDES = 1;

export const WRAPPED_START_ASSETS: readonly string[] = [
  ...new Set(
    WRAPPED_SLIDES.slice(0, START_PRELOAD_SLIDES).flatMap((s) => s.component.preload ?? []),
  ),
];
