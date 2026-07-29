/**
 * Insertion adapter for contenteditable / rich editors (spec §9.3).
 *
 * Never replaces innerHTML or serializes the whole editable region. Operates on
 * a precise trigger Range and prefers execCommand for undo compatibility. Rich
 * insertion is attempted via insertHTML and safely falls back to plain text
 * when the editor does not honour it (detected by a content-length change).
 */
import { dispatchInputEvent } from './events';
import { CURSOR_SENTINEL } from '../domain/tokens';
import type { InsertionPayload, InsertionResult, RemovalWindow } from './types';

function normalizeToText(node: Node, offset: number): { node: Node; offset: number } {
  if (node.nodeType === Node.TEXT_NODE) return { node, offset };
  if (offset > 0 && node.childNodes[offset - 1]) {
    let child: Node = node.childNodes[offset - 1]!;
    while (child.nodeType === Node.ELEMENT_NODE && child.lastChild) child = child.lastChild;
    if (child.nodeType === Node.TEXT_NODE) {
      return { node: child, offset: (child.textContent ?? '').length };
    }
    return { node: child, offset: 0 };
  }
  return { node, offset };
}

/** Move a caret position backward by `count` characters within `root`. */
function moveBackward(
  root: HTMLElement,
  startNode: Node,
  startOffset: number,
  count: number,
): { node: Node; offset: number } {
  const norm = normalizeToText(startNode, startOffset);
  const node = norm.node;
  const offset = norm.offset;
  let remaining = count;

  if (node.nodeType === Node.TEXT_NODE) {
    if (offset >= remaining) return { node, offset: offset - remaining };
    remaining -= offset;
  }

  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  walker.currentNode = node;
  let prev = walker.previousNode();
  while (prev && remaining > 0) {
    const len = (prev.textContent ?? '').length;
    if (len >= remaining) return { node: prev, offset: len - remaining };
    remaining -= len;
    prev = walker.previousNode();
  }
  return prev ? { node: prev, offset: 0 } : { node, offset: 0 };
}

function computeRemovalRange(el: HTMLElement, window: RemovalWindow): Range | null {
  const doc = el.ownerDocument;
  const sel = doc.defaultView?.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const caretRange = sel.getRangeAt(0);
  const caretNode = caretRange.startContainer;
  const caretOffset = caretRange.startOffset;

  const start = moveBackward(el, caretNode, caretOffset, window.startBack);
  const end =
    window.endBack === 0
      ? { node: caretNode, offset: caretOffset }
      : moveBackward(el, caretNode, caretOffset, window.endBack);

  const range = doc.createRange();
  try {
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
  } catch {
    return null;
  }
  return range;
}

function selectRange(el: HTMLElement, range: Range): Selection | null {
  const sel = el.ownerDocument.defaultView?.getSelection();
  if (!sel) return null;
  sel.removeAllRanges();
  sel.addRange(range.cloneRange());
  return sel;
}

function placeCaretAtSentinel(el: HTMLElement): boolean {
  const doc = el.ownerDocument;
  const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let textNode: Text | null = null;
  let index = -1;
  let n = walker.nextNode();
  while (n) {
    const i = (n.textContent ?? '').indexOf(CURSOR_SENTINEL);
    if (i !== -1) {
      textNode = n as Text;
      index = i;
      break;
    }
    n = walker.nextNode();
  }
  if (!textNode || index === -1) return false;

  // Remove the sentinel character and place the caret where it was.
  const content = textNode.textContent ?? '';
  textNode.textContent = content.slice(0, index) + content.slice(index + CURSOR_SENTINEL.length);
  const sel = doc.defaultView?.getSelection();
  const range = doc.createRange();
  range.setStart(textNode, index);
  range.collapse(true);
  sel?.removeAllRanges();
  sel?.addRange(range);
  return true;
}

function insertRich(el: HTMLElement, payload: InsertionPayload): boolean {
  const html = payload.html ?? '';
  const htmlWithMarker = html.includes(CURSOR_SENTINEL) ? html : html + CURSOR_SENTINEL;
  const before = el.textContent?.length ?? 0;
  let ok = false;
  try {
    ok = el.ownerDocument.execCommand('insertHTML', false, htmlWithMarker);
  } catch {
    ok = false;
  }
  const after = el.textContent?.length ?? 0;
  // Success only when the editor actually accepted the fragment (content grew).
  if (ok && after > before) {
    placeCaretAtSentinel(el);
    dispatchInputEvent(el, 'insertReplacementText', null);
    return true;
  }
  // Otherwise leave the trigger selection intact for the plain fallback.
  return false;
}

function insertPlain(el: HTMLElement, triggerRange: Range, payload: InsertionPayload): void {
  const doc = el.ownerDocument;
  const sel = doc.defaultView?.getSelection();
  if (!sel) return;

  const text = payload.plainText;
  const cursor = Math.min(payload.cursorOffset, text.length);
  const before = el.textContent?.length ?? 0;

  // Select the trigger and try execCommand (undo-friendly in real editors).
  selectRange(el, triggerRange);
  let ok = false;
  try {
    ok = doc.execCommand('insertText', false, text);
  } catch {
    ok = false;
  }

  if (ok && sel.isCollapsed && (el.textContent?.length ?? 0) !== before) {
    const backBy = text.length - cursor;
    if (backBy > 0 && sel.rangeCount > 0) {
      const r = sel.getRangeAt(0);
      const pos = moveBackward(el, r.startContainer, r.startOffset, backBy);
      const caret = doc.createRange();
      caret.setStart(pos.node, pos.offset);
      caret.collapse(true);
      sel.removeAllRanges();
      sel.addRange(caret);
    }
    dispatchInputEvent(el, 'insertText', text);
    return;
  }

  // Deterministic fallback: operate on the captured trigger range directly
  // (execCommand may have mutated the live selection as a side effect).
  const range = triggerRange.cloneRange();
  range.deleteContents();
  const node = doc.createTextNode(text);
  range.insertNode(node);
  const caret = doc.createRange();
  caret.setStart(node, cursor);
  caret.collapse(true);
  sel.removeAllRanges();
  sel.addRange(caret);
  dispatchInputEvent(el, 'insertText', text);
}

export function insertIntoContentEditable(
  el: HTMLElement,
  window: RemovalWindow,
  payload: InsertionPayload,
): InsertionResult {
  // Compute the trigger range from the live selection BEFORE focusing — calling
  // focus() can move the caret and invalidate the range.
  const removalRange = computeRemovalRange(el, window);
  if (!removalRange) {
    return { ok: false, usedRichText: false, fellBackToPlain: false, message: 'no-selection' };
  }
  el.focus();
  selectRange(el, removalRange);

  if (payload.format === 'rich' && payload.html) {
    if (insertRich(el, payload)) {
      return { ok: true, usedRichText: true, fellBackToPlain: false };
    }
    // Rich insertion did not take; replace the captured trigger with plain text.
    insertPlain(el, removalRange, payload);
    return { ok: true, usedRichText: false, fellBackToPlain: true };
  }

  insertPlain(el, removalRange, payload);
  return { ok: true, usedRichText: false, fellBackToPlain: payload.format === 'rich' };
}
