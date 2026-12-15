const NAME_MAX = 40;
const STORY_MIN = 20;
const STORY_MAX = 2000;

export type NameResult = { display: string; key: string } | { error: "name-empty" | "name-long" };
export type StoryResult = { text: string } | { error: "story-short" | "story-long" };

export function cleanName(input: string): NameResult {
  const display = input.replace(/[\u0000-\u001F\u007F]/g, "").trim().replace(/\s+/g, " ");
  if (!display || !/[\p{L}\p{N}]/u.test(display)) return { error: "name-empty" };
  if ([...display].length > NAME_MAX) return { error: "name-long" };
  return { display, key: display.toLocaleLowerCase("en-US") };
}

export function cleanStory(input: string): StoryResult {
  const text = input.replace(/\0/g, "").replace(/\r\n/g, "\n").trim();
  if ([...text].length < STORY_MIN) return { error: "story-short" };
  if ([...text].length > STORY_MAX) return { error: "story-long" };
  return { text };
}

export function csvCell(value: string): string {
  let cell = value.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (/^[=+\-@\t]/.test(cell)) cell = `'${cell}`;
  if (/[",\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function formatWhen(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Hong_Kong",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function asIso(value: unknown): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function asFlag(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

export function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}
