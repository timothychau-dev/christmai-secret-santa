import { joinGuest } from "@/lib/party";
import { sealGuest } from "@/lib/session";
import { fail, isNextResponse, readForm, secureCookie, succeed, withGuestCookie } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (isNextResponse(form)) return form;
  const result = await joinGuest({
    displayName: String(form.get("name") ?? "").slice(0, 80),
    selfStory: String(form.get("selfStory") ?? "").slice(0, 4000),
    giftStory: String(form.get("giftStory") ?? "").slice(0, 4000),
  });
  if (!result.ok) {
    return fail(request, result.error === "name-taken" ? 409 : 400, result.error, "/join", result.name ? { name: result.name } : undefined);
  }
  const response = succeed(request, "/me");
  return withGuestCookie(response, await sealGuest(result.id), secureCookie(request));
}
