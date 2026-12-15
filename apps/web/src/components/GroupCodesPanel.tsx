import React, { useCallback, useEffect, useState } from "react";
import Pagination from "./Pagination";
import CloseConfirmDialog from "./CloseConfirmDialog";
import SlideOutCloseButton from "./SlideOutCloseButton";
import { showSiteToast } from "./SiteToast";
import {
  createGroupCode,
  expireGroupCode,
  fetchGroupCodes,
  GroupCode,
  GroupCodePanel,
  unlockGroupCodes,
} from "../lib/groupCodesController";

const PAGE_SIZE = 10;
/** Same limits the API enforces. */
const MAX_ACTIVE_CODES = 10;
/** Codes an event can ever have, expired ones included (GroupCodesController.MAX_CODES_EVER). */
const MAX_CODES_EVER = 99;
const MAX_USE_LIMIT = 500;
const WRONG_CODE_LIMIT = 3;

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-NZ", { dateStyle: "medium", timeStyle: "short" });

/** Value for a datetime-local input, in the admin's own time zone. */
const toLocalInput = (date: Date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const CodesTable: React.FC<{
  codes: GroupCode[];
  page: number;
  onPageChange: (page: number) => void;
  onExpire?: (code: GroupCode) => void;
  busy: boolean;
}> = ({ codes, page, onPageChange, onExpire, busy }) => {
  const totalPages = Math.max(1, Math.ceil(codes.length / PAGE_SIZE));
  const shown = codes.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full font-sans text-xs sm:text-sm text-left text-white">
          <thead className="text-white/70">
            <tr>
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3">Use Count</th>
              <th className="py-2 pr-3">Use Limit</th>
              <th className="py-2 pr-3">Author</th>
              <th className="py-2 pr-3">Created</th>
              <th className="py-2 pr-3">Expires</th>
              {onExpire && (
                <th className="py-2">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.id} className="border-t border-white/10">
                <td className="py-2 pr-3 font-mono tracking-widest">{c.code}</td>
                <td className="py-2 pr-3">{c.use_count}</td>
                <td className="py-2 pr-3">{c.use_limit}</td>
                <td className="py-2 pr-3 break-all">{c.author}</td>
                <td className="py-2 pr-3 whitespace-nowrap">{formatWhen(c.created_at)}</td>
                <td className="py-2 pr-3 whitespace-nowrap">{formatWhen(c.expires_at)}</td>
                {onExpire && (
                  <td className="py-2">
                    <button
                      type="button"
                      className="pixel-button text-xs px-3 py-1 text-red-400! hover:text-red-300!"
                      disabled={busy}
                      onClick={() => onExpire(c)}
                    >
                      Expire
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="mt-4">
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={onPageChange} />
        </div>
      )}
    </>
  );
};

/** Group codes for one event: list, create and expire codes, and unlock code entry. */
/** A part of the panel that opens and closes, so the admin sees only what they're working on. */
const Section: React.FC<{ title: string; defaultOpen: boolean; children: React.ReactNode }> = ({
  title,
  defaultOpen,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const id = `group-codes-${title.split(" ")[0].toLowerCase()}`;
  return (
    <div
      className={`pixel-panel p-0! overflow-hidden ${
        open ? "bg-white/5!" : "hover:bg-white/10! has-focus-visible:bg-white/10!"
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left font-sans text-white text-xs sm:text-sm cursor-pointer touch-manipulation"
      >
        {title}
        <span aria-hidden="true" className="text-white/70 text-xs">
          {open ? "▲" : "▼"}
        </span>
      </button>
      {open && (
        <div id={id} className="px-5 pb-5">
          {children}
        </div>
      )}
    </div>
  );
};

const GroupCodesPanel: React.FC<{ eventId: string; eventTitle: string; onClose: () => void }> = ({
  eventId,
  eventTitle,
  onClose,
}) => {
  const [panel, setPanel] = useState<GroupCodePanel | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [creating, setCreating] = useState(false);
  const [useLimit, setUseLimit] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [activePage, setActivePage] = useState(0);
  const [expiredPage, setExpiredPage] = useState(0);
  const [expiring, setExpiring] = useState<GroupCode | null>(null);

  const load = useCallback(async () => {
    try {
      setPanel(await fetchGroupCodes(eventId));
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Couldn't load group codes.");
    }
  }, [eventId]);

  useEffect(() => {
    setPanel(null);
    setActivePage(0);
    setExpiredPage(0);
    setCreating(false);
    load();
  }, [load]);

  /** Runs an admin action, then reloads; the API's message is shown if it's refused. */
  const run = async (action: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await action();
      if (done) showSiteToast(done, { variant: "success" });
      return true;
    } catch (err) {
      showSiteToast(err instanceof Error ? err.message : "That didn't work. Please try again.", {
        variant: "error",
      });
      return false;
    } finally {
      await load();
      setBusy(false);
    }
  };

  const active = panel?.codes.filter((c) => c.active) ?? [];
  const expired = panel?.codes.filter((c) => !c.active) ?? [];
  const lockout = panel?.lockout;
  const atEverLimit = (panel?.codes.length ?? 0) >= MAX_CODES_EVER;
  const atLimit = active.length >= MAX_ACTIVE_CODES || atEverLimit;

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = Number(useLimit);
    const expires = new Date(expiresAt);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_USE_LIMIT) {
      showSiteToast(`Use limit must be a whole number from 1 to ${MAX_USE_LIMIT}.`, {
        variant: "error",
      });
      return;
    }
    if (Number.isNaN(expires.getTime())) {
      showSiteToast("Pick when the code expires.", { variant: "error" });
      return;
    }
    const ok = await run(
      () => createGroupCode(eventId, limit, expires.toISOString()),
      "Code created.",
    );
    if (ok) {
      setCreating(false);
      setUseLimit("");
      setExpiresAt("");
    }
  };

  return (
    <div className="pixel-panel p-6 sm:p-8 md:p-10 mb-6 sm:mb-8 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h2 className="font-sans font-semibold text-white text-base sm:text-lg wrap-break-word">
          Group Codes: {eventTitle}
        </h2>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            aria-label="Group code rules"
            aria-expanded={showRules}
            aria-controls="group-code-rules"
            onClick={() => setShowRules(!showRules)}
            className={`h-8 w-8 rounded-full border-2 font-sans text-sm transition-colors cursor-pointer ${
              showRules ? "border-white bg-white/10" : "border-white/40 hover:border-white"
            }`}
          >
            i
          </button>
          {panel && !creating && (
            <button
              type="button"
              className="pixel-button text-xs px-3 py-2"
              disabled={busy || atLimit}
              title={
                atEverLimit
                  ? `This event has used all ${MAX_CODES_EVER} of its group codes.`
                  : atLimit
                    ? `At most ${MAX_ACTIVE_CODES} active codes. Expire one first.`
                    : undefined
              }
              onClick={() => {
                setCreating(true);
                setExpiresAt("");
              }}
            >
              Create group code
            </button>
          )}
          <SlideOutCloseButton onClick={onClose} label="Close" />
        </div>
      </div>

      {showRules && (
        <ul
          id="group-code-rules"
          className="pixel-panel p-4! mb-4 list-disc pl-8! flex flex-col gap-1 font-sans text-xs sm:text-sm text-white/80"
        >
          <li>{MAX_ACTIVE_CODES} active codes per event at most.</li>
          <li>{MAX_CODES_EVER} codes per event in total, expired ones included.</li>
          <li>1 to {MAX_USE_LIMIT} uses per code.</li>
          <li>1 year is the longest a code can last.</li>
          <li>6 characters per code, made for you (no 0, O, 1, I or L).</li>
          <li>
            {WRONG_CODE_LIMIT} wrong codes from one IP within 12 hours block it from group codes for
            12 hours, on every event.
          </li>
          <li>
            Skipped for an RSVP with a code: membership, group size and capacity checks. Group RSVP
            must still be on to bring a group.
          </li>
          <li>1 use is held by each open card checkout, for up to 31 minutes.</li>
          <li>Expiring a code stops it straight away and can't be undone.</li>
        </ul>
      )}

      {loadError && (
        <p role="alert" className="font-sans text-red-400 text-xs mb-4">
          Couldn't load group codes: {loadError}
        </p>
      )}

      {!panel && !loadError && <p className="font-sans text-white/70 text-sm">Loading...</p>}

      {creating && (
        <form
          onSubmit={submitCreate}
          className="pixel-panel p-4 mb-4 flex flex-col sm:flex-row sm:items-end gap-3 font-sans text-xs sm:text-sm"
        >
          <label className="flex flex-col gap-1 flex-1 min-w-0">
            Use limit
            <input
              type="number"
              min={1}
              max={MAX_USE_LIMIT}
              step={1}
              required
              className="pixel-input w-full h-11! py-0!"
              value={useLimit}
              onChange={(e) => setUseLimit(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 flex-1 min-w-0">
            Expires
            <input
              type="datetime-local"
              required
              min={toLocalInput(new Date())}
              className="pixel-input w-full h-11! py-0!"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" className="pixel-button text-xs px-3 h-11! py-0!" disabled={busy}>
              {busy ? "Creating..." : "Create"}
            </button>
            <button
              type="button"
              className="pixel-button text-xs px-3 h-11! py-0!"
              disabled={busy}
              onClick={() => setCreating(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {panel && lockout && (
        <div className="flex flex-col gap-3">
          <Section title={`Active codes (${active.length}/${MAX_ACTIVE_CODES})`} defaultOpen>
            {active.length === 0 ? (
              <p className="font-sans text-white/70 text-sm">No Active Group Codes</p>
            ) : (
              <div>
                <CodesTable
                  codes={active}
                  page={activePage}
                  onPageChange={setActivePage}
                  onExpire={setExpiring}
                  busy={busy}
                />
              </div>
            )}
          </Section>

          <Section title={`Expired codes (${expired.length})`} defaultOpen={false}>
            {expired.length === 0 ? (
              <p className="font-sans text-white/70 text-sm">No expired group codes.</p>
            ) : (
              <CodesTable
                codes={expired}
                page={expiredPage}
                onPageChange={setExpiredPage}
                busy={busy}
              />
            )}
          </Section>

          <Section title={`Blocked IPs (${lockout.blocked})`} defaultOpen={lockout.blocked > 0}>
            <div className="font-sans text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className={lockout.blocked > 0 ? "text-red-400" : "text-white/80"} role="status">
                {lockout.blocked > 0
                  ? `${lockout.blocked} IP${lockout.blocked === 1 ? " is" : "s are"} blocked from group codes after ${WRONG_CODE_LIMIT} wrong codes. Blocks end by themselves by ${formatWhen(lockout.blocked_until!)}.`
                  : "No IPs are blocked from group codes."}
              </p>
              <button
                type="button"
                className="pixel-button text-xs px-3 py-2 shrink-0"
                disabled={busy || lockout.blocked === 0}
                onClick={() => run(() => unlockGroupCodes(eventId), "Unblocked.")}
              >
                Unlock
              </button>
            </div>
          </Section>
        </div>
      )}

      <CloseConfirmDialog
        isOpen={expiring !== null}
        onCancel={() => setExpiring(null)}
        onConfirm={() => {
          const code = expiring;
          setExpiring(null);
          if (code) run(() => expireGroupCode(code.id), "Code expired.");
        }}
        title="Expire group code"
        description={`Expire ${expiring?.code ?? ""}? It stops working straight away. This can't be undone.`}
        cancelLabel="Keep code"
        confirmLabel="Expire"
      />
    </div>
  );
};

export default GroupCodesPanel;
