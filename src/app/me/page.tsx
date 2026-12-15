import { Present } from "@/components/art";
import { loadMe } from "@/lib/party";
import { GUEST_COOKIE, openGuest } from "@/lib/session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const jar = await cookies();
  const id = await openGuest(jar.get(GUEST_COOKIE)?.value);
  if (!id) redirect("/enter");
  const me = await loadMe(id);

  if (me.kind === "gone") {
    return (
      <div className="narrow">
        <section className="card">
          <h2>That name has left the party</h2>
          <p>The host removed this entry. You can join again if the draw is still open.</p>
          <form action="/api/leave" method="post">
            <button className="button" type="submit">
              Start over
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="narrow">
      {me.kind === "waiting" ? (
        <>
          <p className="kicker">Not yet</p>
          <h1>The draw hasn&apos;t happened yet</h1>
          <section className="card">
            <h2>{me.name}, you&apos;re on the list</h2>
            <p>
              When the host matches the gifts, come back to this page and unwrap only yours. Nothing is assigned to you
              until then.
            </p>
            <a className="button" href="/me">
              Check again
            </a>
            <OwnStories name={me.name} selfStory={me.selfStory} giftStory={me.giftStory} />
          </section>
        </>
      ) : (
        <>
          <p className="kicker">{me.name}</p>
          <h1>This one has your name on it</h1>
          <section className="card unwrap">
            <input id="unwrap" className="unwrap-check" type="checkbox" />
            <div className="stage">
              <label className="present" htmlFor="unwrap">
                <Present />
                <span className="tap">Tap the present</span>
              </label>
            </div>
            <article className="match">
              <p className="eyebrow">Follow this story to your gift</p>
              <h2>Look for the present these words describe</h2>
              <p className="story">{me.matchedStory}</p>
              {me.broughtBy ? (
                <p className="by">Brought by {me.broughtBy}.</p>
              ) : (
                <p className="by">Who brought it stays with the host.</p>
              )}
              <p className="quiet">This page shows your match only. It doesn&apos;t show anyone else&apos;s.</p>
            </article>
            <OwnStories name={me.name} selfStory={me.selfStory} giftStory={me.giftStory} />
          </section>
        </>
      )}
      <form action="/api/leave" method="post" style={{ marginTop: 14 }}>
        <button className="button ghost" type="submit">
          Not {me.name}? Sign out
        </button>
      </form>
    </div>
  );
}

function OwnStories({ name, selfStory, giftStory }: { name: string; selfStory: string; giftStory: string }) {
  return (
    <details className="own">
      <summary>What {name} wrote</summary>
      <h3>About you</h3>
      <p className="story">{selfStory}</p>
      <h3>The hint you left about the gift you brought</h3>
      <p className="story">{giftStory}</p>
    </details>
  );
}
