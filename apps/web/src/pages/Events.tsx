import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Header from "../components/Header";
import Footer from "../components/Footer";
import EventsCard from "../components/EventsCard";
import { EventSection } from "../components/EventSection";
import { isFeatureEnabled } from "../lib/featureFlags";
import { onPageNotFound } from "../lib/pageNotFoundController";
import { useEvents, PublicEvent } from "../lib/eventsController";
import { showSiteToast } from "../components/SiteToast";
import BinaryBackground from "../components/BinaryBackground";
import { consumeSignupCompleteForEvent } from "../lib/eventRsvpMemberFlowStorage";
import { PageMessage } from "../components/PageMessage";

const Events = () => {
  const { upcomingEvents, pastEvents: pastOldestFirst, loading, error } = useEvents();
  const pastEvents = useMemo(() => [...pastOldestFirst].reverse(), [pastOldestFirst]);

  // state for focused event card (for overlay)
  const [focusedEventId, setFocusedEventId] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Email to prefill in RSVP dialog after returning from /join mid-RSVP
  const [postJoinRsvp, setPostJoinRsvp] = useState<{
    eventId: string;
    email: string;
  } | null>(null);

  // Back from Stripe Checkout. The RSVP is saved by Stripe's webhook afterwards, and it can still be
  // refused (event full, code used up), so this confirms the payment only, not the spot.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("rsvp_paid") !== "1") return;

    showSiteToast("Payment received. We're confirming your spot now.", {
      variant: "success",
      position: "top-center",
    });
    params.delete("rsvp_paid");
    const next = params.toString();
    navigate(
      {
        pathname: location.pathname,
        search: next ? `?${next}` : "",
        hash: location.hash,
      },
      { replace: true },
    );
  }, [location.search, location.pathname, location.hash, navigate]);

  useEffect(() => {
    if (!isFeatureEnabled("events_page_is_enabled")) {
      onPageNotFound();
    }
  }, []);

  // Handle URL hash to auto-focus an event card (only on initial load)
  const initialHashProcessed = useRef(false);
  const [jumpToId, setJumpToId] = useState<string | null>(null);

  useEffect(() => {
    // Only process hash once on initial load
    if (initialHashProcessed.current) return;

    const hash = location.hash.slice(1); // Remove the # symbol
    if (hash && !loading) {
      // Find the event in upcoming or past events
      const allEvents = [...upcomingEvents, ...pastEvents];
      const targetEvent = allEvents.find((e) => e.id === hash);

      if (targetEvent) {
        initialHashProcessed.current = true;

        // Resume RSVP after a signup completed as part of the RSVP flow
        const joinEmail = consumeSignupCompleteForEvent(hash);
        if (joinEmail) {
          setPostJoinRsvp({ eventId: hash, email: joinEmail });
        }

        // Each section shows the page the event is on.
        setJumpToId(hash);

        // Set focused event after a short delay to allow page change
        setTimeout(() => {
          setFocusedEventId(hash);
          // Scroll to the card
          const cardElement = document.getElementById(`event-card-${hash}`);
          if (cardElement) {
            cardElement.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }, 100);
      }
    }
  }, [location.hash, loading, upcomingEvents, pastEvents]);

  // Close focused card when clicking overlay or pressing Escape
  const handleOverlayClick = useCallback(() => {
    setFocusedEventId(null);
    // Clear the hash from URL without page reload
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && focusedEventId) {
        handleOverlayClick();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [focusedEventId, handleOverlayClick]);

  // Handler for card flip changes
  const handleCardFlipChange = useCallback((eventId: string, flipped: boolean) => {
    if (flipped) {
      setFocusedEventId(eventId);
      // Update URL hash
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}#${eventId}`,
      );
    } else {
      setFocusedEventId(null);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  const card = (event: PublicEvent, registerUrl: string) => (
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
      registerUrl={registerUrl}
      paymentEnabled={event.payment_enabled}
      chargeAmount={event.charge_amount}
      bankTransferEnabled={event.bank_transfer_enabled}
      groupRSVPEnabled={event.group_rsvp_enabled}
      groupRSVPMaxEmails={event.group_rsvp_max_emails}
      rsvpQuestions={event.rsvp_questions}
      isFlipped={focusedEventId === event.id}
      onFlipChange={(flipped) => handleCardFlipChange(event.id, flipped)}
      postJoinRsvpEmail={
        postJoinRsvp && postJoinRsvp.eventId === event.id ? postJoinRsvp.email : undefined
      }
    />
  );

  if (!isFeatureEnabled("events_page_is_enabled")) {
    return null;
  }

  if (loading) {
    return <PageMessage background>Loading events...</PageMessage>;
  }

  if (error) {
    return (
      <PageMessage background error>
        {error}
      </PageMessage>
    );
  }

  return (
    <main className="relative min-h-screen select-none">
      {/* Focus overlay */}
      <AnimatePresence>
        {focusedEventId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/30 z-40"
            onClick={handleOverlayClick}
          />
        )}
      </AnimatePresence>

      <BinaryBackground />

      {/* Purple Star Field Background */}
      {/*<div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden opacity-50">
        {starField}
      </div>*/}

      <Header />

      <EventSection
        title="Upcoming Events"
        events={upcomingEvents}
        upcoming
        jumpToId={jumpToId}
        mobileTitleClassName="mt-[5vh]"
        renderCard={(event) => card(event, event.register_url || "")}
      />
      <EventSection
        title="Past Events"
        events={pastEvents}
        upcoming={false}
        jumpToId={jumpToId}
        renderCard={(event) => card(event, "")}
      />

      <Footer />
    </main>
  );
};

export default Events;
