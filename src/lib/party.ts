import { randomInt, randomUUID } from "node:crypto";
import {
  explainMatch,
  lowConfidence,
  matchStories,
  type StoryMatch,
} from "./match";
import { sql, withTransaction, type Query } from "./db";
import { asFlag, asIso, asNumber, cleanName, cleanStory, csvCell } from "./text";

const MAX_GUESTS = 80;

type SettingsRow = {
  reveal_givers: unknown;
  drawn_at: unknown;
};

type GuestRow = {
  id: string;
  display_name: string;
  self_story: string;
  gift_story: string;
  created_at: unknown;
};

export type HomeSnapshot = {
  names: string[];
  count: number;
  drawn: boolean;
};

export type MeSnapshot =
  | { kind: "gone" }
  | { kind: "waiting"; name: string; selfStory: string; giftStory: string }
  | {
      kind: "matched";
      name: string;
      selfStory: string;
      giftStory: string;
      matchedStory: string;
      broughtBy: string | null;
    };

export type AdminGuest = {
  id: string;
  displayName: string;
  selfStory: string;
  giftStory: string;
  createdAt: string;
  receivesStory: string | null;
  receivesFrom: string | null;
  score: number | null;
  shared: string[];
  giftGoesTo: string | null;
};

export type AdminSnapshot = {
  drawnAt: string | null;
  revealGivers: boolean;
  lowConfidence: boolean;
  guests: AdminGuest[];
};

export type JoinResult = { ok: true; id: string } | { ok: false; error: string; name?: string };

async function settings(query: Query = sql): Promise<{ revealGivers: boolean; drawnAt: string | null }> {
  const rows = await query<SettingsRow>("select reveal_givers, drawn_at from app_settings where id = 1");
  return {
    revealGivers: asFlag(rows[0]?.reveal_givers),
    drawnAt: asIso(rows[0]?.drawn_at),
  };
}

export async function loadHome(): Promise<HomeSnapshot> {
  const [people, state] = await Promise.all([
    sql<{ display_name: string }>("select display_name from guests order by created_at asc, display_name asc"),
    settings(),
  ]);
  return { names: people.map((row) => row.display_name), count: people.length, drawn: state.drawnAt != null };
}

export async function joinGuest(input: {
  displayName: string;
  selfStory: string;
  giftStory: string;
}): Promise<JoinResult> {
  const name = cleanName(input.displayName);
  if ("error" in name) return { ok: false, error: name.error };
  const self = cleanStory(input.selfStory);
  if ("error" in self) return { ok: false, error: self.error };
  const gift = cleanStory(input.giftStory);
  if ("error" in gift) return { ok: false, error: gift.error };

  try {
    return await withTransaction(async (query) => {
      await query("select id from app_settings where id = 1 for update");
      const state = await settings(query);
      if (state.drawnAt) return { ok: false, error: "draw-closed" };
      const countRows = await query<{ n: number }>("select count(*)::int as n from guests");
      if (Number(countRows[0]?.n ?? 0) >= MAX_GUESTS) return { ok: false, error: "full" };
      const id = randomUUID();
      await query(
        "insert into guests (id, display_name, name_key, self_story, gift_story) values ($1, $2, $3, $4, $5)",
        [id, name.display, name.key, self.text, gift.text],
      );
      return { ok: true, id };
    });
  } catch (error) {
    const taken = await sql<{ display_name: string }>("select display_name from guests where name_key = $1", [
      name.key,
    ]);
    if (taken.length) return { ok: false, error: "name-taken", name: taken[0].display_name };
    throw error;
  }
}

export async function enterGuest(displayName: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const name = cleanName(displayName);
  if ("error" in name) return { ok: false, error: name.error };
  const rows = await sql<{ id: string }>("select id from guests where name_key = $1", [name.key]);
  if (!rows.length) return { ok: false, error: "unknown-name" };
  return { ok: true, id: rows[0].id };
}

export async function loadMe(id: string): Promise<MeSnapshot> {
  const guests = await sql<GuestRow>(
    "select id, display_name, self_story, gift_story, created_at from guests where id = $1",
    [id],
  );
  const guest = guests[0];
  if (!guest) return { kind: "gone" };
  const state = await settings();
  if (!state.drawnAt) {
    return { kind: "waiting", name: guest.display_name, selfStory: guest.self_story, giftStory: guest.gift_story };
  }
  const match = await sql<{ gift_story: string; brought_by: string; score: unknown }>(
    `select gift.gift_story, giver.display_name as brought_by, a.score
     from assignments a
     join guests gift on gift.id = a.gift_guest_id
     join guests giver on giver.id = a.gift_guest_id
     where a.recipient_id = $1`,
    [id],
  );
  const row = match[0];
  if (!row) {
    return { kind: "waiting", name: guest.display_name, selfStory: guest.self_story, giftStory: guest.gift_story };
  }
  return {
    kind: "matched",
    name: guest.display_name,
    selfStory: guest.self_story,
    giftStory: guest.gift_story,
    matchedStory: row.gift_story,
    broughtBy: state.revealGivers ? row.brought_by : null,
  };
}

export async function loadAdmin(): Promise<AdminSnapshot> {
  const state = await settings();
  const rows = await sql<{
    id: string;
    display_name: string;
    self_story: string;
    gift_story: string;
    created_at: unknown;
    receives_story: string | null;
    receives_from: string | null;
    score: unknown;
    gift_goes_to: string | null;
  }>(
    `select g.id, g.display_name, g.self_story, g.gift_story, g.created_at,
            giver.gift_story as receives_story,
            giver.display_name as receives_from,
            a.score,
            recipient.display_name as gift_goes_to
     from guests g
     left join assignments a on a.recipient_id = g.id
     left join guests giver on giver.id = a.gift_guest_id
     left join assignments given on given.gift_guest_id = g.id
     left join guests recipient on recipient.id = given.recipient_id
     order by g.created_at asc, g.display_name asc`,
  );
  const guests: AdminGuest[] = rows.map((row) => ({
    id: row.id,
    displayName: row.display_name,
    selfStory: row.self_story,
    giftStory: row.gift_story,
    createdAt: asIso(row.created_at) ?? "",
    receivesStory: row.receives_story,
    receivesFrom: row.receives_from,
    score: asNumber(row.score),
    shared:
      row.receives_story == null ? [] : explainMatch(row.self_story, row.receives_story),
    giftGoesTo: row.gift_goes_to,
  }));
  return {
    drawnAt: state.drawnAt,
    revealGivers: state.revealGivers,
    lowConfidence: lowConfidence(guests.map((guest) => guest.score).filter((score): score is number => score != null)),
    guests,
  };
}

async function people(query: Query): Promise<{ id: string; selfStory: string; giftStory: string }[]> {
  const rows = await query<GuestRow>(
    "select id, display_name, self_story, gift_story, created_at from guests order by created_at asc, id asc",
  );
  return rows.map((row) => ({ id: row.id, selfStory: row.self_story, giftStory: row.gift_story }));
}

function sameMatching(before: { recipient_id: string; gift_guest_id: string }[], after: StoryMatch[]): boolean {
  if (before.length !== after.length) return false;
  const prior = new Set(before.map((row) => `${row.recipient_id}:${row.gift_guest_id}`));
  return after.every((row) => prior.has(`${row.recipientId}:${row.giftGuestId}`));
}

export async function drawGifts(redraw: boolean): Promise<{ ok: true; changed: boolean } | { ok: false; error: string }> {
  const preview = await people(sql);
  if (preview.length < 2) return { ok: false, error: "need-two" };
  const seed = redraw ? randomInt(1, 2_147_483_646) : 0;
  return withTransaction(async (query) => {
    await query("select id from app_settings where id = 1 for update");
    const roster = await people(query);
    if (roster.length < 2) return { ok: false, error: "need-two" };
    const matching = matchStories(roster, seed);
    const before = await query<{ recipient_id: string; gift_guest_id: string }>(
      "select recipient_id, gift_guest_id from assignments",
    );
    await query("delete from assignments");
    for (const row of matching) {
      await query("insert into assignments (recipient_id, gift_guest_id, score) values ($1, $2, $3)", [
        row.recipientId,
        row.giftGuestId,
        row.score,
      ]);
    }
    await query("update app_settings set drawn_at = now() where id = 1");
    return { ok: true, changed: !sameMatching(before, matching) };
  });
}

export async function clearDraw(): Promise<void> {
  await withTransaction(async (query) => {
    await query("delete from assignments");
    await query("update app_settings set drawn_at = null where id = 1");
  });
}

export async function setRevealGivers(enabled: boolean): Promise<void> {
  await sql("update app_settings set reveal_givers = $1 where id = 1", [enabled]);
}

export async function deleteGuest(id: string): Promise<"missing" | "deleted" | "deleted-cleared"> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return "missing";
  return withTransaction(async (query) => {
    await query("select id from app_settings where id = 1 for update");
    const existing = await query("select id from guests where id = $1", [id]);
    if (!existing.length) return "missing";
    const state = await settings(query);
    if (state.drawnAt) {
      await query("delete from assignments");
      await query("update app_settings set drawn_at = null where id = 1");
    }
    await query("delete from guests where id = $1", [id]);
    return state.drawnAt ? "deleted-cleared" : "deleted";
  });
}

export async function deleteAllGuests(): Promise<void> {
  await withTransaction(async (query) => {
    await query("delete from assignments");
    await query("delete from guests");
    await query("update app_settings set drawn_at = null, reveal_givers = false where id = 1");
  });
}

export async function exportCsv(): Promise<string> {
  const snapshot = await loadAdmin();
  const header = ["name", "self_story", "gift_story", "receives_gift_story", "gift_brought_by", "similarity", "their_gift_goes_to"];
  const lines = [header.join(",")];
  for (const guest of snapshot.guests) {
    lines.push(
      [
        guest.displayName,
        guest.selfStory,
        guest.giftStory,
        guest.receivesStory ?? "",
        guest.receivesFrom ?? "",
        guest.score == null ? "" : guest.score.toFixed(3),
        guest.giftGoesTo ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return `\uFEFF${lines.join("\n")}\n`;
}
