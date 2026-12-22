import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import EventsCard from "../../components/EventsCard";
import { EventSection } from "../../components/EventSection";
import BinaryBackground from "../../components/BinaryBackground";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import { PublicEvent } from "../../lib/eventsController";
import { useEventsManagement } from "../../lib/manageEventsController";
import { EventTodoPanel } from "./eventTodo/EventTodoPanel";
import { PageMessage } from "../../components/PageMessage";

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedEvent(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const closePanel = useCallback(() => setSelectedEvent(null), []);

  // Opening a card opens its to-do panel instead of flipping it.
  const card = (event: PublicEvent) => (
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
      onFlipChange={(flipped) => flipped && setSelectedEvent(event)}
    />
  );

  if (authLoading) {
    return <PageMessage background>Loading...</PageMessage>;
  }

  if (!authorized) return null;

  if (eventsLoading) {
    return <PageMessage background>Loading events...</PageMessage>;
  }

  if (error) {
    return (
      <PageMessage background error>
        Couldn't load events: {error}
      </PageMessage>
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

      <EventSection title="Upcoming Events" events={upcomingEvents} upcoming renderCard={card} />
      <EventSection title="Past Events" events={pastEvents} upcoming={false} renderCard={card} />

      <Footer />

      {/* Event todo panel */}
      {selectedEvent && <EventTodoPanel event={selectedEvent} onClose={closePanel} />}
    </main>
  );
}
