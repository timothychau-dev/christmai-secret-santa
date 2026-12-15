"use client";

import { useEffect, useState } from "react";

export function GuestLink() {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setUrl(new URL("/", window.location.href).href);
  }, []);

  return (
    <div className="link-row">
      <label className="field grow">
        <span>Link for guests</span>
        <input
          readOnly
          value={url || "The home page of this site"}
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <button
        className="button secondary slim"
        type="button"
        onClick={async () => {
          if (!url) return;
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
