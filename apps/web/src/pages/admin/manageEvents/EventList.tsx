import React from "react";
import { Link } from "react-router-dom";
import { Event } from "../../../lib/manageEventsController";

/** Every event, searchable, with its admin actions. The page decides what each action does. */
export const EventList: React.FC<{
  events: Event[];
  error: string | null;
  search: string;
  setSearch: (search: string) => void;
  expandedId: string | null;
  setExpandedId: (id: string | null) => void;
  editingEvent: Event | null;
  groupCodesEvent: Event | null;
  onCodes: (event: Event) => void;
  onEdit: (event: Event) => void;
  onDelete: (event: Event) => void;
}> = ({
  events,
  error,
  search,
  setSearch,
  expandedId,
  setExpandedId,
  editingEvent,
  groupCodesEvent,
  onCodes,
  onEdit,
  onDelete,
}) => {
  const query = search.trim().toLowerCase();
  const shownEvents = query
    ? events.filter((event) =>
        [event.title, event.tag, event.location].some((field) =>
          (field ?? "").toLowerCase().includes(query),
        ),
      )
    : events;

  return (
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
                  expanded ? "bg-white/5!" : "hover:bg-white/10! has-focus-visible:bg-white/10!"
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
                  <span aria-hidden="true" className="font-sans text-white/70 text-xs shrink-0">
                    {expanded ? "▲" : "▼"}
                  </span>
                </button>

                {expanded && (
                  <div id={`event-actions-${event.id}`} className="flex flex-wrap gap-2 px-12 pb-6">
                    <button
                      className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation"
                      onClick={() => onCodes(event)}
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
                      onClick={() => onEdit(event)}
                    >
                      Edit
                    </button>
                    <button
                      className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation text-red-400! hover:text-red-300!"
                      onClick={() => onDelete(event)}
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
  );
};
