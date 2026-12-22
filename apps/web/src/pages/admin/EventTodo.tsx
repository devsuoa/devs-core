import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { PageTitle } from "../../components/PageTitle";
import EventsCard from "../../components/EventsCard";
import Pagination from "../../components/Pagination";
import BinaryBackground from "../../components/BinaryBackground";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import { PublicEvent } from "../../lib/eventsController";
import { useEventsManagement } from "../../lib/manageEventsController";
import { EventTodoPanel } from "./eventTodo/EventTodoPanel";

const getScreenSize = () => {
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 768) return "sm";
  if (w < 1024) return "tablet";
  if (w < 1280) return "desktop";
  return "large";
};

const getEventsPerPage = (isUpcoming: boolean) => {
  const s = getScreenSize();
  if (isUpcoming) {
    return s === "mobile" || s === "sm" || s === "tablet" ? 2 : 3;
  }
  return s === "mobile" ? 3 : s === "sm" || s === "tablet" ? 4 : 6;
};

export default function EventTodo() {
  const { loading: authLoading, authorized } = useAdminDashboard();
  const { events, loading: eventsLoading, error } = useEventsManagement(authorized);

  // Same split as the public events page: upcoming are live and today or later, oldest first.
  const { upcomingEvents, pastEvents } = useMemo(() => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const byDate = [...events].sort((a, b) => a.event_date.localeCompare(b.event_date));
    const isPast = (e: PublicEvent) => new Date(e.event_date) < today;
    return {
      upcomingEvents: byDate.filter((e) => !isPast(e) && e.is_active),
      pastEvents: byDate.filter(isPast),
    };
  }, [events]);

  const [selectedEvent, setSelectedEvent] = useState<PublicEvent | null>(null);

  // Pagination
  const [upcomingPage, setUpcomingPage] = useState(0);
  const [pastPage, setPastPage] = useState(0);
  const [upcomingPerPage, setUpcomingPerPage] = useState(() => getEventsPerPage(true));
  const [pastPerPage, setPastPerPage] = useState(() => getEventsPerPage(false));
  const [upcomingDirection, setUpcomingDirection] = useState(1);
  const [pastDirection, setPastDirection] = useState(1);

  // Tag filters
  const [upcomingTagFilter, setUpcomingTagFilter] = useState<string | null>(null);
  const [pastTagFilter, setPastTagFilter] = useState<string | null>(null);

  const upcomingTags = useMemo(() => {
    const tags = new Set<string>();
    upcomingEvents.forEach((e) => {
      if (e.tag) e.tag.split(",").forEach((t) => tags.add(t.trim()));
    });
    return Array.from(tags).filter(Boolean);
  }, [upcomingEvents]);

  const pastTags = useMemo(() => {
    const tags = new Set<string>();
    pastEvents.forEach((e) => {
      if (e.tag) e.tag.split(",").forEach((t) => tags.add(t.trim()));
    });
    return Array.from(tags).filter(Boolean);
  }, [pastEvents]);

  const filteredUpcoming = useMemo(() => {
    if (!upcomingTagFilter) return upcomingEvents;
    return upcomingEvents.filter(
      (e) =>
        e.tag &&
        e.tag
          .split(",")
          .map((t) => t.trim())
          .includes(upcomingTagFilter),
    );
  }, [upcomingEvents, upcomingTagFilter]);

  const filteredPast = useMemo(() => {
    if (!pastTagFilter) return pastEvents;
    return pastEvents.filter(
      (e) =>
        e.tag &&
        e.tag
          .split(",")
          .map((t) => t.trim())
          .includes(pastTagFilter),
    );
  }, [pastEvents, pastTagFilter]);

  // Swipe state
  const [upcomingTouchStart, setUpcomingTouchStart] = useState<number | null>(null);
  const [upcomingTouchEnd, setUpcomingTouchEnd] = useState<number | null>(null);
  const [pastTouchStart, setPastTouchStart] = useState<number | null>(null);
  const [pastTouchEnd, setPastTouchEnd] = useState<number | null>(null);
  const minSwipe = 50;

  useEffect(() => {
    const handleResize = () => {
      setUpcomingPage(0);
      setPastPage(0);
      setUpcomingPerPage(getEventsPerPage(true));
      setPastPerPage(getEventsPerPage(false));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedEvent(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const paginate = (items: PublicEvent[], page: number, perPage: number) => ({
    items: items.slice(page * perPage, page * perPage + perPage),
    totalPages: Math.ceil(items.length / perPage),
  });

  const { items: paginatedUpcoming, totalPages: upcomingTotalPages } = paginate(
    filteredUpcoming,
    upcomingPage,
    upcomingPerPage,
  );
  const { items: paginatedPast, totalPages: pastTotalPages } = paginate(
    filteredPast,
    pastPage,
    pastPerPage,
  );

  const handleUpcomingPageChange = (newPage: number) => {
    setUpcomingDirection(newPage > upcomingPage ? 1 : -1);
    setTimeout(() => setUpcomingPage(newPage), 0);
  };
  const handlePastPageChange = (newPage: number) => {
    setPastDirection(newPage > pastPage ? 1 : -1);
    setTimeout(() => setPastPage(newPage), 0);
  };

  const handleCardFlipChange = useCallback((event: PublicEvent, flipped: boolean) => {
    if (flipped) setSelectedEvent(event);
  }, []);

  const closePanel = useCallback(() => setSelectedEvent(null), []);

  if (authLoading) {
    return (
      <>
        <BinaryBackground />
        <Header />
        <div className="flex items-center justify-center h-[80vh]">
          <p className="font-pixelify text-white">Loading...</p>
        </div>
        <Footer />
      </>
    );
  }

  if (!authorized) return null;

  if (eventsLoading) {
    return (
      <main className="relative min-h-screen">
        <BinaryBackground />
        <Header />
        <div className="flex justify-center mt-[20vh] min-h-[80vh]">
          <p className="font-pixelify text-white">Loading events...</p>
        </div>
        <Footer />
      </main>
    );
  }

  if (error) {
    return (
      <main className="relative min-h-screen">
        <BinaryBackground />
        <Header />
        <div className="flex justify-center mt-[20vh] min-h-[80vh]">
          <p role="alert" className="font-pixelify text-red-400">
            Couldn't load events: {error}
          </p>
        </div>
        <Footer />
      </main>
    );
  }

  return (
    <main className="relative min-h-screen select-none">
      {/* Overlay behind panel on desktop */}
      <AnimatePresence>
        {selectedEvent && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/30 z-40 hidden sm:block"
            onClick={closePanel}
          />
        )}
      </AnimatePresence>

      <BinaryBackground />
      <Header />

      {/* Back to dashboard */}
      <div className="mx-[1vw] sm:mx-[5vw] md:mx-[6vw] lg:mx-[7.5vw] mt-4">
        <Link
          to="/admin/dashboard"
          className="font-silkscreen text-white/40 hover:text-white text-xs transition-colors"
        >
          ← Dashboard
        </Link>
      </div>

      {/* UPCOMING EVENTS */}
      <div className="lg:hidden min-h-[10vh]">
        <PageTitle title="Upcoming Events" className="scale-110 ml-5" />
      </div>
      <div className="hidden lg:flex mx-auto w-[88.75vw] justify-between">
        <PageTitle title="Upcoming Events" className="pl-0! ml-20! scale-110" />
        <div className="flex items-center gap-3 mr-[4.725vw]">
          <span className="font-silkscreen text-white/60 text-base mr-2">Filter:</span>
          <button
            onClick={() => {
              setUpcomingTagFilter(null);
              setUpcomingPage(0);
            }}
            className={`px-4 py-2 font-silkscreen text-base border transition-colors ${upcomingTagFilter === null ? "bg-purple-500/30 border-purple-400 text-white" : "border-white/30 text-white/60 hover:border-white/50 hover:text-white"}`}
          >
            All
          </button>
          {upcomingTags.map((tag) => (
            <button
              key={tag}
              onClick={() => {
                setUpcomingTagFilter(tag!);
                setUpcomingPage(0);
              }}
              className={`px-4 py-2 font-silkscreen text-base border transition-colors ${upcomingTagFilter === tag ? "bg-purple-500/30 border-purple-400 text-white" : "border-white/30 text-white/60 hover:border-white/50 hover:text-white"}`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <section
        className="transition-all duration-500 ease-in-out mx-[1vw] sm:mx-[5vw] md:mx-[6vw] lg:mx-[7.5vw] mb-[3vh] sm:mb-[4vh] md:mb-[5vh] min-h-[20vh]"
        onTouchStart={(e) => {
          setUpcomingTouchEnd(null);
          setUpcomingTouchStart(e.targetTouches[0].clientX);
        }}
        onTouchMove={(e) => setUpcomingTouchEnd(e.targetTouches[0].clientX)}
        onTouchEnd={() => {
          if (!upcomingTouchStart || !upcomingTouchEnd) return;
          const d = upcomingTouchStart - upcomingTouchEnd;
          if (d > minSwipe && upcomingPage < upcomingTotalPages - 1)
            handleUpcomingPageChange(upcomingPage + 1);
          if (d < -minSwipe && upcomingPage > 0) handleUpcomingPageChange(upcomingPage - 1);
        }}
      >
        {upcomingEvents.length === 0 ? (
          <p className="font-pixelify text-white text-center text-sm sm:text-base">
            No upcoming events.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-8 sm:gap-y-10 md:gap-y-12 lg:gap-y-15 gap-x-4 sm:gap-x-6 md:gap-x-8 justify-items-center">
              <AnimatePresence mode="wait" initial={false}>
                {paginatedUpcoming.map((event, index) => (
                  <motion.div
                    key={`${event.id}-${upcomingPage}`}
                    initial={{ opacity: 0, x: upcomingDirection * 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: upcomingDirection * -30 }}
                    transition={{
                      duration: 0.4,
                      delay: index * 0.1,
                      ease: "easeInOut",
                    }}
                  >
                    <EventsCard
                      id={event.id}
                      title={event.title}
                      image={event.image_url || "/events/placeholder_event.png"}
                      imageAlt={event.title}
                      tag={event.tag || "Event"}
                      date={event.event_date}
                      time={event.event_time || ""}
                      location={event.location || ""}
                      description={event.description || ""}
                      registerUrl=""
                      groupRSVPEnabled={false}
                      rsvpQuestions={[]}
                      isFlipped={false}
                      onFlipChange={(flipped) => handleCardFlipChange(event, flipped)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            {upcomingTotalPages > 1 && (
              <div className="flex justify-center items-center mt-6 sm:mt-8 md:mt-10 font-silkscreen">
                <Pagination
                  currentPage={upcomingPage}
                  totalPages={upcomingTotalPages}
                  onPageChange={handleUpcomingPageChange}
                />
              </div>
            )}
          </>
        )}
      </section>

      {/* PAST EVENTS */}
      <div className="lg:hidden">
        <PageTitle title="Past Events" className="scale-110 ml-5" />
      </div>
      <div className="hidden lg:flex mx-auto w-[88.75vw] justify-between">
        <PageTitle title="Past Events" className="pl-0! ml-20! scale-110" />
        <div className="flex items-center gap-3 mr-[4.725vw]">
          <span className="font-silkscreen text-white/60 text-base mr-2">Filter:</span>
          <button
            onClick={() => {
              setPastTagFilter(null);
              setPastPage(0);
            }}
            className={`px-4 py-2 font-silkscreen text-base border transition-colors ${pastTagFilter === null ? "bg-purple-500/30 border-purple-400 text-white" : "border-white/30 text-white/60 hover:border-white/50 hover:text-white"}`}
          >
            All
          </button>
          {pastTags.map((tag) => (
            <button
              key={tag}
              onClick={() => {
                setPastTagFilter(tag!);
                setPastPage(0);
              }}
              className={`px-4 py-2 font-silkscreen text-base border transition-colors ${pastTagFilter === tag ? "bg-purple-500/30 border-purple-400 text-white" : "border-white/30 text-white/60 hover:border-white/50 hover:text-white"}`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <section
        className="transition-all duration-500 ease-in-out mx-[6.5vw] sm:mx-[5vw] md:mx-[6vw] lg:mx-[7.5vw] mb-[3vh] sm:mb-[4vh] md:mb-[5vh] min-h-[20vh]"
        onTouchStart={(e) => {
          setPastTouchEnd(null);
          setPastTouchStart(e.targetTouches[0].clientX);
        }}
        onTouchMove={(e) => setPastTouchEnd(e.targetTouches[0].clientX)}
        onTouchEnd={() => {
          if (!pastTouchStart || !pastTouchEnd) return;
          const d = pastTouchStart - pastTouchEnd;
          if (d > minSwipe && pastPage < pastTotalPages - 1) handlePastPageChange(pastPage + 1);
          if (d < -minSwipe && pastPage > 0) handlePastPageChange(pastPage - 1);
        }}
      >
        {pastEvents.length === 0 ? (
          <p className="font-pixelify text-white text-center text-sm sm:text-base">
            No past events.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-8 sm:gap-y-10 md:gap-y-12 lg:gap-y-15 gap-x-4 sm:gap-x-6 md:gap-x-8 justify-items-center">
              <AnimatePresence mode="wait" initial={false}>
                {paginatedPast.map((event, index) => (
                  <motion.div
                    key={`${event.id}-${pastPage}`}
                    initial={{ opacity: 0, x: pastDirection * 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: pastDirection * -30 }}
                    transition={{
                      duration: 0.4,
                      delay: index * 0.1,
                      ease: "easeInOut",
                    }}
                  >
                    <EventsCard
                      id={event.id}
                      title={event.title}
                      image={event.image_url || "/events/placeholder_event.png"}
                      imageAlt={event.title}
                      tag={event.tag || "Event"}
                      date={event.event_date}
                      time={event.event_time || ""}
                      location={event.location || ""}
                      description={event.description || ""}
                      registerUrl=""
                      groupRSVPEnabled={false}
                      rsvpQuestions={[]}
                      isFlipped={false}
                      onFlipChange={(flipped) => handleCardFlipChange(event, flipped)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            {pastTotalPages > 1 && (
              <div className="flex justify-center items-center mt-6 sm:mt-8 md:mt-10 font-silkscreen">
                <Pagination
                  currentPage={pastPage}
                  totalPages={pastTotalPages}
                  onPageChange={handlePastPageChange}
                />
              </div>
            )}
          </>
        )}
      </section>

      <Footer />

      {/* Event todo panel */}
      {selectedEvent && <EventTodoPanel event={selectedEvent} onClose={closePanel} />}
    </main>
  );
}
