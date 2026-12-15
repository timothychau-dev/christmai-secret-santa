import { Flash } from "@/components/flash";

export const dynamic = "force-dynamic";

export default async function EnterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams;

  return (
    <div className="narrow">
      <p className="kicker">Welcome back</p>
      <h1>Find your present</h1>
      <p className="lede">Use the exact name you joined with. If you were asked to set yourself apart, use that name.</p>
      <section className="card">
        <form className="stack" action="/api/enter" method="post">
          <Flash error={query.error} />
          <label className="field">
            <span>Your name</span>
            <input name="name" required maxLength={40} autoComplete="nickname" placeholder="Alex" />
          </label>
          <button className="button" type="submit">
            Show my match
          </button>
        </form>
        <p className="quiet" style={{ marginTop: 16 }}>
          New here? <a href="/join">Hang your story on the tree</a>.
        </p>
      </section>
    </div>
  );
}
