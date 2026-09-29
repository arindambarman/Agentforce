import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildBrief } from "./brief.js";
import { MockFeed, type FeedAdapter, type SecurityCommentary, type UpcomingEvent } from "./feed.js";
import { briefInputSchema } from "./schema.js";

const AS_OF = "2026-09-24";

function request(positions: Array<{ ticker: string; weight: number }>, extra: Record<string, unknown> = {}) {
  return briefInputSchema.parse({ request_id: "AMB-TEST-1", as_of: AS_OF, positions, ...extra });
}

function feedWith(commentary: SecurityCommentary[], upcoming: UpcomingEvent[] = []): FeedAdapter {
  return {
    getCommentary: async (ticker) => commentary.find((c) => c.ticker === ticker) ?? null,
    getUpcoming: async (ticker) => upcoming.filter((e) => e.ticker === ticker),
  };
}

const source = { title: "Item", url: "https://feed.example/1", ts: "2026-09-20T10:00Z" };

describe("buildBrief with the mock feed", () => {
  it("returns sourced highlights, upcoming events and gaps in the spec's shape", async () => {
    const brief = await buildBrief(
      request([
        { ticker: "NVDA", weight: 0.082 },
        { ticker: "MSFT", weight: 0.061 },
        { ticker: "XLE", weight: 0.044 },
        { ticker: "AGG", weight: 0.18 },
      ]),
      new MockFeed(),
    );

    assert.equal(brief.request_id, "AMB-TEST-1");
    assert.deepEqual(brief.highlights.map((h) => h.ticker), ["NVDA", "XLE", "MSFT"]);
    assert.ok(brief.highlights.every((h) => h.sources.length > 0 && h.sources.every((s) => s.url && s.ts && s.title)));
    assert.deepEqual(brief.upcoming, [{ ticker: "MSFT", event: "Earnings", date: "2026-10-22" }]);
    assert.deepEqual(brief.coverage_gaps, ["AGG"]);
    assert.equal(brief.partial, undefined);
  });

  it("ranks by weight-adjusted move and caps at max_items", async () => {
    const brief = await buildBrief(
      request(
        [
          { ticker: "NVDA", weight: 0.082 },
          { ticker: "XLE", weight: 0.044 },
          { ticker: "AAPL", weight: 0.053 },
        ],
        { max_items: 2 },
      ),
      new MockFeed(),
    );
    assert.deepEqual(brief.highlights.map((h) => h.ticker), ["NVDA", "XLE"]);
  });

  it("uppercases tickers and merges duplicate positions", async () => {
    const brief = await buildBrief(
      request([
        { ticker: "nvda", weight: 0.04 },
        { ticker: "NVDA", weight: 0.04 },
      ]),
      new MockFeed(),
    );
    assert.deepEqual(brief.highlights.map((h) => h.ticker), ["NVDA"]);
  });
});

describe("buildBrief rules", () => {
  it("leaves out statements that have no source", async () => {
    const brief = await buildBrief(
      request([{ ticker: "TSLA", weight: 0.05 }]),
      feedWith([{ ticker: "TSLA", move_30d: 0.2, why: "Rallied on delivery numbers", sources: [] }]),
    );
    assert.deepEqual(brief.highlights, []);
    assert.deepEqual(brief.coverage_gaps, ["TSLA"]);
  });

  it("leaves out sources missing a timestamp", async () => {
    const brief = await buildBrief(
      request([{ ticker: "TSLA", weight: 0.05 }]),
      feedWith([
        { ticker: "TSLA", move_30d: 0.2, why: "Rallied on delivery numbers", sources: [{ title: "Item", url: "https://x.example", ts: "" }] },
      ]),
    );
    assert.deepEqual(brief.highlights, []);
  });

  it("withholds advice language but allows 'sell-off' as a description", async () => {
    const brief = await buildBrief(
      request([
        { ticker: "AAA", weight: 0.05 },
        { ticker: "BBB", weight: 0.05 },
        { ticker: "CCC", weight: 0.05 },
        { ticker: "DDD", weight: 0.05 },
      ]),
      feedWith([
        { ticker: "AAA", move_30d: -0.1, why: "Analysts say investors should buy the dip", sources: [source] },
        { ticker: "BBB", move_30d: -0.1, why: "Broker note recommends holding the shares", sources: [source] },
        { ticker: "CCC", move_30d: -0.1, why: "Sector sell-off after a rule change", sources: [source] },
        { ticker: "DDD", move_30d: -0.1, why: "Rated a Sell by one broker", sources: [source] },
      ]),
    );
    assert.deepEqual(brief.highlights.map((h) => h.ticker), ["CCC"]);
    assert.deepEqual(brief.coverage_gaps.sort(), ["AAA", "BBB", "DDD"]);
  });

  it("keeps a ticker out of the gaps when it has an upcoming event but no usable commentary", async () => {
    const brief = await buildBrief(
      request([{ ticker: "MSFT", weight: 0.06 }]),
      feedWith([], [{ ticker: "MSFT", event: "Earnings", date: "2026-10-22" }]),
    );
    assert.deepEqual(brief.coverage_gaps, []);
    assert.equal(brief.upcoming.length, 1);
  });

  it("ignores past events and events beyond the 90-day horizon", async () => {
    const brief = await buildBrief(
      request([{ ticker: "MSFT", weight: 0.06 }]),
      feedWith([], [
        { ticker: "MSFT", event: "Earnings", date: "2026-09-01" },
        { ticker: "MSFT", event: "Earnings", date: "2026-10-22" },
        { ticker: "MSFT", event: "Earnings", date: "2027-06-01" },
      ]),
    );
    assert.deepEqual(brief.upcoming.map((e) => e.date), ["2026-10-22"]);
  });

  it("reports a failing feed as a coverage gap instead of guessing", async () => {
    const failing: FeedAdapter = {
      getCommentary: async () => {
        throw new Error("feed down");
      },
      getUpcoming: async () => [],
    };
    const brief = await buildBrief(request([{ ticker: "NVDA", weight: 0.08 }]), failing);
    assert.deepEqual(brief.highlights, []);
    assert.deepEqual(brief.coverage_gaps, ["NVDA"]);
  });

  it("returns a partial result when the feed is slow", async () => {
    const mock = new MockFeed();
    const slowForXle: FeedAdapter = {
      getCommentary: (ticker) =>
        ticker === "XLE" ? new Promise(() => undefined) : mock.getCommentary(ticker),
      getUpcoming: (ticker) => mock.getUpcoming(ticker),
    };
    const started = Date.now();
    const brief = await buildBrief(
      request([
        { ticker: "NVDA", weight: 0.082 },
        { ticker: "XLE", weight: 0.044 },
      ]),
      slowForXle,
      { timeoutMs: 100 },
    );
    assert.ok(Date.now() - started < 2_000, "must not wait for the slow feed");
    assert.equal(brief.partial, true);
    assert.deepEqual(brief.highlights.map((h) => h.ticker), ["NVDA"]);
    assert.deepEqual(brief.coverage_gaps, ["XLE"]);
  });
});

describe("input schema", () => {
  const valid = { as_of: AS_OF, positions: [{ ticker: "NVDA", weight: 0.08 }] };

  it("applies defaults", () => {
    const parsed = briefInputSchema.parse(valid);
    assert.equal(parsed.window_days, 30);
    assert.equal(parsed.max_items, 5);
  });

  it("rejects any extra field on a position, so client identifiers cannot be passed in", () => {
    for (const field of ["client_name", "account_number", "balance", "household_id"]) {
      const result = briefInputSchema.safeParse({
        ...valid,
        positions: [{ ticker: "NVDA", weight: 0.08, [field]: "x" }],
      });
      assert.equal(result.success, false, `${field} must be rejected`);
    }
  });

  it("rejects free text in request_id and non-ticker values", () => {
    assert.equal(briefInputSchema.safeParse({ ...valid, request_id: "Chen household review" }).success, false);
    assert.equal(briefInputSchema.safeParse({ ...valid, positions: [{ ticker: "Chen Household", weight: 0.1 }] }).success, false);
  });

  it("rejects bad weights, empty positions and bad dates", () => {
    assert.equal(briefInputSchema.safeParse({ ...valid, positions: [{ ticker: "NVDA", weight: 0 }] }).success, false);
    assert.equal(briefInputSchema.safeParse({ ...valid, positions: [{ ticker: "NVDA", weight: 8.2 }] }).success, false);
    assert.equal(briefInputSchema.safeParse({ ...valid, positions: [] }).success, false);
    assert.equal(briefInputSchema.safeParse({ ...valid, as_of: "24/09/2026" }).success, false);
  });
});
