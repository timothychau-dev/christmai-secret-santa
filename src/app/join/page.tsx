import { Flash } from "@/components/flash";
import { JoinForm } from "@/components/join-form";
import { loadHome } from "@/lib/party";

export const dynamic = "force-dynamic";

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; name?: string }>;
}) {
  const query = await searchParams;
  const home = await loadHome();

  return (
    <div className="narrow">
      <p className="kicker">Under the tree</p>
      <h1>Leave two stories</h1>
      <p className="lede">One about you. One about the gift you brought, without saying what it is.</p>
      <section className="card">
        {home.drawn ? (
          <>
            <h2>The list is closed</h2>
            <p>
              The draw is already done, so new names can&apos;t join. If you still need a place, ask the host to clear
              the draw.
            </p>
            <a className="button" href="/enter">
              I already joined
            </a>
          </>
        ) : (
          <>
            <Flash error={query.error} name={query.name} />
            <JoinForm />
          </>
        )}
      </section>
    </div>
  );
}
