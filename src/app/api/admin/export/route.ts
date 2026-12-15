import { exportCsv } from "@/lib/party";
import { assertSameOrigin, readCookie, redirectTo } from "@/lib/http";
import { adminSessionValid } from "@/lib/session";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  if (!(await adminSessionValid(readCookie(request, "santa_admin")))) {
    return redirectTo("/admin?error=not-admin");
  }
  const csv = await exportCsv();
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=\"christmai-entries.csv\"",
      "cache-control": "private, no-store",
    },
  });
}
