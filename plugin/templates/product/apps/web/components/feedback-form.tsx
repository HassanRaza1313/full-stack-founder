"use client";

import { useState } from "react";

// The in-app feedback form: one box and an optional email, at the bottom of the help page (/help#feedback).
// The app links to it with a plain "Feedback" link in the footer: no floating buttons or pop-ups.
// Triage sorts each message into a bug, an idea or a question later, so users never have to choose.
export function FeedbackForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    const form = new FormData(event.currentTarget);
    // The page they came from (the one the footer link was on), if it's on this site.
    const from = document.referrer ? new URL(document.referrer) : null;
    const page = from && from.origin === window.location.origin ? from.pathname : window.location.pathname;
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...Object.fromEntries(form), page }),
    }).catch(() => null);
    if (res?.ok) return setState("sent");
    setError((await res?.json().catch(() => null))?.error ?? "Something went wrong. Please try again.");
    setState("error");
  }

  if (state === "sent") return <output className="block">Thank you. We read every message.</output>;

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block">
        <span className="sr-only">Your message</span>
        <textarea
          name="message"
          required
          minLength={3}
          maxLength={4000}
          rows={3}
          placeholder="What's on your mind? A problem, an idea or a question."
          className="block w-full rounded border p-2"
        />
      </label>
      <label className="block">
        <span className="sr-only">Email (optional)</span>
        <input name="email" type="email" maxLength={320} placeholder="Email, if you'd like a reply (optional)" className="block w-full rounded border p-2" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state === "error" && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="rounded bg-neutral-900 px-4 py-2 text-white disabled:opacity-50">
        {state === "sending" ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
