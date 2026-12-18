import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Footer from "../components/Footer";
import Header from "../components/Header";
import PixelatedButton from "../components/PixelatedButton";
import SponsorTape from "../components/SponsorTape";
import BinaryBackground from "../components/BinaryBackground";
import CachedImage from "../components/CachedImage";
import { isFeatureEnabled } from "../lib/featureFlags";
import { initAboutHorizontalScroll } from "../lib/aboutController";
import { useEvents } from "../lib/eventsController";
import { currentLeads } from "../lib/teamController";

const DESKTOP = "(min-width: 768px)";
const SLIDES = [1, 2, 3, 4, 5].map((n) => `/home/slideshow/${n}.png`);
const LEADS = currentLeads();
const GLIMPSE_BUTTON =
  "w-[25vw] px-5 py-3 rounded-4xl text-center font-silkscreen text-2xl cursor-pointer transition-colors duration-200 bg-linear-to-br from-purple-900 to-purple-600 hover:from-purple-700 hover:to-purple-500";
const PILL =
  "h-12 w-72 rounded-lg border-2 border-white flex items-center justify-center font-pixelify text-lg";

const About = () => {
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP).matches);
  const containerRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const { upcomingEvents, pastEvents, loading, error } = useEvents();
  const latestEvents = [...upcomingEvents, ...pastEvents].slice(0, 2);

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP);
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Desktop: the photo strip scrolls sideways as you scroll down. Phone: it moves on every 3 seconds.
  useLayoutEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (isDesktop) return initAboutHorizontalScroll(container, track);

    let slide = 0;
    const id = setInterval(() => {
      slide = (slide + 1) % SLIDES.length;
      track.scrollTo({ left: (track.scrollWidth / SLIDES.length) * slide, behavior: "smooth" });
    }, 3000);
    return () => clearInterval(id);
  }, [isDesktop]);

  if (!isFeatureEnabled("about_us_page_is_enabled")) return <Navigate to="/404" replace />;

  return (
    <>
      <BinaryBackground />
      <Header />
      <main className="min-h-screen">
        <img
          src="/branding/text_logo.png"
          alt=""
          className="hidden md:block mx-auto mt-28 mb-6 w-[15vw]"
        />
        <h1 className="mt-24 md:mt-0 md:mb-8 text-center text-3xl md:text-5xl font-silkscreen uppercase">
          About Us
        </h1>

        <section className="max-w-4xl mx-auto px-12 md:px-20 lg:px-0 py-6 md:-mb-20 text-center font-rethink leading-tight md:leading-normal">
          <h2 className="py-4 md:py-0 md:mb-5 text-lg md:text-2xl font-bold">
            Founded in 2019, DEVS has grown to become one of the largest tech clubs in Auckland.
          </h2>
          <p className="text-xs md:text-base">
            DEVS has grown from a small group of curious, passionate students into Auckland's
            largest tech club. What sets us apart is that we are entirely student-led — built by
            students, for students. Every workshop, hackathon, and networking event is designed
            around what our members genuinely want to learn and experience. Our growth reflects the
            strength and energy of our community. From first-year beginners writing their first
            lines of code to experienced developers building full-stack projects, DEVS is a space
            where students support one another, share knowledge openly, and grow together.
          </p>
          <ul className="mt-6 md:mt-14 flex flex-wrap lg:flex-nowrap justify-center gap-3 md:gap-4">
            {LEADS.map((m) => (
              <li key={m.name}>
                <a
                  href={m.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-22 md:w-32.5 flex-col items-center"
                >
                  <img
                    src={m.image}
                    alt=""
                    className="size-18 md:size-24 rounded-full border-2 border-purple-400 object-cover"
                  />
                  <span className="mt-2 text-xs md:text-sm leading-tight">{m.name}</span>
                  <span className="text-[11px] md:text-xs leading-tight text-white/90">
                    {m.role}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* Photo strip */}
        <section ref={containerRef} className="mt-6 md:mt-0 md:h-screen md:overflow-hidden">
          <div
            ref={trackRef}
            className="flex gap-4 pb-4 overflow-x-auto snap-x snap-mandatory touch-pan-x touch-pan-y [scrollbar-width:none] md:h-full md:gap-0 md:pb-0 md:overflow-visible md:snap-none md:will-change-transform md:motion-reduce:overflow-x-auto"
          >
            {SLIDES.map((src) => (
              <div
                key={src}
                className="shrink-0 w-[75vw] snap-center md:w-auto md:min-w-[50vw] md:my-auto"
              >
                <img src={src} alt="" className="h-auto" />
              </div>
            ))}
          </div>
        </section>

        {/* A glimpse into DEVS (desktop only, like the original design) */}
        <section className="hidden md:flex flex-col items-center gap-6 my-60">
          <h2 className="mb-10 text-5xl font-silkscreen whitespace-nowrap">
            &lt; A Glimpse Into DEVS /&gt;
          </h2>
          <div className="flex">
            {/* shortcut: blank until there are gallery photos; put them here once the gallery exists. */}
            <div className="grid grid-cols-2 gap-4 w-[45vw] place-items-center">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="w-[20vw] aspect-square rounded-lg border-2 border-white/20"
                />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4 w-[45vw] place-items-center content-center">
              {loading && <p className="col-span-2">Loading events…</p>}
              {error && <p className="col-span-2">Couldn't load events.</p>}
              {!loading && !error && latestEvents.length === 0 && (
                <p className="col-span-2">No events yet.</p>
              )}
              {latestEvents.map((e) =>
                e.image_url ? (
                  <CachedImage
                    key={e.id}
                    src={e.image_url}
                    alt={e.title}
                    className="w-[20vw] aspect-4/5 object-cover"
                  />
                ) : (
                  <div
                    key={e.id}
                    className="w-[20vw] aspect-4/5 rounded-lg border-2 border-white/20"
                  />
                ),
              )}
            </div>
          </div>
          <div className="flex justify-center gap-[25vw] mt-4">
            {/* shortcut: goes nowhere until the gallery page exists. */}
            <button type="button" className={GLIMPSE_BUTTON}>
              Check Out Our Gallery →
            </button>
            <Link to="/events" className={GLIMPSE_BUTTON}>
              Join our fun events →
            </Link>
          </div>
        </section>

        {/* Sponsors */}
        <section className="my-12 md:my-0">
          <div className="flex flex-col items-center justify-center gap-6 md:gap-3 px-12 md:px-0">
            <h2 className="md:pb-12 text-2xl md:text-4xl font-silkscreen text-center whitespace-nowrap">
              <span className="md:hidden" aria-hidden="true">
                &lt;{" "}
              </span>
              Our Sponsors
              <span className="md:hidden" aria-hidden="true">
                {" "}
                /&gt;
              </span>
            </h2>
            <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-24">
              <p className="max-w-sm md:max-w-md p-0 text-center md:text-left text-white text-sm italic font-rethink">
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
                className="max-w-40 sm:min-w-40 md:w-1/4 md:min-w-0 md:max-w-none"
              />
            </div>
          </div>
          <div className="w-full overflow-hidden mt-6 md:my-24">
            <SponsorTape />
          </div>
        </section>

        {/* Why join */}
        <section className="my-12 md:my-0">
          <div className="flex flex-col md:flex-row items-center justify-center gap-3 md:gap-x-16 md:p-20 lg:p-0">
            <div className="flex flex-col items-center md:items-start gap-3 md:mt-4">
              <h2 className="pb-4 md:pb-12 text-2xl md:text-4xl text-center md:text-left font-silkscreen">
                Why Join Us?
              </h2>
              <div className={`${PILL} bg-pink-400/80`}>connect with industry</div>
              <div className={`${PILL} bg-blue-400/80`}>develop your skills</div>
              <div className={`${PILL} bg-purple-400/80`}>meet new people</div>
            </div>
            <div className="max-w-md pt-4 md:pt-12">
              <img src={SLIDES[0]} alt="" />
            </div>
          </div>
        </section>

        {/* Team photo */}
        <section className="my-12 px-4 md:mt-24 md:mb-0 md:px-0">
          <div className="flex flex-col items-center justify-center gap-4 md:gap-0">
            <img
              src="/team/execs/2026/team.png"
              alt="2025/26 DEVS Exec Photo"
              className="w-full md:w-[70%] h-auto"
            />
            <p className="md:mt-2 text-center text-white text-sm italic font-rethink">
              2025/26 DEVS Exec Team
            </p>
            <PixelatedButton
              to="/team"
              alt="Meet the team"
              inactive="/buttons/team/meet_the_team_inactive.png"
              hover="/buttons/team/meet_the_team_hover.png"
              clicked="/buttons/team/meet_the_team_click.png"
              className="max-w-40 sm:min-w-40 my-6 md:min-w-0 md:max-w-60 md:mt-12 md:mb-0"
            />
          </div>
        </section>

        {/* Meet DEVA */}
        <section className="px-12 md:px-0">
          <div className="flex flex-col md:flex-row items-center justify-center gap-3 md:gap-x-16 md:p-25 lg:mt-20 lg:p-0">
            <div className="w-full max-w-md text-center md:text-left">
              <p className="text-2xl md:text-base font-bold md:font-normal font-pixelify">
                meet our mascot
              </p>
              <h2 className="pb-4 -ml-2 md:ml-0 text-8xl font-silkscreen">DEVA</h2>
              <p className="text-white text-sm italic font-rethink">
                Meet Deva, the official mascot of the Developers Society! 🖥️💡 Deva isn't just any
                computer—she's curious, clever, and always ready to debug a problem or spark a new
                idea. Whether it's coding challenges, hackathons, or late-night brainstorming
                sessions, Deva is here to inspire developers of all levels to think creatively,
                collaborate fearlessly, and keep building the future—one line of code at a time.
              </p>
            </div>
            <div className="w-full max-w-md pt-3 md:pt-12">
              <img
                src="/branding/deva_wave.png"
                alt="DEVA"
                className="w-full h-auto scale-x-[-1]"
              />
            </div>
          </div>
        </section>

        {/* Join */}
        <section className="my-12 md:my-24 px-12 md:px-0">
          <div className="flex flex-col items-center justify-center gap-6 md:gap-0">
            <div className="flex flex-col items-center gap-4 md:gap-0">
              <img src="/landing/file.png" alt="" className="w-20 md:w-auto h-auto" />
              <h2 className="md:mt-8 max-w-sm md:max-w-lg text-2xl md:text-4xl text-center font-silkscreen leading-tight md:leading-normal">
                Ready to start your journey with DEVS?
              </h2>
            </div>
            <div className="flex justify-center w-1/2 md:w-[50vw] md:my-12">
              <PixelatedButton
                to="/join"
                alt="Join us"
                inactive="/buttons/join/join_us_inactive.png"
                hover="/buttons/join/join_us_hover.png"
                clicked="/buttons/join/join_us_click.png"
                className="w-full md:w-1/4"
              />
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
};

export default About;
