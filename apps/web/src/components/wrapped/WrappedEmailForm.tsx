import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import "./WrappedEmailForm.css";

const MASCOT = "/wrapped/mascot/head.png";

export type WrappedFormNotice = "not_found" | "rate_limited" | "error" | "invalid" | null;

type Props = {
  loading: boolean;
  notice: WrappedFormNotice;
  onSubmit: (email: string) => void;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NOTICE_TEXT: Record<Exclude<WrappedFormNotice, null>, string> = {
  not_found: "We couldn't find a DEVS member for that email.",
  rate_limited: "Too many attempts. Please wait before trying again.",
  error: "Something went wrong. Check your connection and try again.",
  invalid: "Please enter a valid email address.",
};

export default function WrappedEmailForm({ loading, notice, onSubmit }: Props) {
  const [email, setEmail] = useState("");
  const [localNotice, setLocalNotice] = useState<WrappedFormNotice>(null);
  const shownNotice = localNotice ?? notice;

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setLocalNotice("invalid");
      return;
    }
    setLocalNotice(null);
    onSubmit(trimmed);
  };

  return (
    <main className="wrapped-entry" data-lenis-prevent>
      <div className="wrapped-entry__layout">
        <img
          className="wrapped-entry__watermark wrapped-entry__watermark--top"
          src={MASCOT}
          alt=""
        />
        <img
          className="wrapped-entry__watermark wrapped-entry__watermark--bottom"
          src={MASCOT}
          alt=""
        />
        <Link to="/" className="wrapped-entry__brand" aria-label="DEVS home">
          <img src={MASCOT} alt="" />
        </Link>
        <section className="wrapped-entry__card" aria-labelledby="wrapped-entry-title">
          <img className="wrapped-entry__mascot" src={MASCOT} alt="" />
          <header className="wrapped-entry__header">
            <img className="wrapped-entry__wordmark" src="/branding/text_logo.png" alt="DEVS" />
            <p className="wrapped-entry__edition">Wrapped 2026</p>
            <h1 id="wrapped-entry-title">Your year with DEVS</h1>
          </header>

          <form className="wrapped-entry__form ph-no-capture rr-block" onSubmit={submit} noValidate>
            <label htmlFor="wrapped-email">Email</label>
            <input
              id="wrapped-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder=""
              aria-describedby="wrapped-email-hint"
              aria-invalid={shownNotice === "invalid" || shownNotice === "not_found"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
            />
            <p id="wrapped-email-hint">Use the email you signed up to DEVS with.</p>
            <button
              className="wrapped-entry__submit"
              type="submit"
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? "Loading..." : "See my Wrapped"}
            </button>
          </form>

          {!loading && shownNotice && (
            <div className="wrapped-entry__notice" role="alert">
              <p>{NOTICE_TEXT[shownNotice]}</p>
              {shownNotice === "error" && (
                <button className="wrapped-entry__link" type="button" onClick={() => submit()}>
                  Retry
                </button>
              )}
            </div>
          )}

          <Link to="/" className="wrapped-entry__link wrapped-entry__home">
            Back to home
          </Link>
        </section>
      </div>
    </main>
  );
}
