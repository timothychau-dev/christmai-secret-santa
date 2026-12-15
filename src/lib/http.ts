import { NextResponse } from "next/server";

export async function readForm(request: Request): Promise<FormData | NextResponse> {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const type = request.headers.get("content-type") ?? "";
  if (
    !type.includes("application/x-www-form-urlencoded") &&
    !type.includes("multipart/form-data")
  ) {
    return NextResponse.json({ error: "blocked" }, { status: 415 });
  }
  try {
    return await request.formData();
  } catch {
    return NextResponse.json({ error: "error" }, { status: 400 });
  }
}

export function isNextResponse(value: FormData | NextResponse): value is NextResponse {
  return value instanceof Response;
}

export function assertSameOrigin(request: Request): NextResponse | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site) return NextResponse.json({ error: "blocked" }, { status: 403 });
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return NextResponse.json({ error: "blocked" }, { status: 403 });
  return null;
}

export function secureCookie(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto === "https") return true;
  if (proto === "http") return false;
  return new URL(request.url).protocol === "https:";
}

function wantsJson(request: Request): boolean {
  return (request.headers.get("accept") ?? "").includes("application/json");
}

// Relative Location, resolved by the browser against the page it just posted to.
// An absolute URL built from the request points at the dev server's own name
// (localhost) even when the guest is on 127.0.0.1, and the session cookie does
// not follow. The published host rewrites absolute redirects too; a path does
// not need that.
export function redirectTo(path: string): NextResponse {
  return new NextResponse(null, { status: 303, headers: { location: path } });
}

export function fail(
  request: Request,
  status: number,
  error: string,
  back: string,
  extra?: Record<string, string>,
): NextResponse {
  if (wantsJson(request)) return NextResponse.json({ error, ...extra }, { status });
  const params = new URLSearchParams({ error });
  if (extra?.name) params.set("name", extra.name.slice(0, 40));
  return redirectTo(`${back}?${params.toString()}`);
}

export function succeed(request: Request, next: string, notice?: string): NextResponse {
  const params = new URLSearchParams();
  if (notice) params.set("notice", notice);
  const path = params.size > 0 ? `${next}?${params.toString()}` : next;
  if (wantsJson(request)) return NextResponse.json({ ok: true, next: path });
  return redirectTo(path);
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    try {
      return decodeURIComponent(trimmed.slice(eq + 1));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

const BASE = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
};

export function withGuestCookie(response: NextResponse, token: string, secure: boolean): NextResponse {
  response.cookies.set("santa_guest", token, { ...BASE, secure, maxAge: 60 * 60 * 24 * 30 });
  return response;
}

export function clearGuestCookie(response: NextResponse, secure: boolean): NextResponse {
  response.cookies.set("santa_guest", "", { ...BASE, secure, maxAge: 0 });
  return response;
}

export function withAdminCookie(response: NextResponse, token: string, secure: boolean): NextResponse {
  response.cookies.set("santa_admin", token, { ...BASE, secure, maxAge: 60 * 60 * 24 * 7 });
  return response;
}

export function clearAdminCookie(response: NextResponse, secure: boolean): NextResponse {
  response.cookies.set("santa_admin", "", { ...BASE, secure, maxAge: 0 });
  return response;
}
