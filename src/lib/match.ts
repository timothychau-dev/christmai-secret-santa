// Local story matching. No network and no paid model: shared words, a small
// theme list, and character pairs for Chinese. The assignment is the best
// derangement — nobody receives the gift they brought.

const STOP = new Set(
  `a an the and or of to for in on with my i me we our that this it is are was were be been being about from as at by their they them would could should who what when where your you so if but not just very really into over out up down than then also have has had do does did its im ive ill dont cant wont am too own story stories gift gifts present presents want wanted love like enjoy thing things something someone people time day days one little please name brought bring brings`.split(
    " ",
  ),
);

const THEMES: { id: string; label: string; words: string[] }[] = [
  { id: "books", label: "books and reading", words: ["book", "read", "novel", "library", "page", "poem", "poetry", "literature"] },
  { id: "cozy", label: "warm and cozy", words: ["cozy", "cosy", "warm", "warmth", "blanket", "fireplace", "fire", "hearth", "knit", "candle", "soft", "snug", "comfort", "wool"] },
  { id: "tea", label: "tea and coffee", words: ["tea", "coffee", "mug", "cup", "brew", "steam"] },
  { id: "adventure", label: "adventure", words: ["adventure", "travel", "journey", "explore", "hike", "outdoor", "wander", "map", "road", "trip"] },
  { id: "music", label: "music", words: ["music", "song", "melody", "vinyl", "guitar", "piano", "listen", "concert", "record"] },
  { id: "kitchen", label: "cooking", words: ["cook", "bake", "kitchen", "recipe", "spice", "food", "feast", "chocolate", "sweet", "cake"] },
  { id: "garden", label: "gardens", words: ["garden", "plant", "flower", "grow", "bloom", "herb", "seed"] },
  { id: "art", label: "making and colour", words: ["art", "paint", "draw", "creative", "craft", "colour", "color", "sketch", "make"] },
  { id: "play", label: "play", words: ["game", "play", "puzzle", "board", "playful"] },
  { id: "winter", label: "winter", words: ["snow", "winter", "ski", "frost", "ice"] },
  { id: "sea", label: "the sea", words: ["sea", "ocean", "beach", "wave", "sail", "harbour", "harbor"] },
  { id: "sky", label: "night sky", words: ["star", "night", "moon", "sky", "astronomy", "cosmos"] },
  { id: "laugh", label: "laughter", words: ["laugh", "funny", "humor", "humour", "joke", "silly", "wit"] },
  { id: "calm", label: "quiet", words: ["calm", "peace", "quiet", "slow", "still", "rest"] },
  { id: "shine", label: "sparkle", words: ["gold", "sparkle", "shine", "bright", "glitter", "jewel"] },
  { id: "woods", label: "woods", words: ["wood", "forest", "tree", "pine", "wild"] },
  { id: "home", label: "home", words: ["home", "family", "together", "gather"] },
  { id: "letters", label: "letters", words: ["write", "letter", "pen", "journal", "handwritten", "note"] },
  { id: "film", label: "film", words: ["film", "movie", "cinema", "screen"] },
  { id: "memory", label: "memory", words: ["memory", "nostalgia", "childhood", "remember"] },
];

const THEME_OF = new Map<string, string>();
const THEME_LABEL = new Map<string, string>();
for (const theme of THEMES) {
  THEME_LABEL.set(theme.id, theme.label);
  for (const word of theme.words) THEME_OF.set(word, theme.id);
}

function stemWord(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  return w;
}

function canonical(word: string): string {
  const stemmed = stemWord(word);
  if (THEME_OF.has(stemmed)) return stemmed;
  if (THEME_OF.has(word)) return word;
  if (word.endsWith("d") && THEME_OF.has(word.slice(0, -1))) return word.slice(0, -1);
  if (stemmed.endsWith("e") && THEME_OF.has(stemmed.slice(0, -1))) return stemmed.slice(0, -1);
  return stemmed;
}

function rawTokens(text: string): string[] {
  const lower = text.toLowerCase().normalize("NFKC");
  const words = lower.match(/[a-z0-9]+/g) ?? [];
  const out: string[] = [];
  for (const word of words) {
    const token = canonical(word);
    if (token.length < 2 || STOP.has(token) || STOP.has(word)) continue;
    out.push(token);
  }
  const han = [...lower].filter((ch) => /\p{Script=Han}/u.test(ch));
  for (let i = 0; i < han.length - 1; i++) out.push(han[i] + han[i + 1]);
  if (han.length > 0 && han.length < 4) {
    for (const ch of han) out.push(ch);
  }
  return out;
}

function features(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  const themes = new Set<string>();
  for (const token of rawTokens(text)) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
    const theme = THEME_OF.get(token);
    if (theme) themes.add(theme);
  }
  for (const theme of themes) counts.set(`theme:${theme}`, (counts.get(`theme:${theme}`) ?? 0) + 2);
  return counts;
}

function idfFor(docs: Map<string, number>[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const doc of docs) {
    for (const key of doc.keys()) df.set(key, (df.get(key) ?? 0) + 1);
  }
  const n = docs.length;
  const idf = new Map<string, number>();
  for (const [key, count] of df) idf.set(key, Math.log((n + 1) / (count + 1)) + 1);
  return idf;
}

function cosine(a: Map<string, number>, b: Map<string, number>, idf: Map<string, number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const [key, value] of a) {
    const weight = (idf.get(key) ?? 1) * value;
    na += weight * weight;
  }
  for (const [key, value] of b) {
    const weight = (idf.get(key) ?? 1) * value;
    nb += weight * weight;
  }
  const smaller = a.size < b.size ? a : b;
  const other = smaller === a ? b : a;
  for (const [key, value] of smaller) {
    const opposite = other.get(key);
    if (opposite == null) continue;
    const weight = idf.get(key) ?? 1;
    dot += value * weight * opposite * weight;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function explainMatch(selfStory: string, giftStory: string): string[] {
  const left = rawTokens(selfStory);
  const right = new Set(rawTokens(giftStory));
  const themes = new Set<string>();
  const words: string[] = [];
  let hanShared = false;
  for (const token of left) {
    if (!right.has(token)) continue;
    if (/^\p{Script=Han}{2}$/u.test(token)) {
      hanShared = true;
      continue;
    }
    const theme = THEME_OF.get(token);
    if (theme) themes.add(THEME_LABEL.get(theme) ?? theme);
    else if (!token.startsWith("theme:") && words.length < 4) words.push(token);
  }
  const labels = [...themes];
  if (hanShared) labels.unshift("shared phrases");
  return [...labels, ...words].slice(0, 6);
}

export type StoryPerson = { id: string; selfStory: string; giftStory: string };

export type StoryMatch = {
  recipientId: string;
  giftGuestId: string;
  score: number;
  shared: string[];
};

const FORBIDDEN = 1_000_000_000_000;

/** Minimum-cost assignment. cost[row][col]. Returns the column chosen for each row. */
export function minCostAssignment(cost: number[][]): number[] {
  const n = cost.length;
  if (n === 0) return [];
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  const p = new Array<number>(n + 1).fill(0);
  const way = new Array<number>(n + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(n + 1).fill(Number.POSITIVE_INFINITY);
    const used = new Array<boolean>(n + 1).fill(false);
    let guard = 0;
    do {
      if (++guard > n + 2) throw new Error("assignment-failed");
      used[j0] = true;
      const i0 = p[j0];
      let delta = Number.POSITIVE_INFINITY;
      let j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  const colForRow = new Array<number>(n).fill(-1);
  for (let j = 1; j <= n; j++) {
    if (p[j] > 0) colForRow[p[j] - 1] = j - 1;
  }
  return colForRow;
}

function clamp01(n: number): number {
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function jitter(seed: number, i: number, j: number): number {
  if (seed === 0) return 0;
  let x = Math.imul(seed + 1, 1000) + Math.imul(i + 1, 97) + Math.imul(j + 1, 13);
  x = Math.imul(x ^ (x >>> 16), 2246822519);
  x = x ^ (x >>> 13);
  const unit = (x >>> 0) / 4294967296;
  return (unit - 0.5) * 0.24;
}

export function similarityMatrix(people: StoryPerson[]): number[][] {
  const self = people.map((person) => features(person.selfStory));
  const gift = people.map((person) => features(person.giftStory));
  const idf = idfFor([...self, ...gift]);
  return self.map((row) => gift.map((column) => cosine(row, column, idf)));
}

export function matchStories(people: StoryPerson[], jitterSeed = 0): StoryMatch[] {
  const n = people.length;
  if (n < 2) throw new Error("need-two");
  const sim = similarityMatrix(people);
  const cost = sim.map((row, i) =>
    row.map((score, j) => {
      if (i === j) return FORBIDDEN;
      return Math.round((1 - clamp01(score + jitter(jitterSeed, i, j))) * 1_000_000);
    }),
  );
  const cols = minCostAssignment(cost);
  const result = cols.map((j, i) => ({
    recipientId: people[i].id,
    giftGuestId: people[j].id,
    score: sim[i][j],
    shared: explainMatch(people[i].selfStory, people[j].giftStory),
  }));
  if (result.some((row) => row.recipientId === row.giftGuestId)) throw new Error("self-match");
  if (new Set(result.map((row) => row.giftGuestId)).size !== n) throw new Error("duplicate-gift");
  return result;
}

export function matchTone(score: number): string {
  if (score >= 0.28) return "a close match";
  if (score >= 0.12) return "a loose match";
  return "a gentle guess";
}

export function lowConfidence(scores: number[]): boolean {
  if (scores.length === 0) return false;
  const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  return mean < 0.12;
}
