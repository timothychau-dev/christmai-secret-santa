"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/errors";

export function JoinForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [selfCount, setSelfCount] = useState(0);
  const [giftCount, setGiftCount] = useState(0);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        body,
        headers: { accept: "application/json" },
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        next?: string;
        error?: string;
        name?: string;
      } | null;
      if (res.ok && data?.next) {
        window.location.assign(data.next);
        return;
      }
      setError(errorMessage(data?.error, data?.name));
      setPending(false);
    } catch {
      setError("The lights flickered. Try once more.");
      setPending(false);
    }
  }

  return (
    <form className="stack" action="/api/join" method="post" onSubmit={onSubmit}>
      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}
      <label className="field">
        <span>The name people at the party know you by</span>
        <span className="hint">A first name is enough. If someone already claimed it, pick a name that sets you apart.</span>
        <input name="name" required maxLength={40} autoComplete="nickname" placeholder="Alex" />
      </label>
      <label className="field">
        <span>A story about you, or the kind of gift that would delight you</span>
        <span className="hint">A mood, a memory, a feeling. Don&apos;t name a product or say what you literally want.</span>
        <span className="hint" lang="zh-Hant">
          不要寫出你實際上想要的東西。
        </span>
        <textarea
          name="selfStory"
          required
          minLength={20}
          maxLength={2000}
          rows={5}
          placeholder="Rainy Sundays, a chair by the window, and something that makes the room feel warmer."
          onChange={(event) => setSelfCount(event.target.value.trim().length)}
        />
        <span className="count">{selfCount} / 2000</span>
      </label>
      <label className="field">
        <span>A story or hint about the gift you brought</span>
        <span className="hint">A scene, a clue, or why you chose it. Don&apos;t say what the gift is.</span>
        <span className="hint" lang="zh-Hant">
          不要寫出你帶來的禮物本身。
        </span>
        <textarea
          name="giftStory"
          required
          minLength={20}
          maxLength={2000}
          rows={5}
          placeholder="It began as a walk through a market just as the lights were coming on."
          onChange={(event) => setGiftCount(event.target.value.trim().length)}
        />
        <span className="count">{giftCount} / 2000</span>
      </label>
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Hanging it up…" : "Hang it on the tree"}
      </button>
    </form>
  );
}
