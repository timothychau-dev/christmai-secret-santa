import { clearAdminCookie, fail, isNextResponse, readForm, readCookie, secureCookie, succeed } from "@/lib/http";
import { adminSessionValid, endAdminSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (isNextResponse(form)) return form;
  const token = readCookie(request, "santa_admin");
  if (!(await adminSessionValid(token))) return fail(request, 401, "not-admin", "/admin");
  await endAdminSession(token);
  return clearAdminCookie(succeed(request, "/admin"), secureCookie(request));
}
