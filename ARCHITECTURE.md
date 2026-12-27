# Architecture

## Request and event flow

```mermaid
flowchart LR
    Browser[Next.js mobile-first client]
    API[Express API and WebSocket hub]
    DB[(PostgreSQL / Prisma)]
    Gemini[Gemini API]
    Sim[Demo simulator timer]

    Browser -->|HTTP: auth, score, chat, predictions, ask| API
    Browser <-->|/ws: ordered ball and chat events| API
    API <--> DB
    Sim -->|transactional delivery every 2.5s| DB
    Sim --> API
    API -->|broadcast ball immediately| Browser
    API -.->|async commentary / moderation / grounded phrasing| Gemini
```

The Next.js App Router renders route shells; client components own browser state, forms, HTTP calls, and WebSocket reconnects. Express serves the documented `/api/*` contract and the raw WebSocket endpoint on the same API server.

## Data model

- `User`: normalized unique email, bcrypt password hash, and `FAN` / `ADMIN` role.
- `Match`: current score and innings summary. The seeded live match has the stable ID `demo`.
- `Ball`: one row per delivery, unique `(match_id, seq)`, innings/over/ball positions, batter runs, extras, wicket, legal-ball flag, batter, and bowler.
- `Innings`: aggregate score per match innings.
- `Prediction`: unique `(user_id, match_id, innings, over_number)` pick and awarded points.
- `ChatMessage`: stored user message and moderation state.
- `Commentary`: generated or factual fallback text attached to its delivery.

Legal balls determine overs and run rate. Wides and no-balls add deliveries without incrementing the legal-ball count. A match-row lock serializes prediction submissions against delivery recording; the same transaction writes the ball, score aggregates, innings, and completed-over prediction points.

## Reconnect and ordering

1. The browser remembers the last contiguous ball `seq` and opens `/ws?matchId=<id>&since=<seq>`.
2. The hub registers the socket before querying stored balls after `since`. Incoming live events are buffered while replay is read.
3. Replay and buffered events are drained in sequence order. A client detecting a sequence gap reconnects from its last contiguous sequence, so the hub replays the gap before resuming the live stream.

The ball is committed before broadcast. AI commentary runs asynchronously after that broadcast; it cannot delay scoreboard fan-out. A second WebSocket message adds the commentary when it is stored.

## AI and trust boundaries

- Gemini receives only the current delivery for commentary and database-derived facts for supported questions.
- Supported score and top-scorer questions are grounded in stored values; generated numeric/name tokens are checked, and the response falls back to a deterministic answer from the same facts.
- Questions unsupported by available scorecard data are declined.
- Chat moderation happens before persistence and broadcast. Gemini is used when configured; provider errors or timeouts fall back to deterministic checks for clear targeted abuse, threats, sexual harassment, and group-directed hate.
- Client-provided role fields are rejected at signup. Admin routes require a verified bearer JWT with the server-issued `admin` role.

## Trade-offs and scaling limits

- The first deployment is a single API process with an in-process WebSocket subscription map and simulator timer. It is intentionally simple for a demo, but it does not coordinate multiple server instances.
- At 100,000 concurrent fans, a single Node process will likely exhaust socket/memory or outbound bandwidth before PostgreSQL is the first limit. The next steps are a horizontally scaled WebSocket tier, Redis pub/sub (or a managed fan-out service), connection/load balancing with WebSocket support, bounded replay pagination, and load tests against representative infrastructure.
- Chat rate-limit counters are in process. Multiple API instances require a shared limiter (for example Redis) to enforce a global per-user quota.
- The simulator is process-local and should run on only one API instance until a distributed leader/lease is added.
- Predictions use PostgreSQL uniqueness and transaction locks for correctness. This favors reliable scoring over the lowest write latency.
- AI is kept off the critical delivery path for scoring. Chat moderation is synchronous; when Gemini is unavailable, deterministic fallback moderation allows normal cricket discussion while blocking clear harmful content.

## Deployment requirements

Use persistent PostgreSQL, set secrets only in the host environment, enable WebSocket upgrade support, and run one long-lived API process with the demo simulator enabled. Set the frontend's `NEXT_PUBLIC_API_URL` to the reachable API origin. Redis-based fan-out and a hosted public deployment are not implemented in this repository.
