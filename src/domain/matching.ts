/**
 * Pure matching logic: launcher activation grammar, direct-expansion matching,
 * and launcher search ranking. No DOM or Chrome dependencies.
 */
import type { SnippetSnapshotEntry } from './models';

/** Hard cap on the rolling buffer used for direct matching (UTF-16 units). */
export const MAX_MATCH_BUFFER = 128;

/** Locale-independent case fold for case-insensitive matching. */
export function foldCase(s: string): string {
  return s.toLowerCase();
}

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[\p{L}\p{N}_]/u.test(ch);
}

/**
 * Should the slash launcher activate given the text immediately before the
 * caret? Triggers only at the start of the field/line or after whitespace, and
 * never when the launcher char follows a letter, number, slash, or colon
 * (which would indicate a word or URL-like sequence).
 */
export function shouldActivateLauncher(
  before: string,
  launcherChar: string,
  isComposing: boolean,
): boolean {
  if (isComposing) return false;
  if (!launcherChar) return false;
  if (!before.endsWith(launcherChar)) return false;
  const idx = before.length - launcherChar.length;
  if (idx === 0) return true; // start of field
  const prev = before[idx - 1]!;
  if (/\s/.test(prev)) return true; // after whitespace (covers start of line)
  return false;
}

/**
 * Extract the launcher query: the text between the launcher character and the
 * caret. Returns null when the buffer no longer contains an active launcher
 * token (e.g. the query now contains whitespace or the launcher char is gone).
 */
export function extractLauncherQuery(
  before: string,
  launcherChar: string,
): { query: string; triggerOffset: number } | null {
  const idx = before.lastIndexOf(launcherChar);
  if (idx === -1) return null;
  // Must be a valid activation position.
  if (idx > 0 && !/\s/.test(before[idx - 1]!)) return null;
  const query = before.slice(idx + launcherChar.length);
  if (/\s/.test(query)) return null; // whitespace ends the launcher token
  return { query, triggerOffset: idx };
}

export interface DirectMatch {
  entry: SnippetSnapshotEntry;
  /** Start index of the shortcut within `before`. */
  matchStart: number;
  /** End index of the shortcut within `before` (exclusive). */
  matchEnd: number;
  /** The delimiter character consumed (delimiter mode), or null (immediate). */
  delimiter: string | null;
}

function endsWithShortcut(
  text: string,
  shortcut: string,
  caseSensitive: boolean,
): number | null {
  if (shortcut.length === 0 || shortcut.length > text.length) return null;
  const tail = text.slice(text.length - shortcut.length);
  const a = caseSensitive ? tail : foldCase(tail);
  const b = caseSensitive ? shortcut : foldCase(shortcut);
  if (a !== b) return null;
  const start = text.length - shortcut.length;
  // Require a word boundary before the shortcut to avoid mid-word expansion,
  // unless the shortcut itself begins with a non-word character.
  const prev = start > 0 ? text[start - 1] : undefined;
  if (isWordChar(shortcut[0]) && isWordChar(prev)) return null;
  return start;
}

/**
 * Find a direct-expansion match at the end of the bounded `before` buffer.
 *
 * `entries` should already be filtered to enabled snippets available on the
 * current host with a shortcut and a delimiter/immediate expansion mode.
 * Prefers the longest matching shortcut. Returns null when nothing matches.
 */
export function findDirectMatch(
  before: string,
  entries: SnippetSnapshotEntry[],
  delimiters: string[],
): DirectMatch | null {
  if (before.length === 0) return null;
  const lastChar = before[before.length - 1]!;
  const delimiterSet = new Set(delimiters);

  let best: DirectMatch | null = null;
  const consider = (candidate: DirectMatch) => {
    if (!best || candidate.matchEnd - candidate.matchStart > best.matchEnd - best.matchStart) {
      best = candidate;
    }
  };

  const trailingIsDelimiter = delimiterSet.has(lastChar);
  const core = trailingIsDelimiter ? before.slice(0, -1) : before;

  for (const entry of entries) {
    if (!entry.shortcut) continue;

    if (entry.expansionMode === 'delimiter' && trailingIsDelimiter) {
      const activeDelims = entry.delimiterOverride ?? delimiters;
      if (!activeDelims.includes(lastChar)) continue;
      const start = endsWithShortcut(core, entry.shortcut, entry.caseSensitive);
      if (start !== null) {
        consider({ entry, matchStart: start, matchEnd: core.length, delimiter: lastChar });
      }
    } else if (entry.expansionMode === 'immediate') {
      const start = endsWithShortcut(before, entry.shortcut, entry.caseSensitive);
      if (start !== null) {
        consider({ entry, matchStart: start, matchEnd: before.length, delimiter: null });
      }
    }
  }

  return best;
}

interface ScoredEntry {
  entry: SnippetSnapshotEntry;
  tier: number;
}

function fuzzySubsequence(query: string, target: string): boolean {
  let qi = 0;
  for (let ti = 0; ti < target.length && qi < query.length; ti++) {
    if (target[ti] === query[qi]) qi++;
  }
  return qi === query.length;
}

/** Compute the best (lowest) ranking tier for an entry against a folded query. */
function scoreEntry(entry: SnippetSnapshotEntry, q: string): number {
  const name = foldCase(entry.name);
  const shortcut = entry.shortcut ? foldCase(entry.shortcut) : '';
  const search = foldCase(entry.searchText);

  if (shortcut === q || name === q) return 0;
  if (shortcut && shortcut.startsWith(q)) return 1;
  if (name.startsWith(q)) return 2;
  // Word-start match within the name.
  if (name.split(/\s+/).some((w) => w.startsWith(q))) return 3;
  if (name.includes(q)) return 4;
  if (search.includes(q)) return 5;
  if (fuzzySubsequence(q, name) || fuzzySubsequence(q, search)) return 6;
  return Infinity;
}

/**
 * Rank launcher entries for a query. Empty query returns favorites first, then
 * alphabetical. Non-empty applies tiered scoring with favorite and
 * domain-scoped tie-breaks. Returns at most `limit` entries.
 */
export function rankLauncherEntries(
  entries: SnippetSnapshotEntry[],
  query: string,
  limit = 8,
): SnippetSnapshotEntry[] {
  const byName = (a: SnippetSnapshotEntry, b: SnippetSnapshotEntry) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

  if (query.trim().length === 0) {
    const favorites = entries.filter((e) => e.favorite).sort(byName);
    const rest = entries.filter((e) => !e.favorite).sort(byName);
    return [...favorites, ...rest].slice(0, limit);
  }

  const q = foldCase(query.trim());
  const scored: ScoredEntry[] = [];
  for (const entry of entries) {
    const tier = scoreEntry(entry, q);
    if (tier !== Infinity) scored.push({ entry, tier });
  }

  scored.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.entry.favorite !== b.entry.favorite) return a.entry.favorite ? -1 : 1;
    if (a.entry.domainScoped !== b.entry.domainScoped) return a.entry.domainScoped ? -1 : 1;
    return byName(a.entry, b.entry);
  });

  return scored.slice(0, limit).map((s) => s.entry);
}

/**
 * Detect whether a proposed shortcut collides with an existing enabled snippet
 * whose site scope overlaps. Used for editor warnings. `launcher_only` snippets
 * never collide because they do not expand while typing.
 */
export function findShortcutCollision(
  candidate: {
    id: string;
    shortcut: string;
    caseSensitive: boolean;
    expansionMode: string;
    scopeGlobal: boolean;
    domains: string[];
  },
  others: Array<{
    id: string;
    shortcut?: string;
    enabled: boolean;
    caseSensitive: boolean;
    expansionMode: string;
    scopeGlobal: boolean;
    domains: string[];
  }>,
): boolean {
  if (candidate.expansionMode === 'launcher_only') return false;
  if (!candidate.shortcut) return false;

  const scopesOverlap = (aGlobal: boolean, aDomains: string[], bGlobal: boolean, bDomains: string[]) => {
    if (aGlobal || bGlobal) return true;
    return aDomains.some((d) => bDomains.includes(d));
  };

  const candShortcut = candidate.caseSensitive ? candidate.shortcut : foldCase(candidate.shortcut);

  return others.some((o) => {
    if (o.id === candidate.id) return false;
    if (!o.enabled || !o.shortcut) return false;
    if (o.expansionMode === 'launcher_only') return false;
    const caseSensitive = candidate.caseSensitive || o.caseSensitive;
    const otherShortcut = caseSensitive ? o.shortcut : foldCase(o.shortcut);
    const cand = caseSensitive ? candidate.shortcut : candShortcut;
    if (otherShortcut !== cand) return false;
    return scopesOverlap(candidate.scopeGlobal, candidate.domains, o.scopeGlobal, o.domains);
  });
}
