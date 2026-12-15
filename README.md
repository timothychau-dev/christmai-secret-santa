# ChristmAI

A one-party Secret Santa. Guests leave a name, a story about themselves, and a hint about the gift they brought. The host draws a match. Each person comes back and unwraps only their own.

Matching stays in the app. It compares words, a short list of themes, and Chinese character pairs. It does not call a paid AI API. Nobody receives their own gift. Each gift goes to one person.

## Host key

The workshop at `/admin` checks the `SANTA_ADMIN_KEY` environment variable on the server. Nothing in this repo is a real key. When that variable is missing, the workshop stays shut. On Bonto, set `SANTA_ADMIN_KEY` in the app's environment settings.

## Data

When `DATABASE_URL` is set, the app uses that Postgres database, and `npm run build` applies `migrations/` to it.

Without `DATABASE_URL`, the app uses a local PGlite database in `.pglite/` (or the directory in `PGLITE_DATA_DIR`). That directory is gitignored. Production writes there too, so a process restart keeps the party. The server creates the schema when it starts, because the build migration does nothing without `DATABASE_URL`.

## Run

```bash
npm install
SANTA_ADMIN_KEY=... npm run dev
```

Bonto builds this app and starts `node .next/standalone/server.js`. It injects `PORT`. The build copies `.next/static` next to that server so CSS and JavaScript load. This app has no `public/` folder. The start script sets `HOSTNAME=0.0.0.0` so the server still accepts connections when the container sets `HOSTNAME`.

```bash
npm run build
SANTA_ADMIN_KEY=... npm start
```

## Limits

- A guest's name is their login. Anyone who knows the name can open that person's match.
- Two people cannot share a name. The second person is asked for a distinguishing one.
- At least two people are required to draw.
- New names are closed while a draw is active. Deleting an entry clears the draw.
- Guests see who brought their gift only if the host turns that on.
- The party list holds at most 80 people.
