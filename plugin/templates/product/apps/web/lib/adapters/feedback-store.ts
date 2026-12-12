import type { ServerEnv } from "@repo/shared";

/** Saves one feedback message to the server-only `feedback` table with the service role. False when the insert fails. */
export async function saveFeedback(env: ServerEnv, row: Record<string, string | null>): Promise<boolean> {
  const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/feedback`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY ?? "",
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) console.error("[feedback] insert failed:", res.status);
  return res.ok;
}
