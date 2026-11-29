"use client";

import { useState } from "react";

// The in-app feedback form. The help page shows it; build also puts a "Send feedback" link in the app shell.
export function FeedbackForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...Object.fromEntries(form), page: window.location.pathname }),
    }).catch(() => null);
    if (res?.ok) return setState("sent");
    setError((await res?.json().catch(() => null))?.error ?? "Something went wrong. Please try again.");
    setState("error");
  }

  if (state === "sent") return <p role="status">Thank you. Your message has been received.</p>;

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block">
        <span className="text-sm font-medium">What is it about?</span>
        <select name="kind" defaultValue="idea" className="mt-1 block w-full rounded border p-2">
          <option value="bug">Something isn&rsquo;t working</option>
          <option value="idea">An idea or request</option>
          <option value="question">A question</option>
          <option value="other">Something else</option>
        </select>
      </label>
      <label className="block">
        <span className="text-sm font-medium">Your message</span>
        <textarea name="message" required minLength={3} maxLength={4000} rows={4} className="mt-1 block w-full rounded border p-2" />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Email (optional, if you would like a reply)</span>
        <input name="email" type="email" maxLength={320} className="mt-1 block w-full rounded border p-2" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state === "error" && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="rounded bg-neutral-900 px-4 py-2 text-white disabled:opacity-50">
        {state === "sending" ? "Sending…" : "Send feedback"}
      </button>
    </form>
  );
}
