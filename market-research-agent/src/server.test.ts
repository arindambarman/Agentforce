import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { MockFeed } from "./feed.js";
import { createBriefServer, MAX_BODY_BYTES } from "./server.js";

const SECRET = "test-secret-0123456789";
const basic = (password: string) => `Basic ${Buffer.from(`salesforce:${password}`).toString("base64")}`;

const server = createBriefServer({ secret: SECRET, feed: new MockFeed() });
let base = "";

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

const validBody = {
  request_id: "AMB-HTTP-1",
  as_of: "2026-09-29",
  positions: [
    { ticker: "NVDA", weight: 0.082 },
    { ticker: "AGG", weight: 0.18 },
  ],
};

function post(body: unknown, auth: string | null = basic(SECRET)) {
  return fetch(`${base}/brief`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("HTTP endpoint", () => {
  it("answers /health without credentials", async () => {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok" });
  });

  it("returns a sourced brief for an authorised request", async () => {
    const res = await post(validBody);
    assert.equal(res.status, 200);
    const brief = (await res.json()) as { request_id: string; highlights: Array<{ ticker: string }>; coverage_gaps: string[] };
    assert.equal(brief.request_id, "AMB-HTTP-1");
    assert.deepEqual(brief.highlights.map((h) => h.ticker), ["NVDA"]);
    assert.deepEqual(brief.coverage_gaps, ["AGG"]);
  });

  it("rejects missing, malformed and wrong credentials with 401", async () => {
    assert.equal((await post(validBody, null)).status, 401);
    assert.equal((await post(validBody, "Bearer " + SECRET)).status, 401);
    assert.equal((await post(validBody, basic("wrong-secret-000000"))).status, 401);
    assert.equal((await post(validBody, basic(""))).status, 401);
  });

  it("does not run the brief or reveal anything before authorisation", async () => {
    const res = await post({ nonsense: true }, null);
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: "unauthorized" });
  });

  it("rejects client identifiers on a position with 400", async () => {
    const res = await post({ ...validBody, positions: [{ ticker: "NVDA", weight: 0.08, client_name: "Chen" }] });
    assert.equal(res.status, 400);
  });

  it("rejects unknown top-level fields with 400", async () => {
    const res = await post({ ...validBody, household_name: "Chen Household" });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { problems: string[] };
    assert.ok(body.problems.some((p) => p.includes("household_name") || p.includes("Unrecognized")));
  });

  it("does not echo submitted values in validation errors", async () => {
    const res = await post({ ...validBody, request_id: "Chen household review" });
    assert.equal(res.status, 400);
    assert.ok(!JSON.stringify(await res.json()).includes("Chen household review"));
  });

  it("rejects a body that is not JSON with 400", async () => {
    assert.equal((await post("not json")).status, 400);
  });

  it("rejects an oversized body with 413", async () => {
    const res = await post(JSON.stringify({ padding: "x".repeat(MAX_BODY_BYTES + 1) }));
    assert.equal(res.status, 413);
  });

  it("returns 404 for unknown paths and 405 for GET /brief", async () => {
    assert.equal((await fetch(`${base}/other`)).status, 404);
    const res = await fetch(`${base}/brief`);
    assert.equal(res.status, 405);
    assert.equal(res.headers.get("allow"), "POST");
  });
});
