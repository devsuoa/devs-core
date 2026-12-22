import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "./api";
import { showSiteToast } from "../components/SiteToast";

/**
 * Body for POST /api/admin/marketing-requests. The API saves the request and adds a marketing task.
 * Only the chosen post type's fields are sent. Dates are YYYY-MM-DD strings.
 */
export type MarketingRequestBody = {
  post_type: "event" | "sponsorship";
  marketing_description: string;
  pre_written_captions: string;
  // Event fields
  event_name?: string;
  event_date?: string;
  /** e.g. "6:00pm - 8:00pm", built from the start and end times. */
  event_time?: string;
  event_location?: string;
  event_description?: string;
  // Sponsorship fields
  sponsor_name?: string;
  sponsorship_post_date?: string;
  sponsorship_event_name?: string;
  sponsorship_links?: string;
  sponsorship_description?: string;
};

type MarketingRequestCreated = { id: string; task_id: string };

/** "18:15" → "6:15pm". */
export function formatTime(value: string): string {
  const [h, m] = value.split(":").map(Number);
  const suffix = h < 12 ? "am" : "pm";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")}${suffix}`;
}

/** "6:15pm" or "6:15 PM" → "18:15", for a time picker; "" when it isn't a time. */
export function parseTime(text: string): string {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i.exec(text.trim());
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  if (hour < 1 || hour > 12 || minute > 59) return "";
  const h24 = (hour % 12) + (match[3].toLowerCase() === "pm" ? 12 : 0);
  return `${String(h24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** The API's longest allowed value per field (see MarketingController). Used as each input's maxLength. */
export const MAX_LENGTH = {
  name: 200,
  location: 300,
  links: 5000,
  text: 10_000,
} as const;

/** Form labels for the field names the API reports in a 400's `fields`. */
const FIELD_LABELS: Record<string, string> = {
  postType: "post type",
  eventName: "Name of the Event",
  eventDate: "Date of Event",
  eventTime: "Time of Event",
  eventLocation: "Location of Event",
  eventDescription: "Description of Event",
  sponsorName: "Name of the Sponsor",
  sponsorshipPostDate: "Date it needs to be posted by",
  sponsorshipEventName: "Name of the Sponsorship Event",
  sponsorshipLinks: "Related Hyperlinks",
  sponsorshipDescription: "Description of the Sponsorship",
  marketingDescription: "Description/Purpose of Marketing",
  preWrittenCaptions: "Pre written captions",
};

export interface MarketingForm {
  postType: "event" | "sponsorship" | "";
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
  sponsorshipDescription: string;
  // Common fields
  marketingDescription: string;
  preWrittenCaptions: string;
}

export const EMPTY_MARKETING_FORM: MarketingForm = {
  postType: "",
  eventName: "",
  eventDate: "",
  eventStartTime: "",
  eventEndTime: "",
  eventLocation: "",
  eventDescription: "",
  sponsorName: "",
  sponsorshipPostDate: "",
  sponsorshipEventName: "",
  sponsorshipLinks: "",
  sponsorshipDescription: "",
  marketingDescription: "",
  preWrittenCaptions: "",
};

export function buildMarketingRequestBody(form: MarketingForm): MarketingRequestBody | null {
  if (!form.postType) return null;
  return {
    post_type: form.postType,
    ...(form.postType === "event" && {
      event_name: form.eventName,
      event_date: form.eventDate,
      event_time: `${formatTime(form.eventStartTime)} - ${formatTime(form.eventEndTime)}`,
      event_location: form.eventLocation,
      event_description: form.eventDescription,
    }),
    ...(form.postType === "sponsorship" && {
      sponsor_name: form.sponsorName,
      sponsorship_post_date: form.sponsorshipPostDate,
      sponsorship_event_name: form.sponsorshipEventName,
      sponsorship_links: form.sponsorshipLinks,
      sponsorship_description: form.sponsorshipDescription,
    }),
    marketing_description: form.marketingDescription,
    pre_written_captions: form.preWrittenCaptions,
  };
}

/** Sends the request. Returns whether it was saved; on failure shows why and keeps the form. */
export async function submitMarketingRequest(
  form: MarketingForm,
  onUnauthorized: () => void,
): Promise<boolean> {
  if (form.postType === "event" && form.eventEndTime <= form.eventStartTime) {
    showSiteToast("The end time must be after the start time.", { variant: "error" });
    return false;
  }

  const body = buildMarketingRequestBody(form);
  if (!body) {
    showSiteToast("Choose a post type first.", { variant: "error" });
    return false;
  }

  try {
    await api<MarketingRequestCreated>("/api/admin/marketing-requests", {
      method: "POST",
      body,
    });
    return true;
  } catch (error) {
    // Keep everything the user typed so they can try again.
    if (error instanceof ApiError && error.status >= 500) {
      // The API is down or broke (the dev proxy also answers 500 when the API isn't running).
      showSiteToast(
        "Something went wrong on our side. Your answers are still here, so try again in a minute.",
        { variant: "error" },
      );
    } else if (error instanceof ApiError) {
      const badFields = Object.keys(error.fields ?? {}).map((f) => FIELD_LABELS[f] ?? f);
      showSiteToast(badFields.length ? `Please check: ${badFields.join(", ")}.` : error.message, {
        variant: "error",
      });
      if (error.status === 401) onUnauthorized();
    } else {
      showSiteToast("Couldn't reach the server. Check your connection and try again.", {
        variant: "error",
      });
    }
    return false;
  }
}

export function useMarketingPortal() {
  const navigate = useNavigate();
  const [form, setForm] = useState<MarketingForm>(EMPTY_MARKETING_FORM);
  const [showDialog, setShowDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // State only updates on the next render, so quick repeat clicks would all see `false`.
  // The ref changes at once, so only the first click sends.
  const submittingRef = useRef(false);

  const setField = <K extends keyof MarketingForm>(name: K, value: MarketingForm[K]) =>
    setForm((prev) => ({ ...prev, [name]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); // also for ignored repeat clicks, or the browser would reload the page
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      if (await submitMarketingRequest(form, () => navigate("/admin/login"))) {
        setShowDialog(true);
        setForm(EMPTY_MARKETING_FORM);
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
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
    form,
    setField,
    showDialog,
    closeDialog: () => setShowDialog(false),
    handleSubmit,
    isSubmitting,
  };
}
