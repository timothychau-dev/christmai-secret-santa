import { createHmac, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { sql } from "./db";

export const GUEST_COOKIE = "santa_guest";
export const ADMIN_COOKIE = "santa_admin";

const GUEST_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const ADMIN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

async function sessionSecret(): Promise<string> {
  const existing = await sql<{ session_secret: string | null }>(
    "select session_secret from app_settings where id = 1",
  );
  if (existing[0]?.session_secret) return existing[0].session_secret;
  const created = randomBytes(32).toString("base64url");
  await sql(
    "update app_settings set session_secret = $1 where id = 1 and session_secret is null",
    [created],
  );
  const again = await sql<{ session_secret: string | null }>(
    "select session_secret from app_settings where id = 1",
  );
  const secret = again[0]?.session_secret;
  if (!secret) throw new Error("session-secret-missing");
  return secret;
}

export async function sealGuest(id: string): Promise<string> {
  const payload = Buffer.from(JSON.stringify({ id, exp: Date.now() + GUEST_MAX_AGE_MS })).toString("base64url");
  const sig = createHmac("sha256", await sessionSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export async function openGuest(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac("sha256", await sessionSecret()).update(payload).digest("base64url");
  const given = Buffer.from(sig);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { id?: unknown; exp?: unknown };
    if (typeof data.id !== "string" || typeof data.exp !== "number") return null;
    if (data.exp < Date.now()) return null;
    return data.id;
  } catch {
    return null;
  }
}

export async function createAdminSession(): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await sql("insert into admin_sessions (token_hash, expires_at) values ($1, $2)", [
    tokenHash,
    new Date(Date.now() + ADMIN_MAX_AGE_MS).toISOString(),
  ]);
  return token;
}

export async function adminSessionValid(token: string | undefined): Promise<boolean> {
  if (!token || token.length < 20) return false;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await sql("delete from admin_sessions where expires_at < now()");
  const rows = await sql("select token_hash from admin_sessions where token_hash = $1 and expires_at > now()", [
    tokenHash,
  ]);
  return rows.length > 0;
}

export async function endAdminSession(token: string | undefined): Promise<void> {
  if (!token) return;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await sql("delete from admin_sessions where token_hash = $1", [tokenHash]);
}
