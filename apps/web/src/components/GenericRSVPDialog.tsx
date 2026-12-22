import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { posthog } from "../lib/posthog";
import { emailStatus, filled } from "../lib/analyticsPrivacy";
import { createPortal } from "react-dom";
import {
  attendeeSeatCount,
  GroupNotRegisteredError,
  NotMemberError,
  RSVPAnswers,
} from "../lib/eventsRSVPController";
import { ApiError } from "../lib/api";

import { RSVPQuestion } from "../lib/eventRsvpTypes";
import { EMPTY_SIGNUP_VALUES, RSVPSignupValues, validateSignupValues } from "./rsvp/signupForm";
import { SignupFields } from "./rsvp/SignupFields";
import { QuestionFields } from "./rsvp/QuestionFields";
import { PaymentSection } from "./rsvp/PaymentSection";
import { GroupEmailsField } from "./rsvp/GroupEmailsField";
import { NotRegisteredAlert } from "./rsvp/NotRegisteredAlert";
import { failureMessage, failureReason, MAX_GROUP_EMAILS, missingAnswer } from "./rsvp/rsvpChecks";
import { useDialogChrome } from "./rsvp/useDialogChrome";
import { showSiteToast } from "./SiteToast";
import { cardCheckoutTotalFromBaseAmount } from "../lib/cardProcessingFee";
import { DegreeOrMajor, fetchDegrees, fetchMajorsForDegree } from "../lib/degreeData";

type GenericRSVPDialogProps = {
  open: boolean;
  onClose: () => void;
  initialLeaderEmail?: string;
  groupRSVPEnabled: boolean;
  groupRSVPMaxEmails: number | null;
  paymentEnabled?: boolean;
  chargeAmount?: number | null;
  bankTransferEnabled?: boolean;
  rsvpQuestions: RSVPQuestion[];
  onConfirm: (payload: {
    leaderEmail: string;
    groupEmails: string[];
    dietaryRequirements: string | null;
    answers: RSVPAnswers;
    paymentMethod?: "stripe" | "bank_transfer";
    bankPaymentProofFile?: File | null;
    signupInfo?: RSVPSignupValues;
    groupCode?: string;
  }) => Promise<void> | void;
};

const GenericRSVPDialog: React.FC<GenericRSVPDialogProps> = ({
  open,
  onClose,
  initialLeaderEmail,
  groupRSVPEnabled,
  groupRSVPMaxEmails,
  paymentEnabled = false,
  chargeAmount = null,
  bankTransferEnabled = false,
  rsvpQuestions,
  onConfirm,
}) => {
  const [leaderEmail, setLeaderEmail] = useState("");
  const [groupEmails, setGroupEmails] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dietaryRequirements, setDietaryRequirements] = useState("");
  const [answers, setAnswers] = useState<RSVPAnswers>({});
  const [paymentChoice, setPaymentChoice] = useState<"stripe" | "bank_transfer">("stripe");
  const [bankProofFile, setBankProofFile] = useState<File | null>(null);
  const [needsSignup, setNeedsSignup] = useState(false);
  const [groupCode, setGroupCode] = useState("");
  /** Group members the API says aren't registered yet. */
  const [notRegistered, setNotRegistered] = useState<string[]>([]);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [signupValues, setSignupValues] = useState<RSVPSignupValues>(EMPTY_SIGNUP_VALUES);
  const [allDegrees, setAllDegrees] = useState<DegreeOrMajor[]>([]);
  const [majorsMap, setMajorsMap] = useState<Record<string, DegreeOrMajor[]>>({});
  const {
    allowChromeDismiss,
    onBackdropPointerDown,
    onBackdropPointerUp,
    onBackdropPointerCancel,
  } = useDialogChrome(open, loading, onClose);
  /** The "Response submitted" screen's auto-close, so reopening early can cancel it. */
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const clearSubmittedForm = () => {
    setSubmitted(false);
    setLeaderEmail("");
    setGroupEmails([]);
    setDietaryRequirements("");
    setAnswers({});
    setNeedsSignup(false);
    setSignupValues(EMPTY_SIGNUP_VALUES);
    setGroupCode("");
  };

  useEffect(() => () => clearTimeout(closeTimerRef.current), []);

  useEffect(() => {
    if (!open || initialLeaderEmail === undefined || initialLeaderEmail === "") return;
    setLeaderEmail(initialLeaderEmail.trim().toLowerCase());
  }, [open, initialLeaderEmail]);

  // Layout effect: reset before the reopened dialog paints, or the last state flashes for a frame.
  useLayoutEffect(() => {
    if (!open) return;
    if (closeTimerRef.current !== undefined) {
      // Reopened before the last RSVP's confirmation closed itself: start from a fresh form.
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = undefined;
      clearSubmittedForm();
    }
    setSubmitted(false);
    setError(null);
    setPaymentChoice("stripe");
    setBankProofFile(null);
    setNeedsSignup(false);
    setSignupValues(EMPTY_SIGNUP_VALUES);
    setGroupCode("");
    setNotRegistered([]);
    setInviteCopied(false);
  }, [open]);

  // Load degree list on demand the first time the signup step is revealed.
  useEffect(() => {
    if (!needsSignup || allDegrees.length > 0) return;
    fetchDegrees([])
      .then((all) => {
        setAllDegrees(all);
        all.forEach((degree) => {
          fetchMajorsForDegree(degree.id, [])
            .then((majors) => setMajorsMap((prev) => ({ ...prev, [degree.id]: majors })))
            .catch(() => {});
        });
      })
      .catch(() =>
        showSiteToast("Failed to load degrees. Please refresh.", {
          variant: "error",
        }),
      );
  }, [needsSignup, allDegrees.length]);

  const handleConfirm = async () => {
    if (!leaderEmail) {
      setError("Email is required");

      return;
    }

    if (loading) return;

    setError(null);
    setNotRegistered([]);
    setLoading(true);

    try {
      const unanswered = missingAnswer(rsvpQuestions, answers);
      if (unanswered) {
        setError(`Please answer "${unanswered.prompt}".`);
        setLoading(false);
        return;
      }

      const normalizedGroupEmails = groupEmails
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean);

      // A group code lifts the group size limit; the API checks the code.
      // The leader counts towards the group size, like the API.
      if (groupRSVPEnabled && !groupCode.trim()) {
        if (groupRSVPMaxEmails !== null && normalizedGroupEmails.length + 1 > groupRSVPMaxEmails) {
          setError(`Groups can have at most ${groupRSVPMaxEmails} people, including you.`);
          setLoading(false);
          return;
        }
      }

      const showCost =
        paymentEnabled &&
        chargeAmount !== null &&
        chargeAmount !== undefined &&
        Number(chargeAmount) > 0;

      if (showCost && paymentChoice === "bank_transfer") {
        if (!bankTransferEnabled) {
          setError("Bank transfer is not available for this event.");
          setLoading(false);
          return;
        }
        if (!bankProofFile) {
          setError("Please upload a screenshot of your payment confirmation.");
          setLoading(false);
          return;
        }
      }

      const resolvedPaymentMethod: "stripe" | "bank_transfer" | undefined = showCost
        ? paymentChoice
        : undefined;

      const normalizedLeaderEmail = leaderEmail.trim().toLowerCase();

      let signupInfo: RSVPSignupValues | undefined;
      if (needsSignup) {
        const signupValidationError = validateSignupValues(signupValues);
        if (signupValidationError) {
          setError(signupValidationError);
          setLoading(false);
          return;
        }
        signupInfo = { ...signupValues, email: normalizedLeaderEmail };
      }

      await onConfirm({
        leaderEmail: normalizedLeaderEmail,
        groupEmails: groupRSVPEnabled ? normalizedGroupEmails : [],
        dietaryRequirements,
        answers,
        paymentMethod: resolvedPaymentMethod,
        bankPaymentProofFile: showCost && paymentChoice === "bank_transfer" ? bankProofFile : null,
        signupInfo,
        groupCode: groupCode.trim() || undefined,
      });

      setLoading(false);
      setSubmitted(true);

      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = undefined;
        clearSubmittedForm();
        onClose();
      }, 3000);
    } catch (err) {
      setLoading(false);

      // Non-member: reveal signup fields inline and keep all RSVP data in place.
      if (err instanceof NotMemberError) {
        setNeedsSignup(true);
        setError(null);
        return;
      }

      // Group members who aren't registered: list them, with a sign-up link to share.
      if (err instanceof GroupNotRegisteredError) {
        setNotRegistered(err.emails);
        setInviteCopied(false);
        setError(null);
        return;
      }

      // Too many wrong group codes: a toast, with the API's message and the hours left.
      if (err instanceof ApiError && err.code === "code_locked") {
        showSiteToast(err.message, { variant: "error" });
        setError(null);
        return;
      }

      const reason = failureReason(err);

      if (posthog && posthog.capture) {
        posthog.capture("rsvp_failed", {
          error: err instanceof Error ? err.message : String(err),
          reason,
          invalidFields: err instanceof ApiError ? Object.keys(err.fields ?? {}) : [],
          leaderEmail: emailStatus(leaderEmail),
          groupEmails: groupEmails.map(emailStatus),
          dietaryRequirements: filled(dietaryRequirements),
          answers: Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, filled(a)])),
        });
      }

      setError(failureMessage(reason, err));
    }
  };

  const inviteLink = `${window.location.origin}/join`;
  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
    } catch {
      setInviteCopied(false);
      setError(`Couldn't copy. The sign-up link is ${inviteLink}`);
    }
  };

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!allowChromeDismiss) return;
        e.preventDefault();
        onClose();
      }

      if (e.key === "Enter" && !submitted && !loading) {
        e.preventDefault();
        handleConfirm();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    open,
    submitted,
    loading,
    allowChromeDismiss,
    leaderEmail,
    dietaryRequirements,
    groupEmails,
    answers,
    paymentChoice,
    bankProofFile,
    needsSignup,
    signupValues,
    groupCode,
  ]);

  if (!open) return null;

  // Emails besides the leader's: the event's group size counts the leader.
  const groupEmailLimit = groupCode.trim()
    ? MAX_GROUP_EMAILS
    : groupRSVPMaxEmails === null
      ? null
      : Math.max(0, groupRSVPMaxEmails - 1);

  const showCost =
    paymentEnabled &&
    chargeAmount !== null &&
    chargeAmount !== undefined &&
    Number(chargeAmount) > 0;
  const bankDetailsReady = Boolean(bankTransferEnabled);
  const attendeeCount = attendeeSeatCount(leaderEmail, groupEmails, groupRSVPEnabled);
  const perPersonPrice = showCost ? Number(chargeAmount) : 0;
  const subtotalAmount = showCost ? Math.round(perPersonPrice * attendeeCount * 100) / 100 : 0;
  const cardTotalWithFee = showCost ? cardCheckoutTotalFromBaseAmount(subtotalAmount) : 0;
  const cardFeePortion = showCost ? Math.round((cardTotalWithFee - subtotalAmount) * 100) / 100 : 0;

  const confirmLabel = (() => {
    if (needsSignup) {
      if (!showCost) return "Sign up & RSVP";
      if (paymentChoice === "bank_transfer") return "Sign up & confirm RSVP";
      return "Sign up, pay & confirm";
    }
    if (!showCost) return "confirm";
    if (paymentChoice === "bank_transfer") return "confirm RSVP";
    return "Pay & Confirm";
  })();

  // Desktop sign-up: the RSVP and the sign-up details sit in two equal boxes, the gap between
  // them in the middle of the screen. Below lg it stays one scrolling box.
  const split = needsSignup && !submitted;
  const splitPanel = split
    ? "lg:max-h-[90vh] lg:overflow-y-auto lg:overscroll-contain lg:rounded-xl lg:border-2 lg:border-white lg:bg-[#04060f] lg:p-8"
    : undefined;

  return createPortal(
    <div
      className={`fixed inset-0 z-9999 flex items-center justify-center bg-black/60 px-3 py-6 pt-12 sm:pt-16 touch-manipulation overscroll-none ${!allowChromeDismiss ? "touch-none" : ""}`}
      onPointerDown={onBackdropPointerDown}
      onPointerUp={onBackdropPointerUp}
      onPointerCancel={onBackdropPointerCancel}
      role="presentation"
    >
      <div
        className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain rounded-xl border-2 border-white bg-[#04060f] p-6 text-left sm:p-8 touch-pan-y${
          split
            ? " lg:grid lg:grid-cols-2 lg:gap-6 lg:max-w-6xl lg:max-h-none lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            : ""
        }`}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rsvp-dialog-title"
      >
        {!submitted ? (
          <>
            <div className={splitPanel}>
              <h2
                id="rsvp-dialog-title"
                className="font-silkscreen text-xl sm:text-2xl text-white text-center mb-6 tracking-wide"
              >
                {needsSignup ? "Almost there, just a few more details" : "RSVP"}
              </h2>
              {needsSignup && (
                <p className="font-rethink text-sm text-white/75 text-center mb-6 leading-relaxed">
                  We couldn't find a DEVS account for that email.
                </p>
              )}
              <div className="mb-6 text-left">
                <label
                  htmlFor="email"
                  className="font-rethink block"
                  style={{ marginBottom: "16px" }}
                >
                  Email address<span className="text-red-400">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  value={leaderEmail}
                  onChange={(e) => setLeaderEmail(e.target.value)}
                  className="pixel-input font-rethink w-full"
                  placeholder="admin@devsuoa.com"
                  required
                  disabled={loading}
                />

                {groupRSVPEnabled && (
                  <GroupEmailsField
                    groupEmails={groupEmails}
                    setGroupEmails={setGroupEmails}
                    groupEmailLimit={groupEmailLimit}
                    loading={loading}
                  />
                )}

                <label htmlFor="groupCode" className="font-rethink block mt-4 mb-2">
                  Group code <span className="text-white/60">(optional)</span>
                </label>
                <p id="groupCodeHelp" className="font-rethink text-xs text-white/60 mb-2">
                  Only if the DEVS team gave you one.
                </p>
                <input
                  id="groupCode"
                  className="pixel-input font-rethink w-full uppercase tracking-widest"
                  value={groupCode}
                  onChange={(e) => setGroupCode(e.target.value)}
                  maxLength={16}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-describedby="groupCodeHelp"
                  disabled={loading}
                />

                <label htmlFor="dietaryRequirements" className="font-rethink block my-4">
                  Dietary requirements
                </label>
                <textarea
                  id="dietaryRequirements"
                  className="pixel-input w-full mb-6 font-rethink min-h-[80px]"
                  placeholder="Dietary requirements (e.g. vegetarian, halal, allergies)"
                  value={dietaryRequirements}
                  onChange={(e) => setDietaryRequirements(e.target.value)}
                />

                {rsvpQuestions.length > 0 && (
                  <QuestionFields
                    rsvpQuestions={rsvpQuestions}
                    answers={answers}
                    setAnswers={setAnswers}
                    loading={loading}
                  />
                )}

                {showCost && (
                  <PaymentSection
                    paymentChoice={paymentChoice}
                    setPaymentChoice={setPaymentChoice}
                    bankProofFile={bankProofFile}
                    setBankProofFile={setBankProofFile}
                    setError={setError}
                    bankDetailsReady={bankDetailsReady}
                    groupRSVPEnabled={groupRSVPEnabled}
                    attendeeCount={attendeeCount}
                    perPersonPrice={perPersonPrice}
                    subtotalAmount={subtotalAmount}
                    cardTotalWithFee={cardTotalWithFee}
                    cardFeePortion={cardFeePortion}
                    loading={loading}
                  />
                )}
              </div>
            </div>

            <div className={splitPanel}>
              {needsSignup && (
                <SignupFields
                  signupValues={signupValues}
                  setSignupValues={setSignupValues}
                  allDegrees={allDegrees}
                  majorsMap={majorsMap}
                  setMajorsMap={setMajorsMap}
                  loading={loading}
                />
              )}

              {notRegistered.length > 0 && (
                <NotRegisteredAlert
                  emails={notRegistered}
                  inviteCopied={inviteCopied}
                  onCopyInvite={copyInviteLink}
                />
              )}

              {error && (
                <p
                  role="alert"
                  className="text-red-400 font-rethink text-sm mb-4 text-center sm:text-left"
                >
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-4 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="font-rethink hover:cursor-pointer px-4 py-2 rounded-lg border-2 border-white/40 hover:border-white transition"
                >
                  cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={loading}
                  className="hover:cursor-pointer font-rethink px-4 py-2 rounded-lg border-2 border-white bg-white text-black hover:bg-gray-200 transition"
                >
                  {loading ? "submitting..." : confirmLabel}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="py-12 text-center">
            <p className="font-rethink text-xl text-white mb-2">Response submitted</p>
            <p className="font-rethink text-sm text-white/70">See you there!</p>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default GenericRSVPDialog;
