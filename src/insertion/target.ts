/**
 * Editable target discovery and bounded caret-context reading (spec §9.1, §6.4).
 *
 * Uses composedPath so targets inside open shadow roots are found. Only a
 * bounded region immediately before the caret is ever read — never the whole
 * document.
 */
import { getEditableKind, type EditableKind } from '../privacy/sensitive-fields';

export type { EditableKind };

export interface EditableTarget {
  element: HTMLElement;
  kind: EditableKind;
}

/** Find the first editable element along an event's composed path. */
export function findEditableInPath(path: EventTarget[]): EditableTarget | null {
  for (const node of path) {
    if (!(node instanceof Element)) continue;
    const kind = getEditableKind(node);
    if (kind) return { element: node as HTMLElement, kind };
  }
  return null;
}

/** Pierce shadow roots to find the truly focused element. */
export function getDeepActiveElement(doc: Document = document): Element | null {
  let active: Element | null = doc.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

/** Resolve the active editable target, piercing shadow roots. */
export function getActiveEditable(doc: Document = document): EditableTarget | null {
  const active = getDeepActiveElement(doc);
  if (!active) return null;
  const kind = getEditableKind(active);
  return kind ? { element: active as HTMLElement, kind } : null;
}

export interface CaretContext {
  /** Bounded text immediately before the caret. */
  before: string;
  /** True when the selection is collapsed (a plain caret, not a range). */
  collapsed: boolean;
}

function readNativeBeforeCaret(
  el: HTMLInputElement | HTMLTextAreaElement,
  maxLen: number,
): CaretContext {
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? start;
  const from = Math.max(0, start - maxLen);
  return { before: el.value.slice(from, start), collapsed: start === end };
}

function readContentEditableBeforeCaret(el: HTMLElement, maxLen: number): CaretContext {
  const sel = el.ownerDocument.defaultView?.getSelection();
  if (!sel || sel.rangeCount === 0) return { before: '', collapsed: true };
  const range = sel.getRangeAt(0);
  const collapsed = sel.isCollapsed;

  // Walk backward from the caret across text nodes within the editable root.
  let text = '';
  let node: Node | null = range.startContainer;
  let offset = range.startOffset;

  if (node.nodeType === Node.ELEMENT_NODE) {
    // Caret sits between child nodes; step into the child before the offset.
    const child = node.childNodes[offset - 1] ?? null;
    node = child;
    offset = child?.textContent?.length ?? 0;
  }

  while (node && text.length < maxLen) {
    if (node.nodeType === Node.TEXT_NODE) {
      const chunk = (node.textContent ?? '').slice(0, offset);
      text = chunk + text;
    } else if (isBlockBoundary(node)) {
      break; // do not read across block boundaries
    }
    const prev = previousTextishNode(node, el);
    if (!prev) break;
    node = prev;
    offset = node.textContent?.length ?? 0;
  }

  return { before: text.slice(-maxLen), collapsed };
}

function isBlockBoundary(node: Node): boolean {
  if (node.nodeType !== Node.ELEMENT_NODE) return false;
  const tag = (node as Element).tagName;
  return tag === 'BR' || tag === 'P' || tag === 'DIV' || tag === 'LI';
}

function previousTextishNode(node: Node, root: HTMLElement): Node | null {
  if (node === root) return null;
  if (node.previousSibling) {
    let n: Node = node.previousSibling;
    while (n.lastChild) n = n.lastChild;
    return n;
  }
  const parent = node.parentNode;
  if (!parent || parent === root) return null;
  return parent;
}

/** Read the bounded caret context for a target. */
export function readBeforeCaret(target: EditableTarget, maxLen: number): CaretContext {
  if (target.kind === 'contenteditable') {
    return readContentEditableBeforeCaret(target.element, maxLen);
  }
  return readNativeBeforeCaret(target.element as HTMLInputElement | HTMLTextAreaElement, maxLen);
}
