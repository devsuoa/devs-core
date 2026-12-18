import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import PickerWheel from "./PickerWheel";

export type LeadMessage = {
  name: string;
  role?: string;
  image?: string;
  message: string;
  /** Shown on the wheel; cards with the same team share one spot. Defaults to the name. */
  team?: string;
  /** Optional link under the role, e.g. { to: "/team", label: "View Team" }. */
  link?: { to: string; label: string };
};

type LeadMessagesProps = {
  messages: LeadMessage[];
  className?: string;
};

/**
 * Message cards in a single column, with a team wheel to their right on desktop: picking a team
 * scrolls to its first card, and the wheel turns to the team of the card in the middle of the screen.
 */
const LeadMessages = ({ messages, className = "" }: LeadMessagesProps) => {
  const [active, setActive] = useState(0);
  const cards = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    // A thin band across the middle of the screen: the card crossing it is the active one.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(cards.current.indexOf(e.target as HTMLLIElement));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const card of cards.current) if (card) observer.observe(card);
    return () => observer.disconnect();
  }, [messages]);

  const cardTeams = messages.map((m) => m.team ?? m.name);
  const teams = [...new Set(cardTeams)];

  const pick = (t: number) => {
    const i = cardTeams.indexOf(teams[t]);
    setActive(i);
    cards.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const wheel = (
    <PickerWheel
      label="Teams"
      items={teams}
      active={teams.indexOf(cardTeams[active])}
      onPick={pick}
      className="hidden md:block sticky top-[calc(50%-132px)] w-56 lg:w-64 shrink-0"
    />
  );

  return (
    <div className={`mx-auto flex max-w-5xl items-start gap-10 px-4 md:px-8 ${className}`}>
      <ol className="flex min-w-0 flex-1 flex-col gap-10 md:gap-14">
        {messages.map((m, i) => (
          <li
            key={m.name}
            ref={(el) => {
              cards.current[i] = el;
            }}
            className="reveal-on-scroll"
          >
            <article className="lead-card relative overflow-hidden rounded-xl border border-indigo-400/60 p-4 md:p-5 font-rethink text-white">
              <div className="relative flex items-start gap-4 md:gap-6">
                {m.image ? (
                  <img
                    src={m.image}
                    alt=""
                    className="size-20 md:size-24 shrink-0 rounded-full border-2 border-indigo-300/80 object-cover"
                  />
                ) : (
                  <div className="size-20 md:size-24 shrink-0 rounded-full border-2 border-indigo-300/80" />
                )}
                <div className="min-w-0 pt-1">
                  <h3 className="text-2xl md:text-4xl leading-tight">{m.name}</h3>
                  {m.role && <p className="mt-1 text-base md:text-xl text-white/85">{m.role}</p>}
                  {m.link && (
                    <Link
                      to={m.link.to}
                      className="mt-1 inline-block text-base md:text-xl text-indigo-200 hover:text-white hover:underline"
                    >
                      {m.link.label}
                    </Link>
                  )}
                </div>
              </div>
              <blockquote className="relative mt-4 md:ml-30 md:mr-8 rounded-md border border-indigo-400/50 bg-black/25 px-5 py-6 md:py-8 text-center text-sm md:text-base">
                {m.message}
              </blockquote>
            </article>
          </li>
        ))}
      </ol>
      {wheel}
    </div>
  );
};

export default LeadMessages;
