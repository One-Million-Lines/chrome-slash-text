/**
 * High-level insertion entry point. Sanitizes rich HTML immediately before
 * insertion (defense in depth) and dispatches to the correct adapter.
 */
import { insertIntoNative } from './native-input';
import { insertIntoContentEditable } from './contenteditable';
import { sanitizeHtml } from '../utils/sanitize';
import type { EditableTarget } from './target';
import type { InsertionPayload, InsertionResult, RemovalWindow } from './types';

export type { InsertionPayload, InsertionResult, RemovalWindow };

export function insertResolved(
  target: EditableTarget,
  window: RemovalWindow,
  payload: InsertionPayload,
): InsertionResult {
  let safe = payload;
  if (payload.format === 'rich' && payload.html) {
    // Re-sanitize right before insertion. The cursor sentinel is a plain text
    // character, so it survives sanitization.
    safe = { ...payload, html: sanitizeHtml(payload.html) };
  }

  if (target.kind === 'contenteditable') {
    return insertIntoContentEditable(target.element, window, safe);
  }
  return insertIntoNative(
    target.element as HTMLInputElement | HTMLTextAreaElement,
    window,
    safe,
  );
}
