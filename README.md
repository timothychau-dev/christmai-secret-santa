# ChristmAI

A one-party Secret Santa. Guests leave a name, a story about themselves, and a hint about the gift they brought. The host draws a match. Each person comes back and unwraps only their own.

Matching stays in the app. It compares words, a short list of themes, and Chinese character pairs. It does not call a paid AI API. Nobody receives their own gift. Each gift goes to one person.

## Host key

The workshop at `/admin` checks the `SANTA_ADMIN_KEY` environment variable on the server. Nothing in this repo is a real key. When that variable is missing, the workshop stays shut.

## Data

Published copies use the Postgres database declared in `cursor-app.json`. On a machine without `DATABASE_URL`, the app uses a local PGlite database in `.pglite/`.

```bash
npm install
SANTA_ADMIN_KEY=... npm run dev
```

## Limits

- A guest's name is their login. Anyone who knows the name can open that person's match.
- Two people cannot share a name. The second person is asked for a distinguishing one.
- At least two people are required to draw.
- New names are closed while a draw is active. Deleting an entry clears the draw.
- Guests see who brought their gift only if the host turns that on.
- The party list holds at most 80 people.
