#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { buildBrief } from "./brief.js";
import { MockFeed } from "./feed.js";
import { briefInputShape } from "./schema.js";

const feed = new MockFeed();

const server = new McpServer({ name: "market-research-agent", version: "0.1.0" });

server.registerTool(
  "portfolio_market_brief",
  {
    title: "Portfolio market brief",
    description:
      "Explains what happened to a list of securities over the last 30 days and why, with a source and " +
      "timestamp for every statement. Accepts tickers and portfolio weights only; do not send client names, " +
      "account numbers, balances or goals. Describes events and never recommends buying, selling or holding. " +
      "Securities with no usable coverage are listed in coverage_gaps.",
    inputSchema: briefInputShape,
  },
  async (args) => {
    const started = Date.now();
    const response = await buildBrief(args, feed);

    // Audit line: request ID and counts only. Never log positions or anything client-related.
    console.error(
      JSON.stringify({
        request_id: response.request_id,
        positions: args.positions.length,
        highlights: response.highlights.length,
        coverage_gaps: response.coverage_gaps.length,
        partial: response.partial === true,
        ms: Date.now() - started,
      }),
    );

    return {
      content: [{ type: "text", text: JSON.stringify(response, null, 2) }],
      structuredContent: { ...response },
    };
  },
);

await server.connect(new StdioServerTransport());
console.error("market-research-agent ready (mock feed)");
