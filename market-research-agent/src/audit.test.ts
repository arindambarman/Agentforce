import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { auditLine, type AuditRecord } from "./audit.js";

const record: AuditRecord = {
  request_id: "AMB-TEST-1",
  channel: "http",
  positions: 3,
  highlights: 2,
  coverage_gaps: 1,
  withheld: 0,
  partial: false,
  ms: 12,
};

describe("auditLine", () => {
  it("is one JSON line with a timestamp, the request ID and counts only", () => {
    const line = auditLine(record, new Date("2026-09-29T10:00:00Z"));
    assert.ok(!line.includes("\n"));
    assert.deepEqual(JSON.parse(line), { ts: "2026-09-29T10:00:00.000Z", event: "brief", ...record });
  });

  it("has no field that could carry tickers, weights or feed text", () => {
    const keys = Object.keys(JSON.parse(auditLine(record)));
    assert.deepEqual(keys, ["ts", "event", "request_id", "channel", "positions", "highlights", "coverage_gaps", "withheld", "partial", "ms"]);
  });
});
