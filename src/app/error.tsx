"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="narrow">
      <section className="card">
        <h2>The lights flickered</h2>
        <p>Something went wrong on this page. The party list is still there.</p>
        <button className="button" type="button" onClick={() => reset()}>
          Try again
        </button>
      </section>
    </div>
  );
}
