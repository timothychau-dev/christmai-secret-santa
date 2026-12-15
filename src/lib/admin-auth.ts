import { createHash, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

const LOCK_AFTER = 8;
const LOCK_MS = 15 * 60 * 1000;
const DEFAULT_ADMIN_KEY = "1234567890";

function expectedAdminKey(): string {
  const configured = (process.env.SANTA_ADMIN_KEY ?? "").trim();
  return configured.length > 0 ? configured : DEFAULT_ADMIN_KEY;
}

export function adminKeyConfigured(): boolean {
  return expectedAdminKey().length > 0;
}

export function adminKeyMatches(input: string): boolean {
  const expected = expectedAdminKey();
  const given = input.trim().slice(0, 200);
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

export function attemptBucket(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ip = forwarded || "local";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

type AttemptRow = { failures: number; locked_until: unknown };

function locked(row: AttemptRow | undefined): boolean {
  if (!row?.locked_until) return false;
  const until = row.locked_until instanceof Date ? row.locked_until : new Date(String(row.locked_until));
  return !Number.isNaN(until.getTime()) && until.getTime() > Date.now();
}

export async function adminAttemptState(bucket: string): Promise<"ok" | "locked"> {
  const rows = await sql<AttemptRow>("select failures, locked_until from admin_attempts where bucket = $1", [bucket]);
  return locked(rows[0]) ? "locked" : "ok";
}

export async function noteAdminFailure(bucket: string): Promise<"bad" | "locked"> {
  const rows = await sql<{ failures: number }>(
    `insert into admin_attempts (bucket, failures) values ($1, 1)
     on conflict (bucket) do update set failures = admin_attempts.failures + 1
     returning failures`,
    [bucket],
  );
  const failures = Number(rows[0]?.failures ?? 1);
  if (failures >= LOCK_AFTER) {
    await sql("update admin_attempts set locked_until = $2 where bucket = $1", [
      bucket,
      new Date(Date.now() + LOCK_MS).toISOString(),
    ]);
    return "locked";
  }
  return "bad";
}

export async function clearAdminFailures(bucket: string): Promise<void> {
  await sql("delete from admin_attempts where bucket = $1", [bucket]);
}
