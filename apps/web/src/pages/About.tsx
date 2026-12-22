import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import Footer from "../components/Footer";
import Header from "../components/Header";
import PixelatedButton from "../components/PixelatedButton";
import PixelWindow from "../components/PixelWindow";
import BinaryBackground from "../components/BinaryBackground";
import sponsors from "../data/current_sponsors.json";
import { isFeatureEnabled } from "../lib/featureFlags";
import { currentLeads, currentTeamSize } from "../lib/teamController";

const FOUNDED = 2019;
const WRAP = "mx-auto w-full max-w-[90rem] px-5 md:px-10";
const SLIDE = (n: number) => `/home/slideshow/${n}.png`;
const BLUE = "#787acd";
const PINK = "#d780ba";
const PURPLE = "#8962e8";

// shortcut: placeholder until each lead's "message" is filled in src/data/team.json.
const LEADS = currentLeads().map((m) => ({
  ...m,
  message: m.message ?? `A message from ${m.name.split(" ")[0]} is on its way.`,
}));
type Lead = (typeof LEADS)[number];
const PRESIDENTS = LEADS.filter((l) => l.president);
const TEAM_LEADS = LEADS.filter((l) => !l.president);
const TEAM = currentTeamSize();

const TIERS = ["gold", "silver", "bronze"];
const tierRank = (tier: string) => (TIERS.includes(tier) ? TIERS.indexOf(tier) : TIERS.length);
/** Gold first, then silver, then bronze; the data's own order within a tier. */
const SPONSORS = [...sponsors].sort((a, b) => tierRank(a.tier) - tierRank(b.tier));

const STATS = [
  {
    value: new Date().getFullYear() - FOUNDED,
    label: `years student-led, since ${FOUNDED}`,
    colour: PINK,
  },
  { value: TEAM.execs, label: "student execs on this year's team", colour: BLUE },
  { value: TEAM.teams, label: "exec teams", colour: PURPLE },
  { value: SPONSORS.length, label: "industry sponsors", colour: PINK },
];

const REASONS = [
  { label: "connect with industry", photo: SLIDE(7), colour: PINK },
  { label: "develop your skills", photo: SLIDE(3), colour: BLUE },
  { label: "meet new people", photo: SLIDE(5), colour: PURPLE },
];

/** The page's sections, in order, for the taskbar. */
const SECTIONS = [
  { id: "about", label: "About" },
  { id: "leaders", label: "Leaders" },
  { id: "why-join", label: "Why join" },
  { id: "sponsors", label: "Sponsors" },
  { id: "team", label: "Team" },
  { id: "join", label: "Join" },
];

const animates = () =>
  "IntersectionObserver" in window &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts up from 0 the first time it scrolls into view. Screen readers get the final number only. */
function CountUp({ to }: { to: number }) {
  const [el, setEl] = useState<HTMLSpanElement | null>(null);
  const [n, setN] = useState(() => (animates() ? 0 : to));

  useEffect(() => {
    if (!el || !animates()) return;
    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / 1200);
          setN(Math.round(to * (1 - (1 - t) ** 3)));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [el, to]);

  return (
    <>
      <span ref={setEl} aria-hidden="true">
        {n}
      </span>
      <span className="sr-only">{to}</span>
    </>
  );
}

/** A section title with a terminal prompt above it and the brand stripes under it. */
function Heading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div>
      <p
        aria-hidden="true"
        className="font-silkscreen text-xs uppercase tracking-[0.2em] md:text-sm"
        style={{ color: PINK }}
      >
        C:\DEVS\{id}&gt;
      </p>
      <h2 className="mt-3 font-silkscreen text-3xl leading-tight md:text-5xl">{children}</h2>
      <div className="brand-stripes mt-5 h-1.5 w-24" />
    </div>
  );
}

function LeadCard({ lead, large = false }: { lead: Lead; large?: boolean }) {
  const photo = large ? "size-24 md:size-28" : "size-16 md:size-20";
  return (
    <PixelWindow
      title={lead.team}
      colour={lead.colour}
      className="h-full transition-transform duration-300 hover:-translate-y-1"
      bodyClassName="p-5"
    >
      <article className="flex h-full flex-col gap-4">
        <header className="flex items-center gap-4">
          {lead.image ? (
            <img
              src={lead.image}
              alt=""
              loading="lazy"
              className={`${photo} shrink-0 object-cover`}
              style={{ boxShadow: `0 0 0 3px ${lead.colour}` }}
            />
          ) : (
            <div
              className={`${photo} shrink-0 bg-white/10`}
              style={{ boxShadow: `0 0 0 3px ${lead.colour}` }}
            />
          )}
          <div className="min-w-0">
            <h3
              className={`font-pixelify leading-tight ${large ? "text-2xl md:text-3xl" : "text-xl"}`}
            >
              {lead.name}
            </h3>
            <p className="mt-1 font-silkscreen text-xs uppercase text-white/70">{lead.role}</p>
          </div>
        </header>
        <blockquote
          className={`flex-1 border-l-2 pl-4 font-rethink leading-relaxed text-white/85 ${large ? "text-base md:text-lg" : "text-sm"}`}
          style={{ borderColor: lead.colour }}
        >
          {lead.message}
        </blockquote>
        <footer className="flex items-center justify-between gap-3">
          <Link
            to={lead.teamHref}
            className="font-silkscreen text-xs uppercase text-indigo-200 hover:text-white"
          >
            View team &gt;
          </Link>
          {lead.linkedin && (
            <a
              href={lead.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${lead.name} on LinkedIn`}
            >
              <img
                src="/socials/LinkedIn.png"
                alt=""
                className="size-6 pixelated opacity-80 hover:opacity-100"
              />
            </a>
          )}
        </footer>
      </article>
    </PixelWindow>
  );
}

/** A taskbar along the bottom of the screen (wide screens): the page's sections, the one in view lit. */
function Taskbar() {
  const [active, setActive] = useState(SECTIONS[0].id);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    // A section counts as in view when it crosses the middle of the screen.
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-50% 0px -50% 0px" },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  return (
    <nav
      aria-label="On this page"
      className="pixel-window sticky bottom-5 z-40 mx-auto mt-20 hidden w-fit items-center gap-1 p-1.5 md:flex"
    >
      <img src="/branding/deva_head.png" alt="" className="mx-1.5 h-6 w-auto pixelated" />
      {SECTIONS.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          aria-current={active === s.id ? "location" : undefined}
          className={`px-3 py-1.5 font-silkscreen text-xs uppercase transition-colors ${
            active === s.id ? "bg-[#efefef] text-[#242424]" : "text-white/70 hover:text-white"
          }`}
        >
          {s.label}
        </a>
      ))}
      <span
        aria-hidden="true"
        className="scroll-progress brand-stripes absolute inset-x-0 -bottom-[3px] h-[3px]"
      />
    </nav>
  );
}

const About = () => {
  if (!isFeatureEnabled("about_us_page_is_enabled")) return <Navigate to="/404" replace />;

  return (
    <>
      <BinaryBackground />
      <Header />
      <main className="min-h-screen pb-10">
        {/* Intro: text beside a stack of event photos on wide screens, above them on phones */}
        <section
          id="about"
          className={`${WRAP} grid items-center gap-12 pt-14 md:pt-24 lg:grid-cols-12`}
        >
          <div className="lg:col-span-7">
            <img src="/branding/text_logo.png" alt="" className="w-32 pixelated md:w-44" />
            <h1 className="mt-6 font-silkscreen text-5xl uppercase leading-none md:text-7xl">
              About Us
              <span
                aria-hidden="true"
                className="pixel-caret ml-3 inline-block h-[0.75em] w-[0.4em] align-baseline"
                style={{ background: PINK }}
              />
            </h1>
            <h2 className="mt-8 max-w-2xl font-pixelify text-2xl leading-snug md:text-3xl">
              Founded in 2019, DEVS has grown to become one of the largest tech clubs in Auckland.
            </h2>
            <p className="mt-5 max-w-2xl font-rethink text-base leading-relaxed text-white/80 md:text-lg">
              DEVS has grown from a small group of curious, passionate students into Auckland's
              largest tech club. What sets us apart is that we are{" "}
              <strong className="text-white">
                entirely student-led, built by students, for students
              </strong>
              . Every workshop, hackathon, and networking event is designed around what our members
              genuinely want to learn and experience. Our growth reflects the strength and energy of
              our community. From first-year beginners writing their first lines of code to
              experienced developers building full-stack projects, DEVS is a space where students{" "}
              <strong className="text-white">
                support one another, share knowledge openly, and grow together
              </strong>
              .
            </p>
          </div>
          <div className="relative mx-auto w-full max-w-lg lg:col-span-5 lg:max-w-none">
            <img src={SLIDE(4)} alt="" className="ml-auto w-[82%] rotate-3 opacity-75" />
            <img src={SLIDE(1)} alt="" className="relative -mt-[42%] w-[86%] -rotate-2" />
            <img
              src="/branding/deva_wave.png"
              alt=""
              className="absolute -bottom-8 -right-2 w-24 scale-x-[-1] pixelated md:w-32"
            />
          </div>
        </section>

        {/* The club in numbers, all from the site's data */}
        <ul className={`${WRAP} mt-16 grid grid-cols-2 gap-5 md:mt-24 lg:grid-cols-4`}>
          {STATS.map((s) => (
            <li key={s.label} className="pixel-window px-5 py-6 md:px-7 md:py-8">
              <p className="font-silkscreen text-4xl md:text-6xl" style={{ color: s.colour }}>
                <CountUp to={s.value} />
              </p>
              <p className="mt-2 font-rethink text-sm text-white/75 md:text-base">{s.label}</p>
            </li>
          ))}
        </ul>

        {/* Leaders: the co-presidents, branching out to every team lead */}
        <section id="leaders" className={`${WRAP} mt-28 scroll-mt-10 md:mt-40`}>
          <Heading id="leaders">Who's in charge?</Heading>
          <p className="mt-6 max-w-3xl font-rethink text-base leading-relaxed text-white/85 md:text-xl">
            No single person runs DEVS. Our{" "}
            <strong className="text-white">{PRESIDENTS.length} co-presidents</strong> and{" "}
            <strong className="text-white">{TEAM_LEADS.length} team leads</strong> share the job,
            with the whole <strong className="text-white">{TEAM.execs}-person exec team</strong>{" "}
            behind them.
          </p>

          <ul className="mt-12 grid gap-8 md:grid-cols-2">
            {PRESIDENTS.map((l) => (
              <li key={l.name} className="reveal-on-scroll">
                <LeadCard lead={l} large />
              </li>
            ))}
          </ul>

          {/* Org chart lines on wide screens: down from the presidents, across, and down to each lead */}
          <div aria-hidden="true" className="hidden lg:block">
            <div className="mx-auto h-10 w-[3px]" style={{ background: BLUE }} />
            <div
              className="h-[3px]"
              style={{
                background: BLUE,
                marginInline: `calc((100% - ${(TEAM_LEADS.length - 1) * 24}px) / ${2 * TEAM_LEADS.length})`,
              }}
            />
          </div>
          <ul
            className="mt-8 grid gap-6 sm:grid-cols-2 lg:mt-0 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
            style={{ "--cols": TEAM_LEADS.length } as CSSProperties}
          >
            {TEAM_LEADS.map((l) => (
              <li key={l.name} className="reveal-on-scroll relative lg:pt-8">
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-0 hidden h-8 w-[3px] -translate-x-1/2 lg:block"
                  style={{ background: BLUE }}
                />
                <LeadCard lead={l} />
              </li>
            ))}
          </ul>
        </section>

        {/* Why join */}
        <section id="why-join" className={`${WRAP} mt-28 scroll-mt-10 md:mt-40`}>
          <Heading id="why-join">Why Join Us?</Heading>
          <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            {REASONS.map((r, i) => (
              <li key={r.label} className="reveal-on-scroll">
                <img src={r.photo} alt="" loading="lazy" className="h-auto w-full" />
                <p className="mt-5 flex items-center gap-4 font-pixelify text-xl md:text-2xl">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center font-silkscreen text-sm text-[#242424]"
                    style={{ background: r.colour }}
                  >
                    0{i + 1}
                  </span>
                  {r.label}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Sponsors: every logo at once */}
        <section
          id="sponsors"
          className={`${WRAP} mt-28 grid scroll-mt-10 items-center gap-10 md:mt-40 lg:grid-cols-12`}
        >
          <div className="lg:col-span-5">
            <Heading id="sponsors">Our Sponsors</Heading>
            <p className="mt-6 font-rethink text-base leading-relaxed text-white/85 md:text-lg">
              DEVS is incredibly grateful to our sponsors for their ongoing support in making our
              events and initiatives possible. From event sponsorship to resources and student
              engagement opportunities, their partnership enables us to create meaningful
              experiences for our community.
            </p>
            <PixelatedButton
              to="/sponsors"
              alt="Learn more about our sponsors"
              inactive="/buttons/learn/learn_more_inactive.png"
              hover="/buttons/learn/learn_more_hover.png"
              clicked="/buttons/learn/learn_more_click.png"
              className="mt-8 w-44"
            />
          </div>
          <PixelWindow title="sponsors" className="lg:col-span-7" bodyClassName="p-3 md:p-5">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {SPONSORS.map((s) => (
                <li
                  key={s.name}
                  data-tier={s.tier}
                  title={`${s.tier[0].toUpperCase()}${s.tier.slice(1)} sponsor`}
                  className={`flex h-20 items-center justify-center bg-white/5 p-4 md:h-24 ${
                    // Gold sponsors glow in the gold of the Sponsors page's tier labels (yellow-400).
                    s.tier === "gold" ? "shadow-[0_0_20px_-2px_rgb(250_204_21/0.45)]" : ""
                  }`}
                >
                  <span className="sr-only">{s.tier} sponsor:</span>
                  <img
                    src={s.image}
                    alt={s.name}
                    loading="lazy"
                    className="max-h-full w-auto object-contain"
                  />
                </li>
              ))}
            </ul>
          </PixelWindow>
        </section>

        {/* The exec team photo, beside DEVA on wide screens */}
        <section
          id="team"
          className={`${WRAP} mt-28 grid scroll-mt-10 gap-10 md:mt-40 lg:grid-cols-12`}
        >
          <figure className="flex flex-col items-center lg:col-span-8">
            <img
              src="/team/execs/2026/team.png"
              alt="2025/26 DEVS Exec Photo"
              loading="lazy"
              className="h-auto w-full"
            />
            <figcaption className="mt-3 text-center font-rethink text-sm italic text-white">
              2025/26 DEVS Exec Team
            </figcaption>
            <PixelatedButton
              to="/team"
              alt="Meet the team"
              inactive="/buttons/team/meet_the_team_inactive.png"
              hover="/buttons/team/meet_the_team_hover.png"
              clicked="/buttons/team/meet_the_team_click.png"
              className="mt-8 w-52"
            />
          </figure>
          <PixelWindow
            title="deva.exe"
            colour={PURPLE}
            className="lg:col-span-4 lg:self-start"
            bodyClassName="flex flex-col items-center p-6 text-center md:p-8"
          >
            <img
              src="/branding/deva_mascot.png"
              alt="DEVA"
              loading="lazy"
              className="w-36 pixelated md:w-44"
            />
            <p className="mt-4 font-pixelify text-xl">meet our mascot</p>
            <h2 className="font-silkscreen text-6xl md:text-7xl">DEVA</h2>
            <p className="mt-4 font-rethink text-sm italic leading-relaxed text-white/85">
              Meet Deva, the official mascot of the Developers Society! 🖥️💡 Deva isn't just any
              computer. She's curious, clever, and always ready to debug a problem or spark a new
              idea. Whether it's coding challenges, hackathons, or late-night brainstorming
              sessions, Deva is here to inspire developers of all levels to think creatively,
              collaborate fearlessly, and keep building the future, one line of code at a time.
            </p>
          </PixelWindow>
        </section>

        {/* Join */}
        <section id="join" className={`${WRAP} mt-28 scroll-mt-10 md:mt-40`}>
          <PixelWindow
            title="join.exe"
            bodyClassName="flex flex-col items-center px-6 py-14 text-center md:py-20"
          >
            <img src="/landing/file.png" alt="" className="w-16 pixelated md:w-24" />
            <h2 className="mt-6 max-w-2xl font-silkscreen text-2xl leading-tight md:text-4xl">
              Ready to start your journey with DEVS?
            </h2>
            <div className="brand-stripes mt-6 h-1.5 w-32" />
            <PixelatedButton
              to="/join"
              alt="Join us"
              inactive="/buttons/join/join_us_inactive.png"
              hover="/buttons/join/join_us_hover.png"
              clicked="/buttons/join/join_us_click.png"
              className="mt-10 w-44 md:w-56"
            />
          </PixelWindow>
        </section>

        <Taskbar />
      </main>
      <Footer />
    </>
  );
};

export default About;
