# Krikbuzz Live

A mobile-first live cricket match centre: sequenced ball-by-ball updates, fan predictions, a real-time chat, and a match assistant grounded in the saved scorecard.

## What works

- **Live match centre:** scoreboard, legal-ball overs and run rate, ball feed, persistent demo delivery simulator, and WebSocket fan-out with ordered replay from `since`.
- **Accounts and roles:** email/password signup and login, bcrypt password hashes, bearer JWTs, and server-enforced admin-only simulation.
- **Predictions:** one pick per user per over, locked on the first delivery, scored at the end of the over (10 exact / 3 adjacent / 0 otherwise), with a live leaderboard.
- **Fan chat:** persisted, recent-message history, authenticated posting, 5 messages per user per 10 seconds, and moderation before a message is stored or broadcast.
- **Ask the match:** answers supported score and top-scorer questions from stored match data; unsupported questions are declined. Generated answers are checked against known match entities and numbers, with a deterministic verified answer as fallback.
- **AI commentary:** commentary generation runs after the ball has been persisted and broadcast, so an LLM request does not block the live feed. A factual local line is used if AI is not configured or times out.
- **Admin console:** submit a delivery to the `demo` match at `/admin`.

Chat uses Gemini moderation when `GOOGLE_AI_API_KEY` is configured. If the provider is unavailable or times out, a deterministic fallback blocks clear targeted abuse, threats, sexual harassment, and group-directed hate while allowing ordinary cricket discussion. Rejected content is never persisted or broadcast.

## Requirements

- Node.js 20.19 or newer and npm
- PostgreSQL 14 or newer
- A Google Gemini API key for AI moderation and generated commentary/answers (chat moderation, commentary, and supported Q&A have local fallbacks)

## Local setup

From the project root:

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL connection string. Generate a unique `JWT_SECRET` of at least 32 characters. Keep `.env` private; never commit or share it.
2. Optionally set `GOOGLE_AI_API_KEY` for Gemini chat moderation and generated commentary. To create an admin login, also set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 16 characters).
3. Install dependencies and initialize the database:

   ```bash
   npm install
   npm run db:generate --workspace=@krikbuzz/server
   npm run db:migrate --workspace=@krikbuzz/server
   npm run db:seed --workspace=@krikbuzz/server
   ```

4. Start the API and web app in separate terminals:

   ```bash
   npm run dev:server
   npm run dev
   ```

   The web app is at `http://localhost:3000`; the API listens on `http://localhost:4000`. Set `NEXT_PUBLIC_API_URL` if the API is hosted elsewhere. The WebSocket URL is derived from that value.

Seeding creates (or preserves) the `demo` live match and optionally provisions an admin. The API starts a demo delivery every 2.5 seconds by default. Set `SIMULATOR_ENABLED=false` to disable it for a server process.

There are no committed demo credentials. Create a fan account at `/signup`; the admin account is created from the private `ADMIN_EMAIL` and `ADMIN_PASSWORD` values during seeding.

## Render deployment

The root `render.yaml` defines separate free web services for the API and Next.js app in Singapore. The API service applies Prisma migrations and seeds the demo match during its build; the frontend gets the API hostname from the Blueprint and uses HTTPS/WSS.

1. Push this repository, including `render.yaml`, to GitHub and create a Blueprint in Render using that repository.
2. Set the prompted secret values: `DATABASE_URL`, `GOOGLE_AI_API_KEY`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. Use the rotated database password, and use an admin password of at least 16 characters. Render generates `JWT_SECRET`.
3. Deploy both services. The API health check is `/api/health`; the web service URL is the public app link. Render free services sleep after 15 minutes without inbound traffic, and the workspace's free instance-hour allowance is shared across services. The simulator pauses while the API is asleep, and the first request can be delayed by a cold start. This does not guarantee an always-live match; switch both services to an always-on paid plan if that becomes acceptable.

Do not commit `.env` or paste secret values into source control. Chat moderation remains available without Gemini through the deterministic fallback policy.

## API contract

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | Create a fan account |
| `POST` | `/api/auth/login` | Public | Issue a bearer token |
| `GET` | `/api/matches` | Public | List match scorecards |
| `GET` | `/api/matches/:id` | Public | Read one scorecard |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Read later balls in sequence order |
| `GET` | `/api/matches/:id/leaderboard` | Public | Read prediction standings |
| `POST` | `/api/matches/:id/predictions` | Fan | Submit `{ "innings": 1, "over": 1, "bucket": "0-5" }` |
| `GET`, `POST` | `/api/matches/:id/chat` | Public, fan | Read recent approved chat / post a moderated message |
| `POST` | `/api/matches/:id/ask` | Public | Ask `{ "question": "Who is the top scorer?" }` |
| `POST` | `/api/matches/:id/simulate` | Admin | Record a delivery |
| WebSocket | `/ws?matchId=demo&since=<seq>` | Public | Replay missed balls, then deliver live sequenced ball events |

Auth-protected routes use `Authorization: Bearer <token>`. Signup cannot assign a role. Prediction `bucket` is one of `"0-5"`, `"6-10"`, or `"11+"`; the required over field is `over`.

## Validation

Run the API unit/contract tests with `npm test`. Run `npm run build` for both web and API production builds. The 50-client timing test is opt-in and needs a running API, migrated database, seeded demo match, and admin token:

```powershell
$env:WS_LOAD_TEST = "1"
$env:WS_LOAD_URL = "ws://localhost:4000"
$env:WS_LOAD_ADMIN_TOKEN = "<admin JWT>"
npm test
```

The load test sends one simulated ball and checks that all 50 connected clients receive it within one second. A test is not considered a deployment/load-test result until run against a live configured database.

### Latest local test log

- `npm run build` — passed (web and API).
- `npm test` — 14 passed with the opt-in load test enabled.
- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `db:generate`, `db:migrate`, and `db:seed` — passed against the supplied PostgreSQL database; the `demo` match was verified as `LIVE`.
- API smoke check — `/api/health` returned `ok`; admin login succeeded; the demo simulator advanced the ball sequence during a 4-second check.
- 50-client WebSocket load test — passed locally; all clients received a simulated ball in about 410 ms. The isolated test match was removed afterward.
- Prediction end-to-end check — duplicate pick returned `409`, exact prediction scored 10 points, and a pick after the over started returned `409`; temporary match was removed.
- Gemini integration — provider authentication must be verified in the target deployment. Chat uses deterministic fallback moderation when the provider is unavailable; local commentary and score-answer fallbacks remain available.
- Runtime settings are in the ignored root `.env`; `.env.example` contains placeholders only. Never commit or share the private file.

## AI usage log

- Gemini (`gemini-3.5-flash-lite`) is used for text-only commentary from one persisted delivery, grounded score/top-scorer answers, and chat abuse classification.
- Chat moderation uses Gemini when configured and falls back to deterministic checks during provider failures. Commentary uses a factual local fallback; unsupported questions are declined and score answers fall back to verified database values.
- AI output is not treated as a source of score data. The assistant only receives stored match facts, and generated text is checked before returning.

## Deployment status

The code is pushed to GitHub, but no public deployment URL exists yet. Create the Render Blueprint and configure its secrets before a public live link can be verified. The current free plan may sleep, which pauses the API-hosted simulator and does not satisfy the always-live hosting goal.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the event flow, data model, and trade-offs.
