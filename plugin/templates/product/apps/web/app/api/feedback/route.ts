import { serverEnv } from "@repo/shared";
import { limit } from "@/lib/adapters/ratelimit";
import { parseFeedback } from "@/lib/feedback";

export const dynamic = "force-dynamic";

// Saves in-app feedback to the `feedback` table with the service role, after validating it and limiting each
// visitor to 5 messages an hour. The table has no public access, so this route is the only way in.
export async function POST(request: Request) {
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const allowed = await limit(`feedback:${ip}`, 5, 60 * 60 * 1000);
  if (!allowed.ok) return Response.json({ error: "Too many messages. Please try again later." }, { status: 429 });

  const parsed = parseFeedback(await request.json().catch(() => null));
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const env = serverEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn("[feedback] Supabase isn't configured; not saved:", parsed.value.kind);
    return Response.json({ error: "Feedback isn't set up yet." }, { status: 503 });
  }

  const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/feedback`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({ ...parsed.value, user_agent: request.headers.get("user-agent")?.slice(0, 500) ?? null }),
  });
  if (!res.ok) {
    console.error("[feedback] insert failed:", res.status);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 502 });
  }
  return Response.json({ ok: true }, { status: 201 });
}
