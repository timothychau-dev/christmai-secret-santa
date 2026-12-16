import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";

const dir = mkdtempSync(path.join(tmpdir(), "christmai-"));
process.env.PGLITE_DATA_DIR = dir;
process.env.NODE_ENV = "development";
process.env.DATABASE_URL = "";
process.env.SANTA_ADMIN_KEY = randomBytes(24).toString("hex");

const ready = (async () => {
  const db = await import("../src/lib/db.ts");
  const party = await import("../src/lib/party.ts");
  const session = await import("../src/lib/session.ts");
  const auth = await import("../src/lib/admin-auth.ts");
  return { sql: db.sql, party, session, auth };
})();

after(() => {
  rmSync(dir, { recursive: true, force: true });
});

const stories = {
  ada: {
    self: "SELF-ADA rainy evenings with novels, a fireplace, and a mug of tea.",
    gift: "GIFT-ADA wind, salt water, sails, and an island on the horizon.",
  },
  bo: {
    self: "SELF-BO the sea, sailing, waves, and a small boat heading for an island.",
    gift: "GIFT-BO flower beds, herbs, and the smell of a garden after rain.",
  },
  cy: {
    self: "SELF-CY weekends in the garden with flowers, herbs, and soil on my hands.",
    gift: "GIFT-CY a quiet night, a book, a fireplace, and tea left to cool.",
  },
};

async function context() {
  return ready;
}

async function reset() {
  const { sql } = await context();
  await sql("delete from assignments");
  await sql("delete from guests");
  await sql("delete from admin_sessions");
  await sql("delete from admin_attempts");
  await sql("update app_settings set drawn_at = null, reveal_givers = false where id = 1");
}

async function seedTrio() {
  const { party } = await context();
  const ada = await party.joinGuest({ displayName: "Ada", selfStory: stories.ada.self, giftStory: stories.ada.gift });
  const bo = await party.joinGuest({ displayName: "Bo", selfStory: stories.bo.self, giftStory: stories.bo.gift });
  const cy = await party.joinGuest({ displayName: "Cy", selfStory: stories.cy.self, giftStory: stories.cy.gift });
  assert.equal(ada.ok && bo.ok && cy.ok, true);
  if (!ada.ok || !bo.ok || !cy.ok) throw new Error("seed failed");
  return { ada: ada.id, bo: bo.id, cy: cy.id };
}

describe("party", { concurrency: false }, () => {
  test("the same first name is refused and a distinguishing name is kept apart", async () => {
    await reset();
    const { party } = await context();
    const first = await party.joinGuest({
      displayName: "Sam",
      selfStory: "A long walk, a wool coat, and quiet streets after dark.",
      giftStory: "It reminded me of a kitchen just as bread comes out of the oven.",
    });
    assert.equal(first.ok, true);
    const clash = await party.joinGuest({
      displayName: " sam ",
      selfStory: "Piano keys, a late song, and a room that listens.",
      giftStory: "Salt air and a harbour wall at blue hour.",
    });
    assert.deepEqual(clash, { ok: false, error: "name-taken", name: "Sam" });
    assert.equal(JSON.stringify(clash).includes("wool coat"), false);
    const second = await party.joinGuest({
      displayName: "Sam K",
      selfStory: "Piano keys, a late song, and a room that listens.",
      giftStory: "Salt air and a harbour wall at blue hour.",
    });
    assert.equal(second.ok, true);
    if (!first.ok || !second.ok) return;
    const entered = await party.enterGuest("SAM");
    assert.deepEqual(entered, { ok: true, id: first.id });
  });

  test("before the draw a guest sees no match, and after it only their own", async () => {
    await reset();
    const { party } = await context();
    const ids = await seedTrio();
    const home = await party.loadHome();
    assert.deepEqual(home.names, ["Ada", "Bo", "Cy"]);
    assert.equal(home.drawn, false);
    assert.equal(JSON.stringify(home).includes("SELF-ADA"), false);
    assert.equal(JSON.stringify(home).includes("GIFT-"), false);

    const waiting = await party.loadMe(ids.ada);
    assert.equal(waiting.kind, "waiting");
    assert.equal("matchedStory" in waiting, false);

    const drawn = await party.drawGifts(false);
    assert.equal(drawn.ok, true);
    const me = await party.loadMe(ids.ada);
    assert.equal(me.kind, "matched");
    if (me.kind !== "matched") return;
    assert.match(me.matchedStory, /GIFT-CY/);
    assert.equal(me.broughtBy, null);
    const packed = JSON.stringify(me);
    assert.equal(packed.includes("SELF-BO"), false);
    assert.equal(packed.includes("SELF-CY"), false);
    assert.equal(packed.includes("GIFT-ADA"), true);
    assert.equal(packed.includes("GIFT-BO"), false);
    assert.equal(packed.includes("Bo"), false);

    await party.setRevealGivers(true);
    const shown = await party.loadMe(ids.ada);
    assert.equal(shown.kind, "matched");
    if (shown.kind !== "matched") return;
    assert.equal(shown.broughtBy, "Cy");
    assert.equal(JSON.stringify(shown).includes("SELF-CY"), false);
  });

  test("one person cannot draw, deleting clears a draw, and signup closes while drawn", async () => {
    await reset();
    const { party } = await context();
    const only = await party.joinGuest({
      displayName: "Nia",
      selfStory: "A stack of letters and a pen that still works.",
      giftStory: "Morning frost on a window and a slow kettle.",
    });
    assert.equal(only.ok, true);
    const tooSmall = await party.drawGifts(false);
    assert.deepEqual(tooSmall, { ok: false, error: "need-two" });

    await seedTrio();
    await party.drawGifts(false);
    const closed = await party.joinGuest({
      displayName: "Dee",
      selfStory: "Board games on the floor and someone laughing too loud.",
      giftStory: "A pine forest after rain, and boots by the door.",
    });
    assert.deepEqual(closed, { ok: false, error: "draw-closed" });

    const admin = await party.loadAdmin();
    const ada = admin.guests.find((guest) => guest.displayName === "Ada");
    assert.ok(ada);
    const removed = await party.deleteGuest(ada!.id);
    assert.equal(removed, "deleted-cleared");
    const after = await party.loadHome();
    assert.equal(after.drawn, false);
    assert.equal(after.names.includes("Ada"), false);
    const waiting = await party.loadMe(ada!.id);
    assert.equal(waiting.kind, "gone");
  });

  test("clear, redraw, delete all, csv, and guest cookie tampering", async () => {
    await reset();
    const { party, session } = await context();
    const ids = await seedTrio();
    await party.drawGifts(false);
    await party.clearDraw();
    const home = await party.loadHome();
    assert.equal(home.drawn, false);
    const again = await party.joinGuest({
      displayName: "Dee",
      selfStory: "Board games on the floor and someone laughing too loud.",
      giftStory: "A pine forest after rain, and boots by the door.",
    });
    assert.equal(again.ok, true);

    const redraw = await party.drawGifts(true);
    assert.equal(redraw.ok, true);
    const admin = await party.loadAdmin();
    assert.equal(admin.guests.length, 4);
    assert.equal(new Set(admin.guests.map((guest) => guest.receivesFrom)).size, 4);
    for (const guest of admin.guests) assert.notEqual(guest.receivesFrom, guest.displayName);

    const csv = await party.exportCsv();
    assert.match(csv, /Ada/);
    assert.match(csv, /SELF-ADA/);
    assert.equal(csv.charCodeAt(0), 0xfeff);

    await party.deleteAllGuests();
    const empty = await party.loadHome();
    assert.deepEqual(empty, { names: [], count: 0, drawn: false });

    const token = await session.sealGuest(ids.ada);
    assert.equal(await session.openGuest(token), ids.ada);
    const dot = token.lastIndexOf(".");
    assert.equal(await session.openGuest(`${token.slice(0, dot)}x.${token.slice(dot + 1)}`), null);
    assert.equal(await session.openGuest(`${token.slice(0, dot)}.not-the-signature`), null);
  });

  test("the host key is SANTA_ADMIN_KEY, and the workshop stays locked when it is unset", async () => {
    await reset();
    const { auth } = await context();
    const configured = process.env.SANTA_ADMIN_KEY ?? "";
    assert.ok(configured.length > 0);
    assert.ok(auth.adminKeyConfigured());
    assert.equal(auth.adminKeyMatches("wrong-host-key"), false);
    assert.equal(auth.adminKeyMatches(""), false);
    assert.ok(auth.adminKeyMatches(configured));
    delete process.env.SANTA_ADMIN_KEY;
    assert.equal(auth.adminKeyConfigured(), false);
    assert.equal(auth.adminKeyMatches(configured), false);
    assert.equal(auth.adminKeyMatches("wrong-host-key"), false);
    assert.equal(auth.adminKeyMatches(""), false);
    process.env.SANTA_ADMIN_KEY = "   ";
    assert.equal(auth.adminKeyConfigured(), false);
    assert.equal(auth.adminKeyMatches("wrong-host-key"), false);
    assert.equal(auth.adminKeyMatches(""), false);
    process.env.SANTA_ADMIN_KEY = "replaced-host-key";
    assert.ok(auth.adminKeyConfigured());
    assert.equal(auth.adminKeyMatches(configured), false);
    assert.ok(auth.adminKeyMatches("replaced-host-key"));
    process.env.SANTA_ADMIN_KEY = configured;

    const bucket = "test-bucket";
    for (let i = 0; i < 7; i++) assert.equal(await auth.noteAdminFailure(bucket), "bad");
    assert.equal(await auth.noteAdminFailure(bucket), "locked");
    assert.equal(await auth.adminAttemptState(bucket), "locked");
    await auth.clearAdminFailures(bucket);
    assert.equal(await auth.adminAttemptState(bucket), "ok");
  });
});
