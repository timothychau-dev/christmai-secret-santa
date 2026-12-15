import { drawGifts } from "@/lib/party";
import { fail, isNextResponse, readCookie, readForm, redirectTo } from "@/lib/http";
import { adminSessionValid } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (isNextResponse(form)) return form;
  if (!(await adminSessionValid(readCookie(request, "santa_admin")))) return fail(request, 401, "not-admin", "/admin");
  const redraw = form.get("redraw") === "1";
  if (redraw && form.get("sure") !== "yes") return fail(request, 400, "confirm", "/admin");
  try {
    const result = await drawGifts(redraw);
    if (!result.ok) return fail(request, 400, result.error, "/admin");
    return redirectTo(`/admin?notice=${result.changed ? "drew" : "same"}`);
  } catch {
    return fail(request, 500, "error", "/admin");
  }
}
