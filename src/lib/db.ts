// Server-only database access. Postgres when DATABASE_URL is set.
// PGlite otherwise, stored on disk so a production restart keeps the party.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
// The platform sets CURSOR_APP_ID wherever the app is published, and nowhere else.
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
// On globalThis, not in module variables: dev servers such as Next.js load this
// module more than once and reload it on edits, and each copy must share one database.
const cache = globalThis as unknown as { dbPool?: pg.Pool; dbLocal?: Promise<PGlite> };

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;


export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await cache.dbPool.query(text, params)).rows as T[];
  }
  const db = await localDb();
  return (await db.query<T>(text, params)).rows;
}

export async function withTransaction<T>(fn: (query: Query) => Promise<T>): Promise<T> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    const client = await cache.dbPool.connect();
    try {
      await client.query("begin");
      const query: Query = async (text, params = []) => (await client.query(text, params)).rows as never;
      const result = await fn(query);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  const db = await localDb();
  return db.transaction(async (tx) => {
    const query: Query = async (text, params = []) => (await tx.query(text, params)).rows as never;
    return fn(query);
  });
}

function isBuild(): boolean {
  return process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
}

async function localDb(): Promise<PGlite> {
  // A build on the host can briefly run without DATABASE_URL, and the platform builds
  // it again, so only the published server refuses.
  if (published && !isBuild()) {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return cache.dbLocal;
}

// The standalone server changes its working directory to `.next/standalone`
// before the app loads. Keep the database and migrations at the repository
// root so rebuilding `.next` does not wipe the party.
function projectRoot(): string {
  const cwd = process.cwd();
  const standalone = `${path.sep}.next${path.sep}standalone`;
  if (cwd.endsWith(standalone)) return path.resolve(cwd, "..", "..");
  return cwd;
}

function localDataDir(): string | undefined {
  // A production build runs several workers. Two of them writing one PGlite
  // folder would corrupt it, so only the build stays in memory.
  if (isBuild()) return undefined;
  const configured = process.env.PGLITE_DATA_DIR?.trim();
  const root = projectRoot();
  if (!configured) return path.join(root, ".pglite");
  if (path.isAbsolute(configured)) return configured;
  // A custom directory name is not a project path. Leaving it visible to the
  // tracer makes the standalone build copy the whole repository.
  return path.join(/*turbopackIgnore: true*/ root, configured);
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite(localDataDir());
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name),
    );
    const migrationsDir = path.join(projectRoot(), "migrations");
    const files = (await readdir(migrationsDir).catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await readFile(path.join(migrationsDir, file), "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    // Close it so the next query's retry is the only PGlite open on the folder.
    await db.close().catch(() => undefined);
    throw error;
  }
}
