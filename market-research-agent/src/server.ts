import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { logAudit } from "./audit.js";
import { buildBrief } from "./brief.js";
import type { FeedAdapter } from "./feed.js";
import { briefInputSchema } from "./schema.js";

export const MAX_BODY_BYTES = 32 * 1024;

export interface BriefServerOptions {
  secret: string;
  feed: FeedAdapter;
  timeoutMs?: number;
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

// Salesforce's Named Credential sends the secret as the password of HTTP Basic auth.
function isAuthorized(header: string | undefined, secret: string): boolean {
  if (!header?.startsWith("Basic ")) {
    return false;
  }
  const decoded = Buffer.from(header.slice("Basic ".length), "base64").toString("utf8");
  const password = decoded.slice(decoded.indexOf(":") + 1);
  return timingSafeEqual(sha256(password), sha256(secret));
}

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload), ...headers });
  res.end(payload);
}

// Reads the body up to a limit. Excess bytes are drained and ignored so the client gets a clean 413.
function readBody(req: IncomingMessage): Promise<{ text: string; tooLarge: boolean }> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
      } else if (!tooLarge) {
        chunks.push(chunk);
      }
    });
    req.on("end", () => resolve({ text: Buffer.concat(chunks).toString("utf8"), tooLarge }));
    req.on("error", reject);
  });
}

export function createBriefServer(options: BriefServerOptions): Server {
  const { secret, feed, timeoutMs } = options;

  return createServer(async (req, res) => {
    try {
      const path = (req.url ?? "").split("?")[0];

      if (path === "/health") {
        return send(res, 200, { status: "ok" });
      }

      if (path !== "/brief") {
        return send(res, 404, { error: "not found" });
      }
      if (req.method !== "POST") {
        return send(res, 405, { error: "use POST" }, { Allow: "POST" });
      }
      if (!isAuthorized(req.headers.authorization, secret)) {
        return send(res, 401, { error: "unauthorized" }, { "WWW-Authenticate": 'Basic realm="market-research-agent"' });
      }

      const { text, tooLarge } = await readBody(req);
      if (tooLarge) {
        return send(res, 413, { error: "request too large" });
      }

      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        return send(res, 400, { error: "body must be JSON" });
      }

      // Strict at the top level too: unknown fields are rejected, not silently dropped.
      const parsed = briefInputSchema.strict().safeParse(json);
      if (!parsed.success) {
        const problems = parsed.error.issues.map((issue) => `${issue.path.join(".") || "(body)"}: ${issue.message}`);
        return send(res, 400, { error: "invalid request", problems });
      }

      const started = Date.now();
      const stats = { withheld: 0 };
      const brief = await buildBrief(parsed.data, feed, { timeoutMs, stats });

      // Audit line: request ID and counts only. Never log positions.
      logAudit({
        request_id: brief.request_id,
        channel: "http",
        positions: parsed.data.positions.length,
        highlights: brief.highlights.length,
        coverage_gaps: brief.coverage_gaps.length,
        withheld: stats.withheld,
        partial: brief.partial === true,
        ms: Date.now() - started,
      });
      return send(res, 200, brief);
    } catch {
      return send(res, 500, { error: "internal error" });
    }
  });
}
