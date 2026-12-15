import { deleteGuest } from "@/lib/party";
import { fail, isNextResponse, readCookie, readForm, redirectTo } from "@/lib/http";
import { adminSessionValid } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (isNextResponse(form)) return form;
  if (!(await adminSessionValid(readCookie(request, "santa_admin")))) return fail(request, 401, "not-admin", "/admin");
  if (form.get("sure") !== "yes") return fail(request, 400, "confirm", "/admin");
  const outcome = await deleteGuest(String(form.get("id") ?? ""));
  if (outcome === "missing") return fail(request, 404, "missing", "/admin");
  return redirectTo(`/admin?notice=${outcome}`);
}
