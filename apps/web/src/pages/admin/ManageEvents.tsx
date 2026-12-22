import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { PageTitle } from "../../components/PageTitle";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import { useEventsManagement, Event, EventFormData } from "../../lib/manageEventsController";
import { createLink } from "../../lib/linksController";
import { showSiteToast } from "../../components/SiteToast";
import CloseConfirmDialog from "../../components/CloseConfirmDialog";
import GroupCodesPanel from "../../components/GroupCodesPanel";
import SlideOutCloseButton from "../../components/SlideOutCloseButton";
import { RsvpSettings } from "./manageEvents/RsvpSettings";
import { EventList } from "./manageEvents/EventList";
import { EventDetailsFields } from "./manageEvents/EventDetailsFields";
import { EventPreview } from "./manageEvents/EventPreview";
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
            <EventList
              events={events}
              error={error}
              search={search}
              setSearch={setSearch}
              expandedId={expandedId}
              setExpandedId={setExpandedId}
              editingEvent={editingEvent}
              groupCodesEvent={groupCodesEvent}
              onCodes={(event) => {
                setGroupCodesEvent(event);
                switchTab("codes");
              }}
              onEdit={(event) =>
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
              onDelete={setDeleting}
            />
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
                <EventDetailsFields
                  formData={formData}
                  setFormData={setFormData}
                  formTab={formTab}
                  editingEvent={editingEvent}
                  startTime={startTime}
                  setStartTime={setStartTime}
                  endTime={endTime}
                  setEndTime={setEndTime}
                  autoCreateLink={autoCreateLink}
                  setAutoCreateLink={setAutoCreateLink}
                  setUploadError={setUploadError}
                />

                <RsvpSettings formData={formData} setFormData={setFormData} />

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
        <EventPreview
          formData={formData}
          startTime={startTime}
          endTime={endTime}
          editingEvent={editingEvent}
          onClose={() => setPreviewOpen(false)}
        />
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
