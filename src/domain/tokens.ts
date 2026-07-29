/**
 * Token parsing and resolution.
 *
 * Token syntax (as stored/exported):
 *   {{input:key}} {{select:key}} {{date:FMT}} {{time:FMT}} {{datetime:FMT}}
 *   {{page:title}} {{page:url}} {{selection}} {{snippet:shortcut}} {{cursor}}
 *
 * Unknown tokens are preserved literally rather than silently discarded.
 */
import type { FillField } from './models';
import { formatDateTime } from '../utils/datetime';

export const MAX_NESTING_DEPTH = 5;
/**
 * Sentinel character used inside resolved HTML to mark the final caret position.
 * A Private-Use-Area code point that survives HTML sanitization as plain text
 * and is vanishingly unlikely to appear in real snippet content.
 */
export const CURSOR_SENTINEL = '\uE000';

export type ParsedToken =
  | { type: 'input'; key: string; raw: string }
  | { type: 'select'; key: string; raw: string }
  | { type: 'date'; format: string; raw: string }
  | { type: 'time'; format: string; raw: string }
  | { type: 'datetime'; format: string; raw: string }
  | { type: 'page'; which: 'title' | 'url'; raw: string }
  | { type: 'selection'; raw: string }
  | { type: 'snippet'; shortcut: string; raw: string }
  | { type: 'cursor'; raw: string }
  | { type: 'unknown'; raw: string };

export type Segment = { kind: 'literal'; text: string } | { kind: 'token'; token: ParsedToken };

const TOKEN_RE = /\{\{([^{}]+)\}\}/g;

/** Parse a single token body ("input:first_name") into a ParsedToken. */
export function parseTokenBody(body: string, raw: string): ParsedToken {
  const trimmed = body.trim();
  const colon = trimmed.indexOf(':');
  const type = (colon === -1 ? trimmed : trimmed.slice(0, colon)).trim().toLowerCase();
  const arg = colon === -1 ? '' : trimmed.slice(colon + 1);

  switch (type) {
    case 'input':
      return { type: 'input', key: arg.trim(), raw };
    case 'select':
      return { type: 'select', key: arg.trim(), raw };
    case 'date':
      return { type: 'date', format: arg.trim() || 'YYYY-MM-DD', raw };
    case 'time':
      return { type: 'time', format: arg.trim() || 'HH:mm', raw };
    case 'datetime':
      return { type: 'datetime', format: arg.trim() || 'YYYY-MM-DD HH:mm', raw };
    case 'page': {
      const which = arg.trim().toLowerCase();
      if (which === 'title' || which === 'url') return { type: 'page', which, raw };
      return { type: 'unknown', raw };
    }
    case 'selection':
      return { type: 'selection', raw };
    case 'snippet':
      return { type: 'snippet', shortcut: arg.trim(), raw };
    case 'cursor':
      return { type: 'cursor', raw };
    default:
      return { type: 'unknown', raw };
  }
}

/** Split content into literal and token segments. */
export function parseSegments(content: string): Segment[] {
  const segments: Segment[] = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'literal', text: content.slice(lastIndex, match.index) });
    }
    segments.push({ kind: 'token', token: parseTokenBody(match[1]!, match[0]) });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) {
    segments.push({ kind: 'literal', text: content.slice(lastIndex) });
  }
  return segments;
}

/** All tokens in the content, in order. */
export function extractTokens(content: string): ParsedToken[] {
  return parseSegments(content)
    .filter((s): s is { kind: 'token'; token: ParsedToken } => s.kind === 'token')
    .map((s) => s.token);
}

export function countCursorTokens(content: string): number {
  return extractTokens(content).filter((t) => t.type === 'cursor').length;
}

/** Minimal snippet shape needed for resolution and field collection. */
export interface ResolvableSnippet {
  id: string;
  shortcut?: string;
  plainText: string;
  sanitizedHtml?: string;
  fields: FillField[];
}

export type SnippetLookup = (shortcut: string) => ResolvableSnippet | undefined;

export interface FieldCollectionResult {
  fields: FillField[];
  errors: string[];
}

function defaultFieldFor(key: string): FillField {
  return {
    kind: 'input',
    key,
    label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    required: false,
    multiline: false,
  };
}

/**
 * Collect the ordered set of fill fields required to insert a snippet, walking
 * nested snippet references. Deduplicates by key (first appearance wins) and
 * reports cycles / missing references.
 */
export function collectFields(
  root: ResolvableSnippet,
  lookup: SnippetLookup,
): FieldCollectionResult {
  const ordered: FillField[] = [];
  const seenKeys = new Set<string>();
  const errors: string[] = [];

  const walk = (snippet: ResolvableSnippet, path: string[], depth: number) => {
    if (depth > MAX_NESTING_DEPTH) {
      errors.push(`Nested snippets exceed ${MAX_NESTING_DEPTH} levels`);
      return;
    }
    const fieldByKey = new Map(snippet.fields.map((f) => [f.key, f] as const));
    for (const token of extractTokens(snippet.plainText)) {
      if (token.type === 'input' || token.type === 'select') {
        if (!token.key) continue;
        if (!seenKeys.has(token.key)) {
          seenKeys.add(token.key);
          ordered.push(fieldByKey.get(token.key) ?? defaultFieldFor(token.key));
        }
      } else if (token.type === 'snippet') {
        const nested = lookup(token.shortcut);
        if (!nested) {
          errors.push(`Missing nested snippet: ${token.shortcut}`);
          continue;
        }
        if (path.includes(nested.id)) {
          errors.push(`Circular nested snippet reference: ${token.shortcut}`);
          continue;
        }
        walk(nested, [...path, nested.id], depth + 1);
      }
    }
  };

  walk(root, [root.id], 0);
  return { fields: ordered, errors };
}

export interface ResolveContext {
  fieldValues: Record<string, string>;
  now: Date;
  locale: string;
  timezone: string | undefined;
  pageTitle: string;
  pageUrl: string;
  selection: string;
  lookup: SnippetLookup;
}

export interface ResolvedResult {
  plainText: string;
  html?: string;
  /** Caret offset within the resolved plain text. */
  cursorOffset: number;
  errors: string[];
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveDeterministic(token: ParsedToken, ctx: ResolveContext): string | null {
  switch (token.type) {
    case 'input':
    case 'select':
      return ctx.fieldValues[token.key] ?? '';
    case 'date':
    case 'time':
    case 'datetime':
      return formatDateTime(ctx.now, token.format, ctx.locale, ctx.timezone);
    case 'page':
      return token.which === 'title' ? ctx.pageTitle : ctx.pageUrl;
    case 'selection':
      return ctx.selection;
    case 'unknown':
      return token.raw;
    default:
      return null; // cursor and snippet handled separately
  }
}

/**
 * Resolve a snippet's plain text. Returns the resolved string and the caret
 * offset (position of {{cursor}}, or end of string when absent).
 */
export function resolvePlain(root: ResolvableSnippet, ctx: ResolveContext): ResolvedResult {
  const errors: string[] = [];
  let cursorOffset = -1;
  let out = '';

  const walk = (source: string, path: string[], depth: number) => {
    for (const seg of parseSegments(source)) {
      if (seg.kind === 'literal') {
        out += seg.text;
        continue;
      }
      const token = seg.token;
      if (token.type === 'cursor') {
        if (cursorOffset === -1) cursorOffset = out.length;
        continue;
      }
      if (token.type === 'snippet') {
        if (depth >= MAX_NESTING_DEPTH) {
          errors.push(`Nested snippets exceed ${MAX_NESTING_DEPTH} levels`);
          continue;
        }
        const nested = ctx.lookup(token.shortcut);
        if (!nested) {
          errors.push(`Missing nested snippet: ${token.shortcut}`);
          continue;
        }
        if (path.includes(nested.id)) {
          errors.push(`Circular nested snippet reference: ${token.shortcut}`);
          continue;
        }
        walk(nested.plainText, [...path, nested.id], depth + 1);
        continue;
      }
      const resolved = resolveDeterministic(token, ctx);
      if (resolved !== null) out += resolved;
    }
  };

  walk(root.plainText, [root.id], 0);
  if (cursorOffset === -1) cursorOffset = out.length;
  return { plainText: out, cursorOffset, errors };
}

/**
 * Resolve a snippet's rich HTML. Field/selection/date tokens are HTML-escaped;
 * the {{cursor}} token becomes a marker span; nested snippets contribute their
 * own sanitized HTML.
 */
export function resolveHtml(root: ResolvableSnippet, ctx: ResolveContext): { html: string; errors: string[] } {
  const errors: string[] = [];
  let out = '';
  let cursorPlaced = false;

  const walk = (source: string, path: string[], depth: number) => {
    for (const seg of parseSegments(source)) {
      if (seg.kind === 'literal') {
        out += seg.text;
        continue;
      }
      const token = seg.token;
      if (token.type === 'cursor') {
        if (!cursorPlaced) {
          out += CURSOR_SENTINEL;
          cursorPlaced = true;
        }
        continue;
      }
      if (token.type === 'snippet') {
        if (depth >= MAX_NESTING_DEPTH) {
          errors.push(`Nested snippets exceed ${MAX_NESTING_DEPTH} levels`);
          continue;
        }
        const nested = ctx.lookup(token.shortcut);
        if (!nested) {
          errors.push(`Missing nested snippet: ${token.shortcut}`);
          continue;
        }
        if (path.includes(nested.id)) {
          errors.push(`Circular nested snippet reference: ${token.shortcut}`);
          continue;
        }
        walk(nested.sanitizedHtml ?? escapeHtml(nested.plainText), [...path, nested.id], depth + 1);
        continue;
      }
      if (token.type === 'unknown') {
        out += escapeHtml(token.raw);
        continue;
      }
      const resolved = resolveDeterministic(token, ctx);
      if (resolved !== null) out += escapeHtml(resolved);
    }
  };

  walk(root.sanitizedHtml ?? escapeHtml(root.plainText), [root.id], 0);
  return { html: out, errors };
}
