const MESSAGES: Record<string, string> = {
  "name-empty": "Add the name people at the party know you by.",
  "name-long": "That name is a bit long. Keep it to 40 characters.",
  "story-short": "Tell a little more — a sentence or two. And please don't name the gift itself.",
  "story-long": "That story is too long for the card. Keep it under 2,000 characters.",
  "unknown-name": "No one has joined with that name yet. Check the spelling, or join if you're new.",
  "draw-closed": "The draw is already done, so new names are closed. Ask the host if you still need to join.",
  "need-two": "At least two people need to join before there is anyone to match.",
  full: "The party list is full.",
  "admin-bad": "That key didn't open the workshop.",
  "admin-unset": "The host key isn't set on this server yet.",
  "admin-locked": "Too many tries. Wait a few minutes, then try the key again.",
  confirm: "Confirm that deletion in the form, then try again.",
  "not-admin": "The workshop is locked.",
  missing: "That entry is already gone.",
  blocked: "That request didn't come from this site.",
  error: "Something went wrong. Try again.",
};

export function errorMessage(code: string | undefined, name?: string): string {
  if (code === "name-taken") {
    const who = name?.trim() || "That name";
    return `${who} is already here. Choose a name that sets you apart, like a first name plus an initial.`;
  }
  if (!code) return MESSAGES.error;
  return MESSAGES[code] ?? MESSAGES.error;
}

export const NOTICES: Record<string, string> = {
  drew: "The gifts are matched. Guests can come back, enter their name, and unwrap only their own.",
  same: "Same matching again. These stories already have a clear best fit.",
  cleared: "The draw is cleared. Guests can join again, and no match is visible until you draw.",
  deleted: "That entry is gone.",
  "deleted-cleared": "That entry is gone, and the draw was cleared because the guest list changed.",
  wiped: "Every entry has been removed.",
  "givers-on": "Guests can now see the name of the person who brought the gift matched to them.",
  "givers-off": "Guests only see the gift story. Who brought it stays in this room.",
};
