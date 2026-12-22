import React from "react";
import EventsCard from "../../../components/EventsCard";
import { Event, EventFormData } from "../../../lib/manageEventsController";
import { formatTime } from "../../../lib/marketingPortalController";

/** The event as it will look on the Events page, before it's saved. */
export const EventPreview: React.FC<{
  formData: EventFormData;
  startTime: string;
  endTime: string;
  editingEvent: Event | null;
  onClose: () => void;
}> = ({ formData, startTime, endTime, editingEvent, onClose }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Event preview"
    className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4"
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    {/* The same widths as the card on the Events page (EventsCard), so the preview is true to size. */}
    <div className="w-[75vw] sm:w-[44vw] md:w-[40vw] lg:w-[28vw] xl:w-[26vw] 2xl:w-[22vw]">
      <EventsCard
        previewMode
        id={editingEvent?.id ?? "preview"}
        title={formData.title || "Untitled event"}
        image={formData.image_url || "/events/placeholder_event.png"}
        imageAlt={formData.title || "Event"}
        tag={formData.tag || "Event"}
        date={formData.event_date || new Date().toISOString().slice(0, 10)}
        time={startTime && endTime ? `${formatTime(startTime)} - ${formatTime(endTime)}` : ""}
        location={formData.location || ""}
        description={formData.description || ""}
        registerUrl={formData.register_url || ""}
        paymentEnabled={formData.payment_enabled}
        chargeAmount={formData.charge_amount}
        bankTransferEnabled={formData.bank_transfer_enabled}
        groupRSVPEnabled={formData.group_rsvp_enabled}
        groupRSVPMaxEmails={formData.group_rsvp_max_emails}
        rsvpQuestions={formData.rsvp_questions}
      />
    </div>
  </div>
);
