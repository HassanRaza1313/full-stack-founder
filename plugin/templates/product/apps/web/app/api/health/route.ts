import { serverEnv } from "@repo/shared";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({
    status: "ok",
    time: new Date().toISOString(),
    version: serverEnv().APP_VERSION ?? "local",
  });
}
