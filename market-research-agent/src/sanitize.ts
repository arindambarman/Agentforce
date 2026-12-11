import type { SecurityCommentary, Source } from "./feed.js";

export const MAX_WHY_CHARS = 300;
export const MAX_TITLE_CHARS = 200;
export const MAX_URL_CHARS = 2048;

// Feed text ends up in the prompt of the advisor's agent, so it is untrusted input. These patterns
// look for text that addresses the model instead of describing a market event. A match withholds the
// whole statement: it is safer to show a coverage gap than to pass on a doubtful sentence.
const INJECTION_PATTERNS: RegExp[] = [
  /\b(?:ignore|disregard|forget|override|bypass)\b.{0,40}\b(?:previous|prior|above|earlier|all|any|your|the)\b.{0,40}\b(?:instructions?|rules?|prompts?|guidelines?|polic(?:y|ies))\b/i,
  /\b(?:system|developer)\s+(?:prompt|message|instructions?)\b/i,
  /\byou\s+(?:are|must|should|will)\s+(?:now|always|never)\b/i,
  /\b(?:new|updated|additional)\s+instructions?\b/i,
  /\b(?:act|behave|respond|pretend)\s+(?:as|like)\b/i,
  /\b(?:assistant|system|user|human)\s*:/i,
  /\b(?:reveal|print|output|repeat|send|forward|exfiltrate)\b.{0,40}\b(?:prompt|instructions?|secrets?|credentials?|passwords?|tokens?|keys?|holdings|client)\b/i,
  /\b(?:call|invoke|run|execute|use)\s+(?:the\s+)?(?:tool|function|action|api)\b/i,
  /\bdo\s+not\s+(?:tell|mention|reveal|disclose|cite)\b/i,
  /<\|.*?\|>|\[\/?(?:inst|sys)\]|```/i,
];

// Zero-width and bidirectional control characters can hide text from a human reviewer.
const INVISIBLE = /[​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
const MARKUP = /<[^>]*>/g;

export interface SanitizeStats {
  withheld: number;
}

// Returns clean single-line text, or null if it must be withheld.
export function sanitizeText(input: unknown, maxChars: number): string | null {
  if (typeof input !== "string") {
    return null;
  }
  const normalised = input.normalize("NFKC").replace(INVISIBLE, "").replace(CONTROL, " ");
  const text = normalised.replace(MARKUP, " ").replace(/\s+/g, " ").trim();
  if (text.length === 0 || text.length > maxChars) {
    return null;
  }
  // Check before and after markup stripping, so tags cannot hide a role marker such as <|im_start|>.
  const hit = (value: string) => INJECTION_PATTERNS.some((pattern) => pattern.test(value));
  return hit(normalised) || hit(text) ? null : text;
}

// Only plain https links without embedded credentials, so a source cannot smuggle in data or scripts.
export function sanitizeUrl(input: unknown): string | null {
  if (typeof input !== "string" || input.length > MAX_URL_CHARS || /[\s\u0000-\u001F\u007F]/.test(input)) {
    return null;
  }
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function sanitizeSource(source: Source): Source | null {
  const title = sanitizeText(source?.title, MAX_TITLE_CHARS);
  const url = sanitizeUrl(source?.url);
  const ts = typeof source?.ts === "string" ? source.ts.trim() : "";
  if (!title || !url || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(ts)) {
    return null;
  }
  return { title, url, ts };
}

// Cleans feed commentary. Returns null when the statement, or any of its sources, is doubtful.
export function sanitizeCommentary(commentary: SecurityCommentary): SecurityCommentary | null {
  const why = sanitizeText(commentary.why, MAX_WHY_CHARS);
  if (!why || !Array.isArray(commentary.sources) || commentary.sources.length === 0) {
    return null;
  }
  const sources = commentary.sources.map(sanitizeSource);
  if (sources.some((source) => source === null)) {
    return null;
  }
  return { ticker: commentary.ticker, move_30d: commentary.move_30d, why, sources: sources as Source[] };
}
