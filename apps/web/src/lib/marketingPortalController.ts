import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "./api";
import { showSiteToast } from "../components/SiteToast";

/**
 * Body for POST /api/admin/marketing-requests. The API saves the request, adds a marketing task
 * and forwards it to the marketing Google Sheet (whose URL lives only on the server).
 * Only the chosen post type's fields are sent. Dates are YYYY-MM-DD strings.
 */
export type MarketingRequestBody = {
  post_type: "event" | "sponsorship";
  marketing_description: string;
  pre_written_captions: string;
  // Event fields
  event_name?: string;
  event_date?: string;
  /** e.g. "6:00pm - 8:00pm", built from the start and end time menus. */
  event_time?: string;
  event_location?: string;
  event_description?: string;
  // Sponsorship fields
  sponsor_name?: string;
  sponsorship_post_date?: string;
  sponsorship_event_name?: string;
  sponsorship_links?: string;
};

type MarketingRequestCreated = { id: string; task_id: string; sheet_updated: boolean };

export type TimeOption = { value: string; label: string };

/** "18:15" → "6:15pm". */
export function formatTime(value: string): string {
  const [h, m] = value.split(":").map(Number);
  const suffix = h < 12 ? "am" : "pm";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")}${suffix}`;
}

/** Every 15 minutes of the day, as "HH:MM" values (which sort as strings) with readable labels. */
export const TIME_OPTIONS: TimeOption[] = Array.from({ length: 24 * 4 }, (_, i) => {
  const value = `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`;
  return { value, label: formatTime(value) };
});

export interface MarketingFormState {
  postType: "event" | "sponsorship" | "";
  showDialog: boolean;
  // Event fields
  eventName: string;
  eventDate: string;
  eventStartTime: string;
  eventEndTime: string;
  eventLocation: string;
  eventDescription: string;
  // Sponsorship fields
  sponsorName: string;
  sponsorshipPostDate: string;
  sponsorshipEventName: string;
  sponsorshipLinks: string;
  // Common fields
  marketingDescription: string;
  preWrittenCaptions: string;
}

export interface MarketingFormSetters {
  setPostType: (value: "event" | "sponsorship" | "") => void;
  setShowDialog: (value: boolean) => void;
  setEventName: (value: string) => void;
  setEventDate: (value: string) => void;
  setEventStartTime: (value: string) => void;
  setEventEndTime: (value: string) => void;
  setEventLocation: (value: string) => void;
  setEventDescription: (value: string) => void;
  setSponsorName: (value: string) => void;
  setSponsorshipPostDate: (value: string) => void;
  setSponsorshipEventName: (value: string) => void;
  setSponsorshipLinks: (value: string) => void;
  setMarketingDescription: (value: string) => void;
  setPreWrittenCaptions: (value: string) => void;
}

export function buildMarketingRequestBody(state: MarketingFormState): MarketingRequestBody | null {
  if (!state.postType) return null;
  return {
    post_type: state.postType,
    ...(state.postType === "event" && {
      event_name: state.eventName,
      event_date: state.eventDate,
      event_time: `${formatTime(state.eventStartTime)} - ${formatTime(state.eventEndTime)}`,
      event_location: state.eventLocation,
      event_description: state.eventDescription,
    }),
    ...(state.postType === "sponsorship" && {
      sponsor_name: state.sponsorName,
      sponsorship_post_date: state.sponsorshipPostDate,
      sponsorship_event_name: state.sponsorshipEventName,
      sponsorship_links: state.sponsorshipLinks,
    }),
    marketing_description: state.marketingDescription,
    pre_written_captions: state.preWrittenCaptions,
  };
}

function clearMarketingForm(setters: MarketingFormSetters) {
  setters.setPostType("");
  setters.setEventName("");
  setters.setEventDate("");
  setters.setEventStartTime("");
  setters.setEventEndTime("");
  setters.setEventLocation("");
  setters.setEventDescription("");
  setters.setSponsorName("");
  setters.setSponsorshipPostDate("");
  setters.setSponsorshipEventName("");
  setters.setSponsorshipLinks("");
  setters.setMarketingDescription("");
  setters.setPreWrittenCaptions("");
}

export async function handleMarketingSubmit(
  e: React.FormEvent,
  state: MarketingFormState,
  setters: MarketingFormSetters,
  onUnauthorized: () => void,
) {
  e.preventDefault();

  if (state.postType === "event" && state.eventEndTime <= state.eventStartTime) {
    showSiteToast("The end time must be after the start time.", { variant: "error" });
    return;
  }

  const body = buildMarketingRequestBody(state);
  if (!body) {
    showSiteToast("Choose a post type first.", { variant: "error" });
    return;
  }

  let created: MarketingRequestCreated;
  try {
    created = await api<MarketingRequestCreated>("/api/admin/marketing-requests", {
      method: "POST",
      body,
    });
  } catch (error) {
    // Keep everything the user typed so they can try again.
    if (error instanceof ApiError) {
      showSiteToast(error.message, { variant: "error" });
      if (error.status === 401) onUnauthorized();
    } else {
      showSiteToast("Couldn't reach the server. Check your connection and try again.", {
        variant: "error",
      });
    }
    return;
  }

  setters.setShowDialog(true);
  clearMarketingForm(setters);

  if (!created.sheet_updated) {
    showSiteToast("Saved, but it didn't reach the Google Sheet. Let the marketing team know.", {
      autoClose: 8000,
    });
  }
}

export function closeMarketingDialog(setShowDialog: (value: boolean) => void) {
  setShowDialog(false);
}

export function useMarketingPortal() {
  const navigate = useNavigate();
  const [postType, setPostType] = useState<"event" | "sponsorship" | "">("");
  const [showDialog, setShowDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Event fields
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventStartTime, setEventStartTimeState] = useState("");
  const [eventEndTime, setEventEndTime] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDescription, setEventDescription] = useState("");

  // Sponsorship fields
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorshipPostDate, setSponsorshipPostDate] = useState("");
  const [sponsorshipEventName, setSponsorshipEventName] = useState("");
  const [sponsorshipLinks, setSponsorshipLinks] = useState("");

  // Common fields
  const [marketingDescription, setMarketingDescription] = useState("");
  const [preWrittenCaptions, setPreWrittenCaptions] = useState("");

  /** Clears the end time when a new start time comes at or after it. */
  const setEventStartTime = (value: string) => {
    setEventStartTimeState(value);
    if (value && eventEndTime && eventEndTime <= value) setEventEndTime("");
  };

  /** End times on offer: only those after the chosen start. */
  const endTimeOptions = eventStartTime
    ? TIME_OPTIONS.filter((t) => t.value > eventStartTime)
    : TIME_OPTIONS;

  const handleSubmit = async (e: React.FormEvent) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await handleMarketingSubmit(
        e,
        {
          postType,
          eventName,
          eventDate,
          eventStartTime,
          eventEndTime,
          eventLocation,
          eventDescription,
          sponsorName,
          sponsorshipPostDate,
          sponsorshipEventName,
          sponsorshipLinks,
          marketingDescription,
          preWrittenCaptions,
          showDialog,
        },
        {
          setPostType,
          setShowDialog,
          setEventName,
          setEventDate,
          setEventStartTime: setEventStartTimeState,
          setEventEndTime,
          setEventLocation,
          setEventDescription,
          setSponsorName,
          setSponsorshipPostDate,
          setSponsorshipEventName,
          setSponsorshipLinks,
          setMarketingDescription,
          setPreWrittenCaptions,
        },
        () => navigate("/admin/login"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeDialog = () => {
    closeMarketingDialog(setShowDialog);
  };

  useEffect(() => {
    if (showDialog) {
      const timer = setTimeout(() => {
        setShowDialog(false);
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [showDialog]);

  return {
    postType,
    showDialog,
    eventName,
    eventDate,
    eventStartTime,
    eventEndTime,
    endTimeOptions,
    eventLocation,
    eventDescription,
    sponsorName,
    sponsorshipPostDate,
    sponsorshipEventName,
    sponsorshipLinks,
    marketingDescription,
    preWrittenCaptions,
    setPostType,
    setEventName,
    setEventDate,
    setEventStartTime,
    setEventEndTime,
    setEventLocation,
    setEventDescription,
    setSponsorName,
    setSponsorshipPostDate,
    setSponsorshipEventName,
    setSponsorshipLinks,
    setMarketingDescription,
    setPreWrittenCaptions,
    handleSubmit,
    closeDialog,
    isSubmitting,
  };
}
