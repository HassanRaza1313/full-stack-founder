// Triage sets the kind later; a new message is always 'unsorted'.
export const FEEDBACK_KINDS = ["unsorted", "bug", "idea", "question", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export type Feedback = { kind: FeedbackKind; message: string; email: string | null; page: string | null };

const clip = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Checks a submitted form. Returns the cleaned feedback, or the reason it was refused. */
export function parseFeedback(input: unknown): { ok: true; value: Feedback } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Send the form as JSON." };
  const body = input as Record<string, unknown>;
  if (typeof body.website === "string" && body.website) return { ok: false, error: "Rejected." }; // hidden field bots fill in
  const kind = FEEDBACK_KINDS.includes(body.kind as FeedbackKind) ? (body.kind as FeedbackKind) : "unsorted";
  const message = clip(body.message, 4000);
  if (!message || message.length < 3) return { ok: false, error: "Please write a few words." };
  const email = clip(body.email, 320);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "That email address doesn't look right." };
  return { ok: true, value: { kind, message, email, page: clip(body.page, 500) } };
}
