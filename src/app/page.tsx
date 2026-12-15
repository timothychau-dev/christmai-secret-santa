import { Tree } from "@/components/art";
import { loadHome } from "@/lib/party";
import { cookies } from "next/headers";
import { GUEST_COOKIE, openGuest } from "@/lib/session";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [home, jar] = await Promise.all([loadHome(), cookies()]);
  const guestId = await openGuest(jar.get(GUEST_COOKIE)?.value);
  let guestName: string | null = null;
  if (guestId) {
    const rows = await sql<{ display_name: string }>("select display_name from guests where id = $1", [guestId]);
    guestName = rows[0]?.display_name ?? null;
  }

  return (
    <div className="narrow">
      <p className="kicker">A Christmas parlor game</p>
      <h1>
        Bring a story.
        <br />
        Leave with a surprise.
      </h1>
      <p className="lede">
        Everyone brings a wrapped gift and two short stories. The host matches each gift to the person it fits. You come
        back, say your name, and unwrap only yours.
      </p>
      <section className="card">
        <div className="hero-row">
          <div>
            <h2>{home.count === 0 ? "The tree is waiting" : `${home.count} ${home.count === 1 ? "story is" : "stories are"} under the tree`}</h2>
            <p className="quiet">
              {home.drawn
                ? "The draw is done. Find your name and unwrap your match."
                : "Names are listed so two people don't claim the same one. Stories stay hidden."}
            </p>
          </div>
          <Tree />
        </div>
        {home.names.length > 0 ? (
          <ul className="pills" aria-label="Who has joined">
            {home.names.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        ) : (
          <p>Be the first to hang a story on the tree.</p>
        )}
        <div className="pair" style={{ marginTop: 18 }}>
          {home.drawn ? null : (
            <a className="button" href="/join">
              I brought a gift
            </a>
          )}
          <a className="button secondary" href={guestName ? "/me" : "/enter"}>
            {guestName ? `Back to ${guestName}` : "I already joined"}
          </a>
        </div>
        <ul className="rules">
          <li>Write about a feeling, not a product, and don&apos;t name the gift you brought.</li>
          <li>If your first name is taken, you&apos;ll be asked for one that sets you apart.</li>
          <li>Until the host draws, there is no match to reveal.</li>
        </ul>
      </section>
    </div>
  );
}
