import React from "react";

/** Lists group members who aren't DEVS members yet, with a sign-up link to send them. */
export const NotRegisteredAlert: React.FC<{
  emails: string[];
  inviteCopied: boolean;
  onCopyInvite: () => void;
}> = ({ emails, inviteCopied, onCopyInvite }) => (
  <div role="alert" className="font-rethink text-sm mb-4 text-left">
    <p className="text-red-400 mb-2">These people in your group aren't registered with DEVS yet:</p>
    <ul className="list-disc pl-5 mb-3 text-white/90 break-all">
      {emails.map((email) => (
        <li key={email}>{email}</li>
      ))}
    </ul>
    <p className="text-white/75 mb-3">
      Share the sign-up link with them yourself, then submit again once they've joined.
    </p>
    <button type="button" className="pixel-button text-xs px-3 py-2" onClick={onCopyInvite}>
      {inviteCopied ? "Link copied!" : "Copy invite link"}
    </button>
  </div>
);
