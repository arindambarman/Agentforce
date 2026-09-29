# Market Research Agent

MCP server for the Advisor Market Brief. It answers one question: what happened to these securities, and why?

It receives **tickers and weights only**. Any other field on a position (name, account number, balance, household ID) is rejected, and `request_id` accepts identifiers, not free text.

## Tool

`portfolio_market_brief`

| Input | Notes |
|---|---|
| `as_of` | `YYYY-MM-DD`, required |
| `positions` | 1-50 of `{ ticker, weight }`, weight as a fraction (0.082 = 8.2%) |
| `max_items` | 1-10, default 5 |
| `request_id` | optional correlation ID, generated if omitted |

Returns `request_id`, `highlights` (ticker, move, why, sources with title, URL and timestamp), `upcoming` events within 90 days, and `coverage_gaps`. `partial: true` is added when the feed did not answer within 10 seconds.

## Rules it enforces

- A statement with no source and timestamp is left out.
- A statement that gives advice (buy, sell, hold, recommend) is left out. "Sell-off" as a description is allowed.
- A failing or slow feed becomes a coverage gap. It never guesses.
- Highlights are ranked by absolute move times portfolio weight.

## Run

```
npm install
npm test          # builds, then runs the tests
npm run build
```

Registered in the repo's `.mcp.json` as `market-research-agent`, so Claude Code starts it from `market-research-agent/dist/index.js`. Build first.

## Serving it to Salesforce from a laptop (Cloudflare Tunnel)

Salesforce can only call public HTTPS, so the agent also runs as an HTTP endpoint and a tunnel exposes it.

```
# 1. one-time: create the shared secret (gitignored)
node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" > .secrets/agent-secret

# 2. run the agent (loopback only)
MARKET_AGENT_SECRET_FILE=../.secrets/agent-secret npm run serve      # from market-research-agent/

# 3. expose it; note the https://<random>.trycloudflare.com URL it prints
cloudflared tunnel --url http://127.0.0.1:8080

# 4. point the Salesforce Named Credential at that URL (secret is read from .secrets, never from git)
node scripts/tunnel/deploy-named-credential.mjs https://<random>.trycloudflare.com wealthdev
```

- `POST /brief` needs HTTP Basic auth; the password is the shared secret. Wrong or missing credentials get 401 before anything is parsed.
- The body is validated strictly: any field beyond `request_id`, `skill`, `as_of`, `window_days`, `positions` (ticker and weight only) and `max_items` is rejected with 400, and error messages never echo submitted values.
- `GET /health` needs no credentials and reveals nothing.
- A quick tunnel URL changes every time `cloudflared` restarts, so repeat step 4 after a restart. The laptop, the agent and the tunnel must all be running when Salesforce calls; otherwise `Get Market Brief` reports the agent as unavailable and the advisor's agent says so.
- Logs (stderr) hold request IDs and counts only, never positions.

## Data

`src/feed.ts` holds a `MockFeed` with illustrative fixtures (AGG has no coverage on purpose). To use real data, implement the `FeedAdapter` interface against licensed feeds and the firm's house-view notes, then swap it in `src/index.ts`. Feed licences must cover AI use and display to advisors.

Salesforce cannot call a local stdio server. The `Get Market Brief` action in `wealthdev` currently reads a static mock file on GitHub Pages. Serving this agent to Salesforce needs an HTTPS host that can run code.
