import { describe, expect, it } from "vitest";
import { parseFeedback } from "./feedback";

describe("parseFeedback", () => {
  it("accepts a message and cleans it", () => {
    const r = parseFeedback({ kind: "bug", message: "  The save button does nothing  ", page: "/notes" });
    expect(r).toEqual({ ok: true, value: { kind: "bug", message: "The save button does nothing", email: null, page: "/notes" } });
  });

  it("falls back to 'other' for an unknown kind", () => {
    const r = parseFeedback({ kind: "rant", message: "Hello there" });
    expect(r.ok && r.value.kind).toBe("other");
  });

  it("refuses empty messages, bad emails and the bot field", () => {
    expect(parseFeedback({ message: " " }).ok).toBe(false);
    expect(parseFeedback({ message: "Hello", email: "not-an-email" }).ok).toBe(false);
    expect(parseFeedback({ message: "Hello", website: "spam.example" }).ok).toBe(false);
    expect(parseFeedback(null).ok).toBe(false);
  });

  it("caps very long messages", () => {
    const r = parseFeedback({ message: "a".repeat(5000) });
    expect(r.ok && r.value.message.length).toBe(4000);
  });
});
