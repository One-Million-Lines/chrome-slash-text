import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { insertIntoNative } from '@/src/insertion/native-input';
import { insertIntoContentEditable } from '@/src/insertion/contenteditable';

describe('insertIntoNative', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('replaces a launcher trigger and places the caret', () => {
    const ta = document.createElement('textarea');
    ta.value = 'type /sig';
    document.body.appendChild(ta);
    ta.focus();
    ta.setSelectionRange(9, 9);

    insertIntoNative(ta, { startBack: 4, endBack: 0 }, { format: 'plain', plainText: 'SIGNATURE', cursorOffset: 9 });

    expect(ta.value).toBe('type SIGNATURE');
    expect(ta.selectionStart).toBe(14);
  });

  it('preserves a trailing delimiter for delimiter expansion', () => {
    const input = document.createElement('input');
    input.value = ';sig ';
    document.body.appendChild(input);
    input.focus();
    input.setSelectionRange(5, 5);

    // startBack = shortcut(4) + delimiter(1); endBack = 1 keeps the delimiter.
    insertIntoNative(input, { startBack: 5, endBack: 1 }, { format: 'plain', plainText: 'RESOLVED', cursorOffset: 8 });

    expect(input.value).toBe('RESOLVED ');
  });

  it('uses the plain fallback for rich payloads', () => {
    const ta = document.createElement('textarea');
    ta.value = '/x';
    document.body.appendChild(ta);
    ta.focus();
    ta.setSelectionRange(2, 2);

    const result = insertIntoNative(ta, { startBack: 2, endBack: 0 }, { format: 'rich', plainText: 'plain', html: '<b>x</b>', cursorOffset: 5 });

    expect(ta.value).toBe('plain');
    expect(result.usedRichText).toBe(false);
    expect(result.fellBackToPlain).toBe(true);
  });
});

describe('insertIntoContentEditable', () => {
  let originalExec: typeof document.execCommand;

  beforeEach(() => {
    document.body.innerHTML = '';
    // Force the deterministic Range fallback. jsdom's execCommand is unreliable;
    // the execCommand (undo) path is validated by the Playwright e2e suite.
    originalExec = document.execCommand;
    document.execCommand = () => false;
  });

  afterEach(() => {
    document.execCommand = originalExec;
  });

  function setup(text: string, caret: number) {
    const div = document.createElement('div');
    div.setAttribute('contenteditable', 'true');
    const node = document.createTextNode(text);
    div.appendChild(node);
    document.body.appendChild(div);
    const sel = window.getSelection()!;
    const range = document.createRange();
    range.setStart(node, caret);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    return div;
  }

  it('replaces the trigger with plain text', () => {
    const div = setup('type /sig', 9);
    insertIntoContentEditable(div, { startBack: 4, endBack: 0 }, { format: 'plain', plainText: 'SIG', cursorOffset: 3 });
    expect(div.textContent).toBe('type SIG');
  });

  it('falls back to plain text when rich insertion is unavailable', () => {
    const div = setup('/x', 2);
    const result = insertIntoContentEditable(div, { startBack: 2, endBack: 0 }, { format: 'rich', plainText: 'plain', html: '<b>x</b>', cursorOffset: 5 });
    // jsdom does not honour execCommand('insertHTML'), so we degrade safely.
    expect(div.textContent).toContain('plain');
    expect(result.ok).toBe(true);
  });
});
