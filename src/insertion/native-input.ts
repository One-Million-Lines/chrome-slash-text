/**
 * Insertion adapter for native <input> and <textarea> (spec §9.2).
 *
 * Prefers execCommand('insertText') because it participates in the native undo
 * stack (so Backspace / Ctrl+Z reverts the whole expansion). Falls back to
 * setRangeText when execCommand is unavailable. Native fields receive plain text
 * only.
 */
import { dispatchInputEvent } from './events';
import type { InsertionPayload, InsertionResult, RemovalWindow } from './types';

export function insertIntoNative(
  el: HTMLInputElement | HTMLTextAreaElement,
  window: RemovalWindow,
  payload: InsertionPayload,
): InsertionResult {
  const value = el.value;
  const caret = el.selectionEnd ?? value.length;
  const removeStart = Math.max(0, caret - window.startBack);
  const removeEnd = Math.max(removeStart, caret - window.endBack);
  const text = payload.plainText;

  el.focus();
  el.setSelectionRange(removeStart, removeEnd);

  let inserted = false;
  try {
    // execCommand replaces the current selection and is undoable.
    inserted = el.ownerDocument.execCommand('insertText', false, text);
  } catch {
    inserted = false;
  }

  if (!inserted || el.value === value) {
    // Fallback: direct value manipulation.
    el.setRangeText(text, removeStart, removeEnd, 'end');
    dispatchInputEvent(el, 'insertReplacementText', text);
  }

  const caretPos = removeStart + Math.min(payload.cursorOffset, text.length);
  el.setSelectionRange(caretPos, caretPos);

  return { ok: true, usedRichText: false, fellBackToPlain: payload.format === 'rich' };
}
