import { GuestLink } from "@/components/guest-link";
import { Flash } from "@/components/flash";
import { adminKeyConfigured } from "@/lib/admin-auth";
import { matchTone } from "@/lib/match";
import { loadAdmin } from "@/lib/party";
import { ADMIN_COOKIE, adminSessionValid } from "@/lib/session";
import { formatWhen } from "@/lib/text";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const jar = await cookies();
  const unlocked = await adminSessionValid(jar.get(ADMIN_COOKIE)?.value);

  if (!unlocked) {
    return (
      <div className="narrow">
        <p className="kicker">Host only</p>
        <h1>The workshop</h1>
        <p className="lede">Guests never need a key. This room is only for the person running the draw.</p>
        <section className="card">
          {!adminKeyConfigured() ? (
            <p className="alert" role="alert">
              The host key isn&apos;t set on this server yet.
            </p>
          ) : null}
          <form className="stack" action="/api/admin/login" method="post">
            <Flash error={query.error} />
            <label className="field">
              <span>Host key</span>
              <input name="key" type="password" autoComplete="current-password" required spellCheck={false} />
            </label>
            <button className="button" type="submit">
              Unlock
            </button>
          </form>
        </section>
      </div>
    );
  }

  const admin = await loadAdmin();
  const drawn = admin.drawnAt != null;

  return (
    <div>
      <p className="kicker">Host only</p>
      <h1>The workshop</h1>
      <p className="lede">
        {drawn
          ? `Drawn ${formatWhen(admin.drawnAt)}. Guests can open their own match and nothing else.`
          : "No draw yet. Guests who come back only see that the matching hasn't happened."}
      </p>
      <section className="card stack">
        <Flash error={query.error} notice={query.notice} />
        <GuestLink />
        <p className="quiet">
          Draw matches each gift&apos;s story to the person it fits best. Nobody receives their own gift. Each gift goes
          to one person, and each person receives one gift. Matching uses shared words and themes inside this app. It
          does not call an outside service.
        </p>
        {admin.lowConfidence && drawn ? (
          <p className="notice">
            These stories don&apos;t overlap much, so this round is a gentle guess. Redraw if you want another
            arrangement.
          </p>
        ) : null}
        <div className="actions">
          {drawn ? (
            <form action="/api/admin/draw" method="post" className="stack">
              <input type="hidden" name="redraw" value="1" />
              <label className="check">
                <input type="checkbox" name="sure" value="yes" required />
                <span>Replace the current matching. Anyone who already unwrapped will see the new story.</span>
              </label>
              <button className="button" type="submit">
                Redraw
              </button>
            </form>
          ) : (
            <form action="/api/admin/draw" method="post">
              <button className="button" type="submit" disabled={admin.guests.length < 2}>
                {admin.guests.length < 2 ? "Need at least two people" : "Draw the match"}
              </button>
            </form>
          )}
          {drawn ? (
            <form action="/api/admin/clear-draw" method="post" className="stack">
              <label className="check">
                <input type="checkbox" name="sure" value="yes" required />
                <span>Clear the draw and let new people join again.</span>
              </label>
              <button className="button secondary" type="submit">
                Clear the draw
              </button>
            </form>
          ) : null}
          <form action="/api/admin/reveal-givers" method="post">
            <input type="hidden" name="enabled" value={admin.revealGivers ? "0" : "1"} />
            <button className="button secondary" type="submit">
              {admin.revealGivers ? "Hide who brought each gift" : "Let guests see who brought their gift"}
            </button>
          </form>
          <a className="button secondary" href="/api/admin/export">
            Download CSV
          </a>
          <form action="/api/admin/logout" method="post">
            <button className="button secondary" type="submit">
              Lock the workshop
            </button>
          </form>
        </div>
        <p className="quiet">
          {admin.revealGivers
            ? "Guests currently see the name of the person who brought the gift matched to them."
            : "Guests currently see the gift story only. Names of who brought what stay in this room."}
        </p>
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <h2>{admin.guests.length === 0 ? "No entries yet" : `${admin.guests.length} entries`}</h2>
        {admin.guests.length === 0 ? <p className="quiet">Share the guest link and wait for stories.</p> : null}
        {admin.guests.map((guest) => (
          <article className="guest-card" key={guest.id}>
            <h3>{guest.displayName}</h3>
            <p className="meta">Joined {formatWhen(guest.createdAt)}</p>
            <p className="meta">About them</p>
            <p className="story">{guest.selfStory}</p>
            <p className="meta">Hint about the gift they brought</p>
            <p className="story">{guest.giftStory}</p>
            {guest.receivesStory ? (
              <>
                <p className="meta">
                  Receives {guest.receivesFrom}&apos;s gift
                  {guest.score != null ? ` · ${matchTone(guest.score)}` : ""}
                </p>
                <p className="story">{guest.receivesStory}</p>
                {guest.shared.length > 0 ? (
                  <ul className="chips" aria-label="Why this matched">
                    {guest.shared.map((chip) => (
                      <li key={chip}>{chip}</li>
                    ))}
                  </ul>
                ) : null}
                {guest.giftGoesTo ? <p className="meta">The gift they brought goes to {guest.giftGoesTo}.</p> : null}
              </>
            ) : null}
            <form action="/api/admin/delete-guest" method="post" className="stack" style={{ marginTop: 12 }}>
              <input type="hidden" name="id" value={guest.id} />
              <label className="check">
                <input type="checkbox" name="sure" value="yes" required />
                <span>Remove {guest.displayName}{drawn ? " and clear the draw" : ""}</span>
              </label>
              <button className="button danger" type="submit">
                Delete this entry
              </button>
            </form>
          </article>
        ))}
        {admin.guests.length > 0 ? (
          <>
            <hr className="rule" />
            <form action="/api/admin/delete-all" method="post" className="stack">
              <label className="field">
                <span>Delete every entry</span>
                <span className="hint">Type DELETE to remove the whole list and the draw.</span>
                <input name="confirm" autoComplete="off" placeholder="DELETE" />
              </label>
              <button className="button danger" type="submit">
                Delete all entries
              </button>
            </form>
          </>
        ) : null}
      </section>
    </div>
  );
}
