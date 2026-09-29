export interface Source {
  title: string;
  url: string;
  ts: string;
}

export interface SecurityCommentary {
  ticker: string;
  move_30d: number;
  why: string;
  sources: Source[];
}

export interface UpcomingEvent {
  ticker: string;
  event: string;
  date: string;
}

// A market data connector. A real implementation would call licensed price, news and
// earnings-calendar feeds and the firm's house-view notes. Returning null means "no coverage".
export interface FeedAdapter {
  getCommentary(ticker: string): Promise<SecurityCommentary | null>;
  getUpcoming(ticker: string): Promise<UpcomingEvent[]>;
}

const COMMENTARY: SecurityCommentary[] = [
  {
    ticker: "NVDA",
    move_30d: -0.112,
    why: "Sector sell-off after export rule update",
    sources: [{ title: "Newswire item (illustrative)", url: "https://feed.example/n/123", ts: "2026-09-19T14:05Z" }],
  },
  {
    ticker: "XLE",
    move_30d: 0.064,
    why: "Crude up on supply cuts",
    sources: [{ title: "House view note 09/22 (illustrative)", url: "https://research.example/hv/0922", ts: "2026-09-22T09:00Z" }],
  },
  {
    ticker: "AAPL",
    move_30d: -0.021,
    why: "Shares eased alongside the broader technology sector",
    sources: [{ title: "Newswire item (illustrative)", url: "https://feed.example/n/456", ts: "2026-09-21T16:30Z" }],
  },
  {
    ticker: "MSFT",
    move_30d: 0.014,
    why: "Shares steadied ahead of the October earnings report",
    sources: [{ title: "Newswire item (illustrative)", url: "https://feed.example/n/789", ts: "2026-09-23T13:15Z" }],
  },
  {
    ticker: "JPM",
    move_30d: 0.008,
    why: "Little changed; bank shares traded in a narrow range",
    sources: [{ title: "Newswire item (illustrative)", url: "https://feed.example/n/790", ts: "2026-09-22T15:40Z" }],
  },
];

const UPCOMING: UpcomingEvent[] = [
  { ticker: "MSFT", event: "Earnings", date: "2026-10-22" },
  { ticker: "JPM", event: "Earnings", date: "2026-10-14" },
];

// Illustrative fixtures only. AGG (and any ticker not listed above) has no coverage on purpose,
// so callers see how coverage gaps are reported.
export class MockFeed implements FeedAdapter {
  async getCommentary(ticker: string): Promise<SecurityCommentary | null> {
    return COMMENTARY.find((item) => item.ticker === ticker) ?? null;
  }

  async getUpcoming(ticker: string): Promise<UpcomingEvent[]> {
    return UPCOMING.filter((event) => event.ticker === ticker);
  }
}
