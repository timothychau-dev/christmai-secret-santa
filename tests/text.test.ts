import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanName, cleanStory, csvCell } from "../src/lib/text.ts";

test("names collapse case and space", () => {
  const a = cleanName("  Sam   K ");
  const b = cleanName("sam k");
  assert.equal("error" in a, false);
  assert.equal("error" in b, false);
  if ("error" in a || "error" in b) return;
  assert.equal(a.display, "Sam K");
  assert.equal(a.key, b.key);
});

test("empty and huge names are refused", () => {
  assert.deepEqual(cleanName("   "), { error: "name-empty" });
  assert.deepEqual(cleanName("!!!"), { error: "name-empty" });
  assert.deepEqual(cleanName("A".repeat(41)), { error: "name-long" });
});

test("stories need a real hint", () => {
  assert.deepEqual(cleanStory("too short"), { error: "story-short" });
  const ok = cleanStory("A quiet evening with rain on the window.");
  assert.equal("text" in ok, true);
});

test("csv cells cannot start a formula", () => {
  assert.equal(csvCell("=cmd"), "'=cmd");
  assert.equal(csvCell('she said "hello"'), '"she said ""hello"""');
  assert.equal(csvCell('=HYPERLINK("http://example")'), `"'=HYPERLINK(""http://example"")"`);
});
