#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { MockFeed } from "./feed.js";
import { createBriefServer } from "./server.js";

function loadSecret(): string {
  const file = process.env.MARKET_AGENT_SECRET_FILE;
  const secret = (file ? readFileSync(file, "utf8") : process.env.MARKET_AGENT_SECRET ?? "").trim();
  if (secret.length < 16) {
    console.error("Set MARKET_AGENT_SECRET or MARKET_AGENT_SECRET_FILE to a secret of at least 16 characters.");
    process.exit(1);
  }
  return secret;
}

const port = Number(process.env.PORT ?? 8080);
// Bind to loopback only. The tunnel is the single way in from outside the laptop.
const host = process.env.HOST ?? "127.0.0.1";

createBriefServer({ secret: loadSecret(), feed: new MockFeed() }).listen(port, host, () => {
  console.error(`market-research-agent HTTP listening on http://${host}:${port} (mock feed)`);
});
