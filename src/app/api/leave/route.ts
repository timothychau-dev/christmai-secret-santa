import { clearGuestCookie, isNextResponse, readForm, secureCookie, succeed } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (isNextResponse(form)) return form;
  return clearGuestCookie(succeed(request, "/"), secureCookie(request));
}
