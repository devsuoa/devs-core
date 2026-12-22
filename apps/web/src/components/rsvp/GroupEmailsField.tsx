import React from "react";
import { MAX_GROUP_EMAILS } from "./rsvpChecks";

/** The other people in a group RSVP, one email each. */
export const GroupEmailsField: React.FC<{
  groupEmails: string[];
  setGroupEmails: React.Dispatch<React.SetStateAction<string[]>>;
  groupEmailLimit: number | null;
  loading: boolean;
}> = ({ groupEmails, setGroupEmails, groupEmailLimit, loading }) => (
  <div className="mt-4">
    <label className="font-rethink block mb-3">
      Group emails
      {groupEmailLimit !== null && (
        <span className="text-white/60">
          {" "}
          (up to {groupEmailLimit + 1} {groupEmailLimit === 0 ? "person" : "people"}, including you)
        </span>
      )}
    </label>
    <div className="flex flex-col gap-2">
      {/* Every entered email stays visible (e.g. after clearing a code), so extras can be removed. */}
      {groupEmails.map((email, index) => (
        <input
          key={`group-email-${index}`}
          type="email"
          className="pixel-input font-rethink w-full"
          placeholder={`Group attendee email ${index + 1}`}
          value={email}
          onChange={(e) =>
            setGroupEmails((prev) => {
              const next = [...prev];
              next[index] = e.target.value;
              return next;
            })
          }
          disabled={loading}
        />
      ))}
    </div>
    <div className="flex gap-2 mt-3">
      <button
        type="button"
        className="pixel-button text-xs px-3 py-2"
        disabled={loading || groupEmails.length >= (groupEmailLimit ?? MAX_GROUP_EMAILS)}
        onClick={() => setGroupEmails((prev) => [...prev, ""])}
      >
        Add email
      </button>
      <button
        type="button"
        className="pixel-button text-xs px-3 py-2"
        disabled={loading || groupEmails.length === 0}
        onClick={() => setGroupEmails((prev) => prev.slice(0, -1))}
      >
        Remove last
      </button>
    </div>
  </div>
);
