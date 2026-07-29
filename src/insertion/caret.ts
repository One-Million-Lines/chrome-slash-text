/**
 * Caret geometry for launcher placement.
 *
 * For contenteditable/rich targets we use the live Selection range rectangle.
 * For native input/textarea elements there is no direct caret rect API, so we
 * use the well-known "mirror div" technique: clone the element's text metrics
 * into an off-screen div and measure a marker at the caret index.
 */

const MIRRORED_PROPS = [
  'boxSizing',
  'width',
  'height',
  'overflowX',
  'overflowY',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'fontStretch',
  'fontSize',
  'fontSizeAdjust',
  'lineHeight',
  'fontFamily',
  'textAlign',
  'textTransform',
  'textIndent',
  'textDecoration',
  'letterSpacing',
  'wordSpacing',
  'tabSize',
  'whiteSpace',
] as const;

function getNativeCaretRect(el: HTMLInputElement | HTMLTextAreaElement): DOMRect | null {
  const doc = el.ownerDocument;
  const win = doc.defaultView;
  if (!win) return null;

  const style = win.getComputedStyle(el);
  const isInput = el.tagName === 'INPUT';

  const div = doc.createElement('div');
  for (const prop of MIRRORED_PROPS) {
    div.style[prop] = style[prop];
  }
  div.style.position = 'absolute';
  div.style.visibility = 'hidden';
  div.style.whiteSpace = isInput ? 'nowrap' : 'pre-wrap';
  div.style.wordWrap = 'break-word';
  div.style.top = '0';
  div.style.left = '-9999px';

  const caretIndex = el.selectionStart ?? el.value.length;
  const textBefore = el.value.substring(0, caretIndex);
  div.textContent = isInput ? textBefore.replace(/\s/g, '\u00a0') : textBefore;

  const marker = doc.createElement('span');
  marker.textContent = el.value.substring(caretIndex) || '.';
  div.appendChild(marker);
  doc.body.appendChild(div);

  const elRect = el.getBoundingClientRect();
  const markerRect = marker.getBoundingClientRect();
  const divRect = div.getBoundingClientRect();

  const top = elRect.top + (markerRect.top - divRect.top) - el.scrollTop;
  const left = elRect.left + (markerRect.left - divRect.left) - el.scrollLeft;
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2 || 16;

  doc.body.removeChild(div);

  return new DOMRect(left, top, 0, lineHeight);
}

/**
 * Best-effort caret rectangle in viewport coordinates. Returns null when it
 * cannot be measured (callers should then anchor to the element itself).
 */
export function getCaretRect(el: HTMLElement, kind: 'input' | 'textarea' | 'contenteditable'): DOMRect | null {
  try {
    if (kind === 'input' || kind === 'textarea') {
      return getNativeCaretRect(el as HTMLInputElement | HTMLTextAreaElement);
    }
    const sel = el.ownerDocument.defaultView?.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0).cloneRange();
      let rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        // Collapsed range at a node boundary yields an empty rect; use a marker.
        const marker = el.ownerDocument.createElement('span');
        marker.textContent = '\u200b';
        range.insertNode(marker);
        rect = marker.getBoundingClientRect();
        marker.parentNode?.removeChild(marker);
      }
      if (rect.width !== 0 || rect.height !== 0 || rect.top !== 0) return rect;
    }
  } catch {
    // fall through
  }
  return null;
}
