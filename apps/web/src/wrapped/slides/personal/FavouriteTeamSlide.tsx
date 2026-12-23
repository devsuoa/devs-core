import type { ReactNode } from "react";
import { PixelBackground } from "../../components/PixelBackground";
import { Layer } from "../../components/Placed";
import { Blurb, MASCOT_PRELOAD, SlideHeading, prefersReducedMotion } from "../../components/kit";
import { useSlideClock } from "../../engine/Timeline";
import type { SlideProps } from "../../engine/SlideRegistry";
import type { WrappedTeam } from "../../../lib/wrappedTypes";
import { COLORS } from "../../theme/fonts";
import {
  HEADING_IN,
  NEUTRAL_ACCENT,
  SETTLED_MS,
  TAGLINE_IN,
  TEAM_ACCENT,
  TEAM_LABEL,
  TEAM_WORD_BLOCK,
  TeamPanel,
  TeamWord,
  Tagline,
  exitStyle,
  panelHeight,
  panelRows,
  resolveFavourite,
  riseIn,
} from "./favourite-team/shared";
import type { Member } from "./favourite-team/shared";
import { IndustryHero } from "./favourite-team/IndustryHero";
import { SocialHero } from "./favourite-team/SocialHero";
import { CompsHero } from "./favourite-team/CompsHero";
import { TechHero } from "./favourite-team/TechHero";
import { MysteryHero, UndecidedHero } from "./favourite-team/FallbackHeroes";

/**
 * "YOUR FAVOURITE TEAM WAS": a hero scene per team (industry lanyard, social
 * disco, comps arcade, tech terminal), the team name as a big extruded pixel
 * word, a "BASED ON YOUR N EVENTS" breakdown panel and a tagline. Falls back
 * to a "still deciding" state with no favourite, or a generic scene for a tag
 * that isn't one of the four teams. Every frame is a pure function of the
 * slide clock.
 */

const TAGLINES: Record<WrappedTeam, string> = {
  industry: "Recruiters know your name by now.",
  social: "You came for the vibes. You stayed for the vibes.",
  competitions: "Sleep is for people who don't hackathon.",
  tech: "It works on your machine. Ship it.",
};

const HEROES: Record<
  WrappedTeam,
  (p: { member: Member; t: number; periodLabel: string }) => ReactNode
> = {
  industry: IndustryHero,
  social: SocialHero,
  competitions: CompsHero,
  tech: TechHero,
};

const WORD_TOP = 1170;
const PANEL_GAP = 20;
const TAGLINE_GAP = 44;
const MAX_ROWS = 4;

export function FavouriteTeamSlide({ data, durationMs }: SlideProps) {
  const elapsedMs = useSlideClock(durationMs);
  const reduced = prefersReducedMotion();
  const t = reduced ? SETTLED_MS : elapsedMs;
  const { member } = data;
  const fav = resolveFavourite(member.favouriteTeam);
  const team = fav.kind === "team" ? fav.team : null;
  const rows = panelRows(member, team);
  const accent = team ? TEAM_ACCENT[team] : NEUTRAL_ACCENT;

  // Fewer panel rows: slide the word + panel down so the page stays balanced.
  const shift = (MAX_ROWS - Math.max(1, rows.length)) * 22;
  const wordTop = WORD_TOP + shift;
  const panelTop = wordTop + TEAM_WORD_BLOCK + PANEL_GAP;
  const taglineTop = panelTop + panelHeight(rows.length) + TAGLINE_GAP;

  let hero: ReactNode;
  let word: ReactNode;
  let heading = "YOUR FAVOURITE TEAM WAS";
  let tagline: string;
  if (fav.kind === "team") {
    const Hero = HEROES[fav.team];
    hero = <Hero member={member} t={t} periodLabel={data.period.label} />;
    word = <TeamWord text={TEAM_LABEL[fav.team]} accent={accent} top={wordTop} t={t} />;
    tagline = TAGLINES[fav.team];
  } else if (fav.kind === "other") {
    hero = <MysteryHero t={t} />;
    word = <TeamWord text={fav.label} accent={accent} top={wordTop} t={t} />;
    tagline = "A favourite all of your own.";
  } else {
    heading = "YOUR FAVOURITE TEAM IS";
    hero = <UndecidedHero t={t} />;
    word = (
      <>
        <TeamWord text="STILL" accent={accent} top={wordTop - 150} t={t} maxSize={130} />
        <TeamWord text="DECIDING" accent={accent} top={wordTop} t={t - 200} maxSize={130} />
      </>
    );
    tagline = "Come along to a few events next year and we'll find your crew.";
  }

  return (
    <PixelBackground durationMs={durationMs}>
      <Layer style={exitStyle(t, durationMs, reduced)}>
        {/* Under all the text: the lanyard can swing anywhere on the canvas. */}
        {hero}
        <div style={{ position: "absolute", inset: 0, ...riseIn(t, HEADING_IN, 500, 20) }}>
          <SlideHeading top={105}>{heading}</SlideHeading>
        </div>
        {word}
        {rows.length > 0 ? (
          <>
            <TeamPanel member={member} rows={rows} border={accent.shadow} top={panelTop} t={t} />
            <Tagline top={taglineTop} t={t}>
              {tagline}
            </Tagline>
          </>
        ) : (
          <div style={{ position: "absolute", inset: 0, ...riseIn(t, TAGLINE_IN - 800, 600, 24) }}>
            <Blurb top={wordTop + TEAM_WORD_BLOCK + 80} width={860} size={40} color={COLORS.mist}>
              {tagline}
            </Blurb>
          </div>
        )}
      </Layer>
    </PixelBackground>
  );
}

FavouriteTeamSlide.preload = MASCOT_PRELOAD;
