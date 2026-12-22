import React from "react";
import { Event, EventFormData } from "../../../lib/manageEventsController";
import { ImageDropZone } from "./ImageDropZone";

/** The event's own details: title, description, image, type, date, times, location and links. */
export const EventDetailsFields: React.FC<{
  formData: EventFormData;
  setFormData: React.Dispatch<React.SetStateAction<EventFormData>>;
  formTab: "add" | "edit";
  editingEvent: Event | null;
  startTime: string;
  setStartTime: (time: string) => void;
  endTime: string;
  setEndTime: (time: string) => void;
  autoCreateLink: boolean;
  setAutoCreateLink: (on: boolean) => void;
  setUploadError: (message: string | null) => void;
}> = ({
  formData,
  setFormData,
  formTab,
  editingEvent,
  startTime,
  setStartTime,
  endTime,
  setEndTime,
  autoCreateLink,
  setAutoCreateLink,
  setUploadError,
}) => (
  <>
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
        <label htmlFor="eventTag" className="font-sans block mb-2 text-xs sm:text-sm text-white/80">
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
        <label htmlFor="is-hidden-toggle" className="font-sans text-xs sm:text-sm text-white/90">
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
  </>
);
