import { useEffect, useLayoutEffect, useRef, useState } from "react";
import teamData from "../data/team.json";

export type Member = {
  name: string;
  role?: string;
  lead?: boolean;
  /** Path relative to /public, e.g. "/team/execs/2026/alanna.jpg" */
  image?: string;
  linkedin?: string;
  /** A short message for the About page (leads only). */
  message?: string;
};

export type Section = {
  title: string;
  /** Must match a value of the Team enum in MemberIcon (sets the border colour). */
  team: string;
  /** Cards per row on small screens (2-6). */
  mobileColumns: number;
  /** Cards per row from the md breakpoint up (2-6). */
  desktopColumns: number;
  members: Member[];
};

type YearTeam = {
  teamPhoto: string | null;
  sections: Section[];
};

type YearMenuPlacement = {
  openUp: boolean;
  maxHeight: number;
};

const TEAMS = teamData.teams as Record<string, YearTeam>;
const YEARS = Object.keys(TEAMS).sort();
const DEFAULT_YEAR = teamData.defaultYear in TEAMS ? teamData.defaultYear : YEARS[YEARS.length - 1];
const FOUNDING_YEAR = "2019";

// gap between dropdown and edge of viewport to determine which way it drops down
const YEAR_MENU_GAP = 16;
const YEAR_MENU_MIN_HEIGHT = 120;

const pageTitle = (year: string) => {
  if (year === FOUNDING_YEAR) return "Meet The Founding Team";
  if (year === DEFAULT_YEAR) return "Meet Our Team";
  return `Meet Our ${year} Team`;
};

/** State and behaviour for the Team page: the selected year and the year dropdown. */
export function useTeamController() {
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [yearMenuPlacement, setYearMenuPlacement] = useState<YearMenuPlacement | null>(null);
  const yearMenuRef = useRef<HTMLDivElement>(null);
  const yearListRef = useRef<HTMLUListElement>(null);

  // Open the year dropdown upwards when it doesn't fit below the trigger,
  // and cap its height to the space available so it never leaves the viewport.
  useLayoutEffect(() => {
    if (!yearMenuOpen) {
      setYearMenuPlacement(null);
      return;
    }

    const place = () => {
      const trigger = yearMenuRef.current;
      const list = yearListRef.current;
      if (!trigger || !list) return;

      const rect = trigger.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - YEAR_MENU_GAP;
      const spaceAbove = rect.top - YEAR_MENU_GAP;
      const openUp = list.scrollHeight > spaceBelow && spaceAbove > spaceBelow;

      setYearMenuPlacement({
        openUp,
        maxHeight: Math.max(openUp ? spaceAbove : spaceBelow, YEAR_MENU_MIN_HEIGHT),
      });
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { passive: true });
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place);
    };
  }, [yearMenuOpen]);

  // Close the year dropdown on outside click or Escape.
  useEffect(() => {
    if (!yearMenuOpen) return;

    const onPointerDown = (e: MouseEvent) => {
      if (!yearMenuRef.current?.contains(e.target as Node)) setYearMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setYearMenuOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [yearMenuOpen]);

  const selectYear = (next: string) => {
    setYearMenuOpen(false);
    if (next === year) return;
    setYear(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const { sections, teamPhoto } = TEAMS[year];

  return {
    year,
    years: YEARS,
    title: pageTitle(year),
    sections,
    teamPhoto,
    selectYear,
    yearMenuOpen,
    toggleYearMenu: () => setYearMenuOpen((open) => !open),
    yearMenuPlacement,
    /** Attach to the element wrapping the dropdown trigger and list. */
    yearMenuRef,
    /** Attach to the dropdown list. */
    yearListRef,
  };
}

/** The id of a section on the Team page, e.g. "Co-Presidents" -> "co-presidents", for /team#co-presidents. */
export const sectionId = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Each team's colour, keyed by a section's `team`: photo borders on the Team page, cards on About. */
export const TEAM_COLOURS: Record<string, string> = {
  Presidents: "#6E80DA",
  "Senior Advisor": "#EE6EFF",
  Admin: "#9D4CB7",
  Tech: "#622ACB",
  Social: "#6E80DA",
  Industry: "#EFEFEF",
  Comps: "#9060F0",
  Marketing: "#EB75C5",
};

/** This year's presidents and team leads, for the About page, each with a link to their section. */
export function currentLeads(): (Member & {
  team: string;
  teamHref: string;
  president: boolean;
  colour: string;
})[] {
  return TEAMS[DEFAULT_YEAR].sections.flatMap((s) => {
    const team = s.title;
    const teamHref = `/team#${sectionId(team)}`;
    const president = s.team === "Presidents";
    const colour = TEAM_COLOURS[s.team] ?? "#EFEFEF";
    const role = president ? s.title.replace(/s$/, "") : `${s.title} Lead`;
    return s.members
      .filter((m) => president || m.lead)
      .map((m) => ({ ...m, role, team, teamHref, president, colour }));
  });
}

/** How many execs this year's team has, and how many teams they work in (presidents and advisors aside). */
export function currentTeamSize() {
  const { sections } = TEAMS[DEFAULT_YEAR];
  return {
    execs: sections.reduce((n, s) => n + s.members.length, 0),
    teams: sections.filter((s) => s.team !== "Presidents" && s.team !== "Senior Advisor").length,
  };
}
