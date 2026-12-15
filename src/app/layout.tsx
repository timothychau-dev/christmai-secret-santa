import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/fraunces/latin-600-italic.css";
import "@fontsource/fraunces/latin-700.css";
import "@fontsource/nunito/latin-400.css";
import "@fontsource/nunito/latin-600.css";
import "@fontsource/nunito/latin-700.css";
import { Holly } from "@/components/art";
import { GUEST_COOKIE, openGuest } from "@/lib/session";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ChristmAI",
  description: "A Christmas party Secret Santa that matches stories, not shopping lists.",
  applicationName: "ChristmAI",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0b241d",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const guest = await openGuest(jar.get(GUEST_COOKIE)?.value);

  return (
    <html lang="en">
      <body>
        <div className="wrap">
          <a className="skip" href="#content">
            Skip to content
          </a>
          <header className="top">
            <a className="brand" href="/">
              <Holly />
              ChristmAI
            </a>
            <nav className="nav" aria-label="Party">
              <a href="/join">Join</a>
              <a href={guest ? "/me" : "/enter"}>{guest ? "My match" : "Find me"}</a>
            </nav>
          </header>
          <div id="content">{children}</div>
          <footer className="foot">
            <p>One party, then the list can go. Stories stay with the people in the room.</p>
            <a href="/admin">Host</a>
          </footer>
        </div>
      </body>
    </html>
  );
}
