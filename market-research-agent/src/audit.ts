export interface AuditRecord {
  request_id: string;
  channel: "http" | "mcp";
  positions: number;
  highlights: number;
  coverage_gaps: number;
  withheld: number;
  partial: boolean;
  ms: number;
}

// One audit line per brief. It holds a request ID and counts only: never tickers, weights, text from
// the feed, or anything that identifies a client. `ts` lets a log store order the lines.
export function auditLine(record: AuditRecord, now: Date = new Date()): string {
  return JSON.stringify({ ts: now.toISOString(), event: "brief", ...record });
}

export function logAudit(record: AuditRecord): void {
  console.error(auditLine(record));
}
