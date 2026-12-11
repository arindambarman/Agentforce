import type { BriefRequest } from "./schema.js";
import type { FeedAdapter, SecurityCommentary, Source, UpcomingEvent } from "./feed.js";
import { sanitizeCommentary, type SanitizeStats } from "./sanitize.js";

export const DEFAULT_TIMEOUT_MS = 10_000;
export const UPCOMING_HORIZON_DAYS = 90;

// The agent describes events; it never says buy, sell or hold. "sell-off" is a description of a
// move, not advice, so it is allowed.
const ADVICE_LANGUAGE = /\b(?:buy|sell|hold|recommend(?:s|ed|ation|ations)?)\b(?!-off)/i;

export interface Highlight {
  ticker: string;
  move_30d: number;
  why: string;
  sources: Source[];
}

export interface BriefResponse {
  request_id: string;
  highlights: Highlight[];
  upcoming: UpcomingEvent[];
  coverage_gaps: string[];
  partial?: true;
}

interface TickerResult {
  commentary: SecurityCommentary | null;
  upcoming: UpcomingEvent[];
}

function hasValidSources(sources: Source[] | undefined): sources is Source[] {
  return (
    Array.isArray(sources) &&
    sources.length > 0 &&
    sources.every((s) => s.title?.trim() && s.url?.trim() && s.ts?.trim())
  );
}

// A statement without a source and timestamp is left out, as is any statement that gives advice.
function isUsable(commentary: SecurityCommentary | null): commentary is SecurityCommentary {
  return (
    commentary !== null &&
    commentary.why.trim().length > 0 &&
    hasValidSources(commentary.sources) &&
    !ADVICE_LANGUAGE.test(commentary.why)
  );
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function mergeDuplicateTickers(positions: BriefRequest["positions"]): Map<string, number> {
  const weights = new Map<string, number>();
  for (const { ticker, weight } of positions) {
    weights.set(ticker, (weights.get(ticker) ?? 0) + weight);
  }
  return weights;
}

export async function buildBrief(
  request: BriefRequest,
  feed: FeedAdapter,
  options: { timeoutMs?: number; stats?: SanitizeStats } = {},
): Promise<BriefResponse> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const weights = mergeDuplicateTickers(request.positions);
  const tickers = [...weights.keys()];

  // Collect results as they settle so a slow feed costs only its own tickers, not the whole brief.
  const settled = new Map<string, TickerResult>();
  const work = tickers.map(async (ticker) => {
    try {
      const [commentary, upcoming] = await Promise.all([feed.getCommentary(ticker), feed.getUpcoming(ticker)]);
      settled.set(ticker, { commentary, upcoming });
    } catch {
      // A failing feed is a coverage gap, not a reason to guess.
    }
  });

  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  await Promise.race([Promise.all(work), deadline]);
  clearTimeout(timer);

  const results = new Map(settled);
  const partial = tickers.some((ticker) => !results.has(ticker));

  const horizon = addDays(request.as_of, UPCOMING_HORIZON_DAYS);
  const candidates: Array<{ score: number; highlight: Highlight }> = [];
  const upcoming: UpcomingEvent[] = [];
  const gaps: string[] = [];

  for (const ticker of tickers) {
    const result = results.get(ticker);
    if (!result) {
      gaps.push(ticker);
      continue;
    }

    const events = result.upcoming.filter((e) => e.date > request.as_of && e.date <= horizon);
    upcoming.push(...events);

    // Feed text is untrusted: clean it, and withhold a statement that looks like an instruction.
    const cleaned = result.commentary ? sanitizeCommentary(result.commentary) : null;
    if (result.commentary && !cleaned && options.stats) {
      options.stats.withheld += 1;
    }

    if (isUsable(cleaned)) {
      const { move_30d, why, sources } = cleaned;
      candidates.push({
        score: Math.abs(move_30d) * (weights.get(ticker) ?? 0),
        highlight: { ticker, move_30d, why, sources },
      });
    } else if (events.length === 0) {
      gaps.push(ticker);
    }
  }

  candidates.sort((a, b) => b.score - a.score || a.highlight.ticker.localeCompare(b.highlight.ticker));
  upcoming.sort((a, b) => a.date.localeCompare(b.date) || a.ticker.localeCompare(b.ticker));

  return {
    request_id: request.request_id ?? `AMB-${request.as_of.slice(0, 4)}-${Date.now().toString(36).toUpperCase()}`,
    highlights: candidates.slice(0, request.max_items).map((c) => c.highlight),
    upcoming,
    coverage_gaps: gaps,
    ...(partial ? { partial: true as const } : {}),
  };
}
