import {
  adminAttemptState,
  adminKeyConfigured,
  adminKeyMatches,
  attemptBucket,
  clearAdminFailures,
  noteAdminFailure,
} from "@/lib/admin-auth";
import { fail, isNextResponse, readForm, secureCookie, succeed, withAdminCookie } from "@/lib/http";
import { createAdminSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (isNextResponse(form)) return form;
  if (!adminKeyConfigured()) return fail(request, 503, "admin-unset", "/admin");
  const bucket = attemptBucket(request);
  const key = String(form.get("key") ?? "").slice(0, 200);
  if (adminKeyMatches(key)) {
    await clearAdminFailures(bucket);
    const response = succeed(request, "/admin");
    return withAdminCookie(response, await createAdminSession(), secureCookie(request));
  }
  if ((await adminAttemptState(bucket)) === "locked") return fail(request, 429, "admin-locked", "/admin");
  const outcome = await noteAdminFailure(bucket);
  return fail(request, outcome === "locked" ? 429 : 401, outcome === "locked" ? "admin-locked" : "admin-bad", "/admin");
}
