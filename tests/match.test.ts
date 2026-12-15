import assert from "node:assert/strict";
import { test } from "node:test";
import { matchStories, minCostAssignment, similarityMatrix, type StoryPerson } from "../src/lib/match.ts";

function bruteMin(cost: number[][]): number {
  const n = cost.length;
  let best = Number.POSITIVE_INFINITY;
  const used = Array(n).fill(false);
  function walk(row: number, sum: number) {
    if (row === n) {
      if (sum < best) best = sum;
      return;
    }
    for (let col = 0; col < n; col++) {
      if (used[col]) continue;
      used[col] = true;
      walk(row + 1, sum + cost[row][col]);
      used[col] = false;
    }
  }
  walk(0, 0);
  return best;
}

function assignmentCost(cost: number[][], cols: number[]): number {
  return cols.reduce((sum, col, row) => sum + cost[row][col], 0);
}

test("hungarian matches brute force on random matrices", () => {
  for (let trial = 0; trial < 25; trial++) {
    const n = 2 + (trial % 4);
    const cost = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.floor(Math.random() * 40)));
    const cols = minCostAssignment(cost);
    assert.equal(new Set(cols).size, n);
    assert.equal(assignmentCost(cost, cols), bruteMin(cost));
  }
});

test("related stories outrank unrelated ones", () => {
  const people: StoryPerson[] = [
    {
      id: "ada",
      selfStory: "Rainy evenings, novels by the fireplace, and a mug of tea.",
      giftStory: "Wind, salt water, sails, and an island on the horizon.",
    },
    {
      id: "bo",
      selfStory: "The sea, sailing, waves, and a small boat heading for an island.",
      giftStory: "A quiet night, a book, a fireplace, and tea left to cool.",
    },
  ];
  const sim = similarityMatrix(people);
  assert.ok(sim[0][1] > sim[0][0], `ada should prefer bo's gift (${sim[0][1]} > ${sim[0][0]})`);
  assert.ok(sim[1][0] > sim[1][1], `bo should prefer ada's gift (${sim[1][0]} > ${sim[1][1]})`);
});

test("chinese stories match on shared phrases", () => {
  const people: StoryPerson[] = [
    {
      id: "a",
      selfStory: "我喜歡下雨的下午，坐在窗邊看書，手裡捧著一杯熱茶。",
      giftStory: "海上的風浪很大，小船追著遠方的島嶼航行。",
    },
    {
      id: "b",
      selfStory: "我想念海上的風、浪和一座安靜的島嶼。",
      giftStory: "窗邊下着雨，書頁和熱茶陪着一個慢慢的晚上。",
    },
  ];
  const sim = similarityMatrix(people);
  assert.ok(sim[0][1] > sim[0][0]);
  const matched = matchStories(people, 0);
  assert.equal(matched[0].giftGuestId, "b");
  assert.equal(matched[1].giftGuestId, "a");
});

test("nobody is assigned their own gift", () => {
  const people: StoryPerson[] = [
    { id: "a", selfStory: "ocean waves sailing boats and distant islands", giftStory: "ocean waves sailing boats and distant islands" },
    { id: "b", selfStory: "garden flowers herbs blooms and soil", giftStory: "garden flowers herbs blooms and soil" },
    { id: "c", selfStory: "piano songs melody and a quiet concert", giftStory: "piano songs melody and a quiet concert" },
  ];
  for (const seed of [0, 3, 9, 21]) {
    const matched = matchStories(people, seed);
    assert.equal(new Set(matched.map((row) => row.giftGuestId)).size, 3);
    for (const row of matched) assert.notEqual(row.recipientId, row.giftGuestId);
  }
});

test("a clear theme cycle is chosen", () => {
  const people: StoryPerson[] = [
    {
      id: "ada",
      selfStory: "I spend rainy evenings with novels, a fireplace, and tea.",
      giftStory: "Wind, salt water, sails, and an island on the horizon.",
    },
    {
      id: "bo",
      selfStory: "Give me the sea: sailing, waves, and a boat heading for an island.",
      giftStory: "Flower beds, herbs, and the smell of a garden after rain.",
    },
    {
      id: "cy",
      selfStory: "Weekends in the garden with flowers, herbs, and things that grow.",
      giftStory: "A quiet night, a book, a fireplace, and tea going cold.",
    },
  ];
  const matched = Object.fromEntries(matchStories(people, 0).map((row) => [row.recipientId, row.giftGuestId]));
  assert.equal(matched.ada, "cy");
  assert.equal(matched.bo, "ada");
  assert.equal(matched.cy, "bo");
});
