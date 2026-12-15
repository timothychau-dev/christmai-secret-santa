import { setRevealGivers } from "@/lib/party";
import { fail, isNextResponse, readCookie, readForm, redirectTo } from "@/lib/http";
import { adminSessionValid } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (isNextResponse(form)) return form;
  if (!(await adminSessionValid(readCookie(request, "santa_admin")))) return fail(request, 401, "not-admin", "/admin");
  const enabled = form.get("enabled") === "1";
  await setRevealGivers(enabled);
  return redirectTo(`/admin?notice=${enabled ? "givers-on" : "givers-off"}`);
}
