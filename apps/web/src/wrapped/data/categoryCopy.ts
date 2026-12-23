/**
 * Copy for event tags (events.tag) on the top-event-types podium. Keyed by
 * lower-cased tag; tags not listed fall back to the tag itself and a generic quip.
 */
const SHORT_LABEL: Record<string, string> = {
  tech: "Tech",
  industry: "Industry",
  competitions: "Comps",
  competition: "Comps",
  social: "Social",
};

const QUIP: Record<string, string> = {
  tech: "clearly you can't get enough of building things",
  industry: "you guys really wanted those internships huh",
  competitions: "that competitive streak is real",
  competition: "that competitive streak is real",
  social: "turns out you just wanted an excuse to hang out",
};

const FALLBACK_QUIP = "you guys showed up for these";

export function tagShortLabel(tag: string): string {
  return SHORT_LABEL[tag.trim().toLowerCase()] ?? tag.trim();
}

export function tagQuip(tag: string | undefined): string {
  if (!tag) return FALLBACK_QUIP;
  return QUIP[tag.trim().toLowerCase()] ?? FALLBACK_QUIP;
}
