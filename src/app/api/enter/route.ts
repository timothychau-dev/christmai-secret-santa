import { enterGuest } from "@/lib/party";
import { sealGuest } from "@/lib/session";
import { fail, isNextResponse, readForm, secureCookie, succeed, withGuestCookie } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (isNextResponse(form)) return form;
  const result = await enterGuest(String(form.get("name") ?? "").slice(0, 80));
  if (!result.ok) return fail(request, 404, result.error, "/enter");
  const response = succeed(request, "/me");
  return withGuestCookie(response, await sealGuest(result.id), secureCookie(request));
}
