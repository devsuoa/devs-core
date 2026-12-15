import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { PageTitle } from "../../components/PageTitle";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import {
  useEventsManagement,
  uploadEventImage,
  Event,
  EventFormData,
} from "../../lib/manageEventsController";
import { createLink } from "../../lib/linksController";
import { showSiteToast } from "../../components/SiteToast";
import CloseConfirmDialog from "../../components/CloseConfirmDialog";
import GroupCodesPanel from "../../components/GroupCodesPanel";
import SlideOutCloseButton from "../../components/SlideOutCloseButton";
import EventsCard from "../../components/EventsCard";
import { RSVPQuestion, RSVPQuestionType } from "../../lib/eventRsvpTypes";
import { formatTime, parseTime } from "../../lib/marketingPortalController";

type Tab = "view" | "add" | "edit" | "codes";
type FormTab = "add" | "edit";
/** An Add or Edit form in progress. */
type Draft = {
  formData: EventFormData;
  startTime: string;
  endTime: string;
  autoCreateLink: boolean;
  /** The form as it was opened, to tell when there are unsaved changes. */
  openedAs: string;
};
const TABS: [Tab, string][] = [
  ["view", "View Events"],
  ["add", "Add Event"],
  ["edit", "Edit Event"],
  ["codes", "Group Codes"],
];

const buildEmptyEventFormData = (): EventFormData => ({
  title: "",
  description: "",
  image_url: "",
  tag: "",
  event_date: "",
  event_time: "",
  location: "",
  register_url: "",
  is_active: true,
  max_attendees: null,
  group_rsvp_enabled: false,
  group_rsvp_max_emails: null,
  payment_enabled: false,
  charge_amount: null,
  bank_transfer_enabled: false,
  rsvp_questions: [],
});

const createNewQuestion = (): RSVPQuestion => ({
  id: crypto.randomUUID(),
  prompt: "",
  type: "text",
  required: false,
  options: [],
});

const ImageDropZone: React.FC<{
  imageUrl: string | null;
  onUpload: (url: string) => void;
  onRemove: () => void;
  onError: (msg: string) => void;
}> = ({ imageUrl, onUpload, onRemove, onError }) => {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        onError("Only image files are supported.");
        return;
      }
      setUploading(true);
      try {
        const url = await uploadEventImage(file);
        onUpload(url);
      } catch (err: unknown) {
        onError(err instanceof Error ? err.message : "Image upload failed.");
      } finally {
        setUploading(false);
      }
    },
    [onUpload, onError],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  return (
    // The whole row still takes a dropped file.
    <div
      className={`flex flex-wrap items-center gap-3 rounded border-2 border-dashed p-1 transition-colors ${
        dragOver ? "border-white/60 bg-white/5" : "border-transparent"
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      {imageUrl && !uploading && (
        <img
          src={imageUrl}
          alt="Event thumbnail"
          className="h-16 w-auto max-w-[8rem] rounded border border-white/40 object-cover [image-rendering:auto]"
        />
      )}
      <button
        type="button"
        className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation disabled:opacity-60"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? "Uploading..." : imageUrl ? "Replace" : "Upload Thumbnail Image"}
      </button>
      {imageUrl && !uploading && (
        <button
          type="button"
          className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation text-red-400! hover:text-red-300!"
          onClick={onRemove}
        >
          Remove
        </button>
      )}
      {!imageUrl && !uploading && (
        <span className="font-sans text-xs text-white/40">PNG, JPG, GIF or WEBP</span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onInputChange}
      />
    </div>
  );
};

const ManageEvents: React.FC = () => {
  const { loading: authLoading, authorized } = useAdminDashboard();
  const { events, loading, error, addEvent, editEvent, removeEvent } =
    useEventsManagement(authorized);

  const [tab, setTab] = useState<Tab>("view");
  /** The event the Edit Event tab is for. */
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  /** The Add and Edit tabs' forms while another tab is shown; kept until Cancel, a save or leaving the page. */
  const [drafts, setDrafts] = useState<Record<FormTab, Draft | null>>({ add: null, edit: null });
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [autoCreateLink, setAutoCreateLink] = useState(false);
  const [linkWarning, setLinkWarning] = useState<string | null>(null);

  const [formData, setFormData] = useState<EventFormData>(buildEmptyEventFormData());
  // Start and end, as in the marketing form; saved as event_time "6:15pm - 8:00pm".
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  // The form as it was opened, to tell when there are unsaved changes.
  const [openedAs, setOpenedAs] = useState(() =>
    JSON.stringify([buildEmptyEventFormData(), "", ""]),
  );
  // What to do once the admin agrees to discard unsaved changes.
  const [pendingDiscard, setPendingDiscard] = useState<{
    action: () => void;
    title: string;
    description: string;
    confirmLabel: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Event | null>(null);
  /** The event row that's open, showing its buttons. */
  const [expandedId, setExpandedId] = useState<string | null>(null);
  /** The event whose group codes are shown where the editor goes. */
  const [groupCodesEvent, setGroupCodesEvent] = useState<Event | null>(null);
  const [search, setSearch] = useState("");
  const tabsRef = useRef<HTMLDivElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPreviewOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewOpen]);

  if (!authLoading && !authorized) return null;

  if (authLoading || loading) {
    return (
      <>
        <Header />
        <PageTitle title="Manage Events" className="mt-[5vh]" />
        <div className="flex justify-center min-h-[50vh]">
          <p className="font-sans text-white">Loading...</p>
        </div>
        <Footer />
      </>
    );
  }

  const query = search.trim().toLowerCase();
  const shownEvents = query
    ? events.filter((event) =>
        [event.title, event.tag, event.location].some((field) =>
          (field ?? "").toLowerCase().includes(query),
        ),
      )
    : events;

  const snapshot = (data: EventFormData, start: string, end: string) =>
    JSON.stringify([data, start, end]);
  const draftOf = (data: EventFormData, start: string, end: string): Draft => ({
    formData: data,
    startTime: start,
    endTime: end,
    autoCreateLink: false,
    openedAs: snapshot(data, start, end),
  });
  const emptyDraft = () => draftOf(buildEmptyEventFormData(), "", "");
  const isDirty = (d: Draft | null) =>
    d !== null && snapshot(d.formData, d.startTime, d.endTime) !== d.openedAs;

  /** The form on screen, as a draft. */
  const currentDraft = (): Draft => ({ formData, startTime, endTime, autoCreateLink, openedAs });
  const showDraft = (d: Draft) => {
    setFormData(d.formData);
    setStartTime(d.startTime);
    setEndTime(d.endTime);
    setAutoCreateLink(d.autoCreateLink);
    setOpenedAs(d.openedAs);
    setUploadError(null);
  };
  const formTab: FormTab | null =
    tab === "add" ? "add" : tab === "edit" && editingEvent ? "edit" : null;

  /** Opening a tab from far down the list: bring the tabs back into view. */
  const showTabs = () => {
    const tabs = tabsRef.current;
    if (tabs && tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({ block: "start" });
  };

  const switchTab = (next: Tab) => {
    showTabs();
    if (next === tab) return;
    const kept = formTab ? { ...drafts, [formTab]: currentDraft() } : drafts;
    setDrafts(kept);
    if (next === "add") showDraft(kept.add ?? emptyDraft());
    if (next === "edit" && kept.edit) showDraft(kept.edit);
    setLinkWarning(null);
    setTab(next);
  };

  /** Runs `action` now, or after the admin agrees to discard unsaved changes. */
  const unlessUnsaved = (
    dirty: boolean,
    action: () => void,
    prompt = {
      title: "Unsaved changes",
      description: "Discard your changes to this event?",
      confirmLabel: "Discard",
    },
  ) => {
    if (dirty) setPendingDiscard({ action, ...prompt });
    else action();
  };

  /** Cancel, or a finished save: drop this tab's form and go back to the list. */
  const closeForm = () => {
    if (formTab) setDrafts((d) => ({ ...d, [formTab]: null }));
    if (formTab === "edit") setEditingEvent(null);
    showDraft(emptyDraft());
    setTab("view");
  };

  const cancelForm = () =>
    unlessUnsaved(snapshot(formData, startTime, endTime) !== openedAs, closeForm);

  const startEdit = (event: Event) => {
    // Already being edited: carry on with that draft.
    if (editingEvent?.id === event.id && drafts.edit) return switchTab("edit");
    const data: EventFormData = {
      title: event.title,
      description: event.description || "",
      image_url: event.image_url || "",
      tag: event.tag || "",
      event_date: event.event_date,
      event_time: event.event_time || "",
      location: event.location || "",
      register_url: event.register_url || "",
      is_active: event.is_active,
      max_attendees: event.max_attendees,
      group_rsvp_enabled: event.group_rsvp_enabled,
      group_rsvp_max_emails: event.group_rsvp_max_emails,
      payment_enabled: event.payment_enabled,
      charge_amount: event.charge_amount,
      bank_transfer_enabled: event.bank_transfer_enabled,
      rsvp_questions: Array.isArray(event.rsvp_questions) ? event.rsvp_questions : [],
    };
    const [start = "", end = ""] = (event.event_time ?? "").split(" - ");
    setDrafts((d) => ({ ...d, edit: null }));
    setEditingEvent(event);
    showDraft(draftOf(data, parseTime(start), parseTime(end)));
    setLinkWarning(null);
    setTab("edit");
    showTabs();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkWarning(null);
    setSaving(true);
    try {
      const normalizedQuestions = formData.rsvp_questions
        .map((question) => ({
          ...question,
          prompt: question.prompt.trim(),
          options:
            question.type === "text"
              ? []
              : question.options.map((option) => option.trim()).filter(Boolean),
        }))
        .filter((question) => question.prompt.length > 0);

      const payload: EventFormData = {
        ...formData,
        event_time: `${formatTime(startTime)} - ${formatTime(endTime)}`,
        max_attendees: formData.max_attendees ?? null,
        group_rsvp_max_emails: formData.group_rsvp_enabled
          ? (formData.group_rsvp_max_emails ?? null)
          : null,
        charge_amount: formData.payment_enabled ? (formData.charge_amount ?? null) : null,
        bank_transfer_enabled: formData.payment_enabled ? formData.bank_transfer_enabled : false,
        rsvp_questions: normalizedQuestions,
      };

      if (formTab === "edit" && editingEvent) {
        await editEvent(editingEvent.id, payload);
      } else {
        const createdEvent = await addEvent(payload);

        if (autoCreateLink) {
          try {
            const registerUrl = payload.register_url?.trim();
            await createLink({
              title: payload.title,
              url: registerUrl || `${window.location.origin}/events#${createdEvent.id}`,
              is_active: payload.is_active,
              active_from: null,
              active_to: null,
            });
          } catch (linkErr) {
            console.error(linkErr);
            setLinkWarning(
              "Event was created, but adding it to the Links page failed. Add it manually from Manage Links.",
            );
          }
        }
      }
      closeForm();
    } catch (err) {
      console.error(err);
      // The API's message says what to fix, e.g. "Set the price for a paid event."
      showSiteToast(err instanceof Error ? err.message : "Couldn't save the event.", {
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await removeEvent(deleting.id);
      // Close anything still showing the deleted event; its buttons would only fail now.
      if (groupCodesEvent?.id === deleting.id) setGroupCodesEvent(null);
      if (editingEvent?.id === deleting.id) {
        setEditingEvent(null);
        setDrafts((d) => ({ ...d, edit: null }));
      }
      setDeleting(null);
    } catch (err) {
      console.error(err);
      showSiteToast(err instanceof Error ? err.message : "Couldn't delete the event.", {
        variant: "error",
      });
    }
  };

  return (
    <>
      <Header />
      <div className="px-[8vw] pt-4 sm:pt-6">
        <Link
          to="/admin/dashboard"
          className="font-sans text-sm sm:text-base text-white/80 hover:text-white py-2 touch-manipulation w-fit"
        >
          ← Back to dashboard
        </Link>
      </div>
      <PageTitle title="Manage Events" className="mt-[5vh]" />

      <div className="flex justify-center px-4 sm:px-6 pb-8 sm:pb-12 mb-8 sm:mb-[10vh]">
        <div className="w-full max-w-full sm:max-w-[90%] md:max-w-[75%] lg:w-[50vw] lg:max-w-[900px] min-w-0 min-h-screen">
          {(error || uploadError) && (
            <div className="pixel-panel mb-6 p-4 sm:p-5">
              <p role="alert" className="font-sans text-red-400 text-xs">
                {error ? `Couldn't load events: ${error}` : uploadError}
              </p>
            </div>
          )}

          {linkWarning && (
            <div className="pixel-panel mb-6 p-4 sm:p-5">
              <p className="font-pixelify text-amber-400 text-xs">{linkWarning}</p>
            </div>
          )}

          <div
            ref={tabsRef}
            role="tablist"
            aria-label="Manage events"
            className="flex justify-center divide-x divide-white/20 mb-6"
          >
            {TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => switchTab(id)}
                className={`px-4 sm:px-6 min-h-[44px] font-sans text-sm sm:text-base tracking-wide transition-colors touch-manipulation cursor-pointer ${
                  tab === id ? "text-white" : "text-white/40 hover:text-white/70"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "view" && (
            <>
              <div className="mb-6">
                <input
                  type="search"
                  aria-label="Search events"
                  placeholder="Search events"
                  className="pixel-input font-sans w-full min-h-[44px]"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="pixel-panel p-6 sm:p-8 md:p-10 min-w-0">
                <h2 className="font-sans font-semibold text-white text-lg sm:text-xl mb-4">
                  All Events ({events.length}){query && ` · ${shownEvents.length} matching`}
                </h2>

                <div className="flex flex-col gap-2">
                  {events.length === 0 && !error && (
                    <p className="font-sans text-white/70 text-sm">
                      No events yet. Use the Add Event tab to create one.
                    </p>
                  )}
                  {events.length > 0 && shownEvents.length === 0 && (
                    <p className="font-sans text-white/70 text-sm">No events match your search.</p>
                  )}
                  {shownEvents.map((event) => {
                    const expanded = expandedId === event.id;
                    return (
                      <div
                        key={event.id}
                        className={`pixel-panel min-w-0 overflow-hidden p-0! ${
                          editingEvent?.id === event.id || groupCodesEvent?.id === event.id
                            ? "outline-2 outline-offset-2 outline-white/60"
                            : ""
                        } ${
                          expanded
                            ? "bg-white/5!"
                            : "hover:bg-white/10! has-focus-visible:bg-white/10!"
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-controls={`event-actions-${event.id}`}
                          onClick={() => setExpandedId(expanded ? null : event.id)}
                          className="w-full px-12 py-6 flex justify-between items-center gap-3 text-left touch-manipulation cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-sans text-white wrap-break-word">
                              {event.title}
                              {!event.is_active && (
                                <span className="ml-2 text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded">
                                  Hidden
                                </span>
                              )}
                            </p>
                            <p className="font-sans text-gray-400 text-xs">
                              {new Date(event.event_date).toDateString()}
                            </p>
                          </div>
                          <span
                            aria-hidden="true"
                            className="font-sans text-white/70 text-xs shrink-0"
                          >
                            {expanded ? "▲" : "▼"}
                          </span>
                        </button>

                        {expanded && (
                          <div
                            id={`event-actions-${event.id}`}
                            className="flex flex-wrap gap-2 px-12 pb-6"
                          >
                            <button
                              className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation"
                              onClick={() => {
                                setGroupCodesEvent(event);
                                switchTab("codes");
                              }}
                            >
                              Group Codes
                            </button>
                            <Link
                              className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation flex items-center"
                              to={`/admin/event-attendees?eventId=${event.id}`}
                            >
                              Attendees
                            </Link>
                            <button
                              className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation"
                              onClick={() =>
                                unlessUnsaved(
                                  editingEvent?.id !== event.id && isDirty(drafts.edit),
                                  () => startEdit(event),
                                  {
                                    title: "You're already editing an event",
                                    description: `Discard your changes to "${editingEvent?.title ?? ""}" and edit "${event.title}" instead?`,
                                    confirmLabel: "Discard & edit",
                                  },
                                )
                              }
                            >
                              Edit
                            </button>
                            <button
                              className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation text-red-400! hover:text-red-300!"
                              onClick={() => setDeleting(event)}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {((tab === "edit" && !editingEvent) || (tab === "codes" && !groupCodesEvent)) && (
            <div className="pixel-panel text-center">
              <p className="font-sans text-white/70 text-sm">
                Open an event in View Events and choose {tab === "edit" ? "Edit" : "Group Codes"} to{" "}
                {tab === "edit" ? "change it" : "manage its codes"} here.
              </p>
            </div>
          )}

          {tab === "codes" && groupCodesEvent && (
            <GroupCodesPanel
              // A fresh panel per event, so a slow reply for the last event can't show here.
              key={groupCodesEvent.id}
              eventId={groupCodesEvent.id}
              eventTitle={groupCodesEvent.title}
              onClose={() => {
                setGroupCodesEvent(null);
                setTab("view");
              }}
            />
          )}

          {formTab && (
            <div className="pixel-panel p-6 sm:p-8 md:p-10 mb-6 sm:mb-8">
              <div className="flex items-center justify-between gap-3 mb-6">
                <h2 className="font-sans font-semibold text-white text-base sm:text-lg">
                  {formTab === "edit" ? "Edit Event" : "Add Event"}
                </h2>
                <SlideOutCloseButton onClick={cancelForm} disabled={saving} />
              </div>

              <form onSubmit={handleSubmit} className="@container flex flex-col gap-6 font-sans">
                <input
                  className="pixel-input w-full"
                  placeholder="Title"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                />

                <textarea
                  className="pixel-input w-full min-h-[100px] resize-y"
                  placeholder="Description"
                  value={formData.description || ""}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />

                <ImageDropZone
                  imageUrl={formData.image_url || null}
                  onUpload={(url) => {
                    setUploadError(null);
                    setFormData({ ...formData, image_url: url });
                  }}
                  onRemove={() => setFormData({ ...formData, image_url: "" })}
                  onError={(msg) => setUploadError(msg)}
                />

                <div className="flex flex-col gap-6 @md:flex-row">
                  <div className="@md:flex-1 min-w-0">
                    <label
                      htmlFor="eventTag"
                      className="font-sans block mb-2 text-xs sm:text-sm text-white/80"
                    >
                      Tag
                    </label>
                    <select
                      id="eventTag"
                      // Faded like a text box placeholder until a tag is picked (.pixel-input sets the colour, hence !).
                      className={`pixel-input pixel-select w-full cursor-pointer ${formData.tag ? "" : "text-white/50!"}`}
                      value={formData.tag || ""}
                      onChange={(e) => {
                        setFormData({ ...formData, tag: e.target.value });
                      }}
                    >
                      <option value="" disabled>
                        Select a tag...
                      </option>
                      {["Industry", "Social", "Tech", "Competitions", "Workshop"].map((t) => (
                        <option key={t} value={t} className="text-white">
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="@md:flex-1 min-w-0">
                    <label
                      htmlFor="eventLocation"
                      className="font-sans block mb-2 text-xs sm:text-sm text-white/80"
                    >
                      Location
                    </label>
                    <input
                      id="eventLocation"
                      className="pixel-input w-full"
                      placeholder="e.g. Engineering Building 401-439"
                      value={formData.location || ""}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    />
                  </div>
                </div>

                {/* Side by side once the form is wide enough for three pickers. */}
                <div className="flex flex-col gap-6 @xl:flex-row">
                  <div className="@xl:flex-1 min-w-0">
                    <label
                      htmlFor="eventDate"
                      className="font-sans block mb-2 text-xs sm:text-sm text-white/80"
                    >
                      Date of Event<span className="text-red-400">*</span>
                    </label>
                    <input
                      id="eventDate"
                      type="date"
                      className="pixel-input w-full"
                      required
                      value={formData.event_date}
                      onChange={(e) => setFormData({ ...formData, event_date: e.target.value })}
                    />
                  </div>

                  <div className="@xl:flex-[2] min-w-0">
                    <label
                      htmlFor="eventStartTime"
                      className="font-sans block mb-2 text-xs sm:text-sm text-white/80"
                    >
                      Time of Event<span className="text-red-400">*</span>
                    </label>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        id="eventStartTime"
                        type="time"
                        aria-label="Start time"
                        className="pixel-input w-full sm:flex-1"
                        required
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                      />
                      <span className="text-white/70 text-center">to</span>
                      <input
                        id="eventEndTime"
                        type="time"
                        aria-label="End time"
                        className="pixel-input w-full sm:flex-1"
                        required
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                      />
                    </div>
                    {formTab === "edit" && editingEvent?.event_time && (!startTime || !endTime) && (
                      <p className="font-sans text-xs text-white/50 mt-2">
                        Saved before as "{editingEvent.event_time}". Pick the times again.
                      </p>
                    )}
                  </div>
                </div>

                <input
                  type="url"
                  className="pixel-input w-full"
                  placeholder="Register URL (https://...)"
                  value={formData.register_url || ""}
                  onChange={(e) => setFormData({ ...formData, register_url: e.target.value })}
                />

                <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
                  <div className="flex items-center gap-2">
                    <input
                      id="is-hidden-toggle"
                      type="checkbox"
                      // Hidden is the opposite of the event's is_active.
                      checked={!formData.is_active}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          is_active: !e.target.checked,
                        })
                      }
                    />
                    <label
                      htmlFor="is-hidden-toggle"
                      className="font-sans text-xs sm:text-sm text-white/90"
                    >
                      Hidden from public
                    </label>
                  </div>

                  {formTab === "add" && (
                    <div className="flex items-center gap-2">
                      <input
                        id="auto-create-link-toggle"
                        type="checkbox"
                        checked={autoCreateLink}
                        onChange={(e) => setAutoCreateLink(e.target.checked)}
                      />
                      <label
                        htmlFor="auto-create-link-toggle"
                        className="font-sans text-xs sm:text-sm text-white/90"
                      >
                        Add to Links Page?
                      </label>
                    </div>
                  )}
                </div>

                <div className="pixel-panel p-4 sm:p-5 flex flex-col gap-4">
                  <h3 className="font-sans font-semibold text-white text-sm sm:text-base">
                    RSVP Settings
                  </h3>

                  <div>
                    <label className="font-sans block mb-2 text-xs sm:text-sm text-white/80">
                      Max attendees (optional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      className="pixel-input w-full"
                      placeholder="Leave blank for unlimited"
                      value={formData.max_attendees ?? ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          max_attendees: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="group-rsvp-toggle"
                      type="checkbox"
                      checked={formData.group_rsvp_enabled}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          group_rsvp_enabled: e.target.checked,
                          group_rsvp_max_emails: e.target.checked
                            ? formData.group_rsvp_max_emails
                            : null,
                        })
                      }
                    />
                    <label
                      htmlFor="group-rsvp-toggle"
                      className="font-sans text-xs sm:text-sm text-white/90"
                    >
                      Enable group RSVP
                    </label>
                  </div>

                  {formData.group_rsvp_enabled && (
                    <>
                      <div>
                        <label className="font-sans block mb-2 text-xs sm:text-sm text-white/80">
                          Max people per group (including the leader)
                        </label>
                        <input
                          type="number"
                          min={2}
                          className="pixel-input w-full"
                          placeholder="e.g. 5"
                          value={formData.group_rsvp_max_emails ?? ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              group_rsvp_max_emails:
                                e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                        />
                      </div>
                    </>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      id="payment-toggle"
                      type="checkbox"
                      checked={formData.payment_enabled}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          payment_enabled: e.target.checked,
                          charge_amount: e.target.checked ? formData.charge_amount : null,
                          bank_transfer_enabled: e.target.checked
                            ? formData.bank_transfer_enabled
                            : false,
                        })
                      }
                    />
                    <label
                      htmlFor="payment-toggle"
                      className="font-sans text-xs sm:text-sm text-white/90"
                    >
                      Enable payment
                    </label>
                  </div>

                  {formData.payment_enabled && (
                    <>
                      <div>
                        <label className="font-sans block mb-2 text-xs sm:text-sm text-white/80">
                          Charge amount per person (NZD)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          className="pixel-input w-full"
                          placeholder="e.g. 15.00"
                          value={formData.charge_amount ?? ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              charge_amount: e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          id="bank-transfer-toggle"
                          type="checkbox"
                          checked={formData.bank_transfer_enabled}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              bank_transfer_enabled: e.target.checked,
                            })
                          }
                        />
                        <label
                          htmlFor="bank-transfer-toggle"
                          className="font-sans text-xs sm:text-sm text-white/90"
                        >
                          Offer bank transfer
                        </label>
                      </div>
                    </>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-sans text-white text-xs sm:text-sm">
                        Additional RSVP questions
                      </p>
                      <button
                        type="button"
                        className="pixel-button text-xs px-3 py-2"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            rsvp_questions: [...prev.rsvp_questions, createNewQuestion()],
                          }))
                        }
                      >
                        Add question
                      </button>
                    </div>

                    {formData.rsvp_questions.length > 0 && (
                      <div className="flex flex-col gap-4 mt-3">
                        {formData.rsvp_questions.map((question) => (
                          <div key={question.id} className="rounded border border-white/20 p-3">
                            <div className="flex flex-col sm:flex-row gap-3 mb-3">
                              <input
                                className="pixel-input w-full"
                                placeholder="Question prompt"
                                value={question.prompt}
                                onChange={(e) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    rsvp_questions: prev.rsvp_questions.map((item) =>
                                      item.id === question.id
                                        ? { ...item, prompt: e.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                              />
                              <select
                                className="pixel-input w-full sm:w-[220px]"
                                value={question.type}
                                onChange={(e) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    rsvp_questions: prev.rsvp_questions.map((item) => {
                                      if (item.id !== question.id) return item;
                                      const nextType = e.target.value as RSVPQuestionType;
                                      return {
                                        ...item,
                                        type: nextType,
                                        options:
                                          nextType === "text"
                                            ? []
                                            : item.options.length
                                              ? item.options
                                              : [""],
                                      };
                                    }),
                                  }))
                                }
                              >
                                <option value="text">Short text</option>
                                <option value="single_select">Single select</option>
                                <option value="multi_select">Multi select</option>
                              </select>
                            </div>

                            <div className="flex flex-wrap items-center gap-4 mb-3">
                              <label className="font-sans text-xs flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={question.required}
                                  onChange={(e) =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      rsvp_questions: prev.rsvp_questions.map((item) =>
                                        item.id === question.id
                                          ? {
                                              ...item,
                                              required: e.target.checked,
                                            }
                                          : item,
                                      ),
                                    }))
                                  }
                                />
                                Required
                              </label>

                              <button
                                type="button"
                                className="pixel-button text-xs px-3 py-2 text-red-400! hover:text-red-300!"
                                onClick={() =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    rsvp_questions: prev.rsvp_questions.filter(
                                      (item) => item.id !== question.id,
                                    ),
                                  }))
                                }
                              >
                                Remove
                              </button>
                            </div>

                            {question.type !== "text" && (
                              <div className="flex flex-col gap-2">
                                {question.options.map((option, optionIndex) => (
                                  <div
                                    key={`${question.id}-option-${optionIndex}`}
                                    className="flex items-center gap-2"
                                  >
                                    <input
                                      className="pixel-input w-full"
                                      placeholder={`Option ${optionIndex + 1}`}
                                      value={option}
                                      onChange={(e) =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          rsvp_questions: prev.rsvp_questions.map((item) => {
                                            if (item.id !== question.id) return item;
                                            const options = [...item.options];
                                            options[optionIndex] = e.target.value;
                                            return { ...item, options };
                                          }),
                                        }))
                                      }
                                    />
                                    <button
                                      type="button"
                                      className="pixel-button text-xs px-3 py-2"
                                      onClick={() =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          rsvp_questions: prev.rsvp_questions.map((item) => {
                                            if (item.id !== question.id) return item;
                                            return {
                                              ...item,
                                              options:
                                                item.options.length <= 1
                                                  ? [""]
                                                  : item.options.filter(
                                                      (_, idx) => idx !== optionIndex,
                                                    ),
                                            };
                                          }),
                                        }))
                                      }
                                    >
                                      Remove
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  className="pixel-button text-xs px-3 py-2 w-fit"
                                  onClick={() =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      rsvp_questions: prev.rsvp_questions.map((item) =>
                                        item.id === question.id
                                          ? {
                                              ...item,
                                              options: [...item.options, ""],
                                            }
                                          : item,
                                      ),
                                    }))
                                  }
                                >
                                  Add option
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="pixel-button font-sans min-h-[44px] touch-manipulation"
                  >
                    Preview
                  </button>
                  <button
                    className="pixel-button font-sans min-h-[44px] touch-manipulation disabled:opacity-60"
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Submit"}
                  </button>
                  <button
                    type="button"
                    onClick={cancelForm}
                    className="pixel-button font-sans min-h-[44px] touch-manipulation"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {previewOpen && formTab && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Event preview"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4"
          onClick={(e) => e.target === e.currentTarget && setPreviewOpen(false)}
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
      )}

      <CloseConfirmDialog
        isOpen={pendingDiscard !== null}
        onCancel={() => setPendingDiscard(null)}
        onConfirm={() => {
          const pending = pendingDiscard;
          setPendingDiscard(null);
          pending?.action();
        }}
        title={pendingDiscard?.title}
        description={pendingDiscard?.description}
        confirmLabel={pendingDiscard?.confirmLabel}
      />

      <CloseConfirmDialog
        isOpen={deleting !== null}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title="Delete event"
        description={`Delete "${deleting?.title ?? ""}"? Its RSVPs and image are deleted too. This can't be undone.`}
        cancelLabel="Keep event"
        confirmLabel="Delete"
      />

      <Footer />
    </>
  );
};

export default ManageEvents;
