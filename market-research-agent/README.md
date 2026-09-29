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

## Data

`src/feed.ts` holds a `MockFeed` with illustrative fixtures (AGG has no coverage on purpose). To use real data, implement the `FeedAdapter` interface against licensed feeds and the firm's house-view notes, then swap it in `src/index.ts`. Feed licences must cover AI use and display to advisors.

Salesforce cannot call a local stdio server. The `Get Market Brief` action in `wealthdev` currently reads a static mock file on GitHub Pages. Serving this agent to Salesforce needs an HTTPS host that can run code.
