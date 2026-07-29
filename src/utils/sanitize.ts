/**
 * HTML sanitization and plain-text conversion for rich snippets (spec §6.5, §12).
 *
 * Only a small, safe subset of formatting is permitted: paragraphs, line
 * breaks, bold/italic/underline/strikethrough, lists, inline code, code blocks,
 * and http(s)/mailto links. Images, media, scripts, inline event handlers,
 * remote styles, and arbitrary CSS are stripped.
 *
 * This module requires a DOM and therefore runs in the side panel and content
 * script — never in the service worker.
 */
import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'strike',
  'code',
  'pre',
  'ul',
  'ol',
  'li',
  'a',
  'blockquote',
];

const ALLOWED_ATTR = ['href', 'target', 'rel'];

const SAFE_URI = /^(?:https?:|mailto:)/i;

let hookInstalled = false;

function installHook(): void {
  if (hookInstalled) return;
  // Harden anchors: force safe rel/target and drop unsafe hrefs.
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') ?? '';
      if (href && !SAFE_URI.test(href)) {
        node.removeAttribute('href');
      }
      if (node.hasAttribute('href')) {
        node.setAttribute('rel', 'noopener noreferrer');
        node.setAttribute('target', '_blank');
      }
    }
  });
  hookInstalled = true;
}

/** Sanitize untrusted HTML down to the allowed rich-text subset. */
export function sanitizeHtml(dirty: string): string {
  installHook();
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: SAFE_URI,
    FORBID_TAGS: ['style', 'script', 'img', 'iframe', 'object', 'embed', 'svg', 'math'],
    FORBID_ATTR: ['style', 'srcset', 'src'],
    ALLOW_DATA_ATTR: false,
  });
}

const BLOCK_TAGS = new Set(['P', 'DIV', 'UL', 'OL', 'PRE', 'BLOCKQUOTE']);

/**
 * Convert sanitized HTML to a readable plain-text fallback. Block elements
 * become line breaks, list items are bulleted/numbered, and `<br>` becomes a
 * newline. Uses DOMParser (available in DOM contexts).
 */
export function htmlToPlainText(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const lines: string[] = [];
  let current = '';

  const flush = () => {
    lines.push(current);
    current = '';
  };

  const walk = (node: Node, listContext?: { ordered: boolean; index: number }) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        current += child.textContent ?? '';
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child as Element;
      const tag = el.tagName;

      if (tag === 'BR') {
        flush();
        continue;
      }
      if (tag === 'LI') {
        if (current.trim()) flush();
        const marker = listContext?.ordered ? `${(listContext.index += 1)}. ` : '- ';
        current += marker;
        walk(el, listContext);
        flush();
        continue;
      }
      if (tag === 'UL' || tag === 'OL') {
        if (current.trim()) flush();
        walk(el, { ordered: tag === 'OL', index: 0 });
        continue;
      }
      if (BLOCK_TAGS.has(tag)) {
        if (current.trim()) flush();
        walk(el, listContext);
        if (current.trim()) flush();
        continue;
      }
      // Inline element: recurse without breaking the line.
      walk(el, listContext);
    }
  };

  walk(doc.body);
  if (current.trim()) flush();

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
