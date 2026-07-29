import { describe, it, expect } from 'vitest';
import {
  parseSegments,
  extractTokens,
  countCursorTokens,
  collectFields,
  resolvePlain,
  resolveHtml,
  CURSOR_SENTINEL,
  type ResolvableSnippet,
} from '@/src/domain/tokens';

function snippet(partial: Partial<ResolvableSnippet> & { id: string }): ResolvableSnippet {
  return { shortcut: undefined, plainText: '', sanitizedHtml: undefined, fields: [], ...partial };
}

describe('parseSegments', () => {
  it('splits literals and tokens', () => {
    const segs = parseSegments('Hi {{input:name}}!');
    expect(segs).toHaveLength(3);
    expect(segs[0]).toEqual({ kind: 'literal', text: 'Hi ' });
    expect(segs[1]).toMatchObject({ kind: 'token', token: { type: 'input', key: 'name' } });
    expect(segs[2]).toEqual({ kind: 'literal', text: '!' });
  });

  it('parses datetime formats containing colons', () => {
    const [seg] = parseSegments('{{datetime:YYYY-MM-DD HH:mm}}');
    expect(seg).toMatchObject({ token: { type: 'datetime', format: 'YYYY-MM-DD HH:mm' } });
  });

  it('treats unknown tokens as unknown (kept literally on resolve)', () => {
    const [seg] = parseSegments('{{bogus:thing}}');
    expect(seg).toMatchObject({ token: { type: 'unknown' } });
  });

  it('parses page and selection tokens', () => {
    expect(extractTokens('{{page:url}}')[0]).toMatchObject({ type: 'page', which: 'url' });
    expect(extractTokens('{{selection}}')[0]).toMatchObject({ type: 'selection' });
  });
});

describe('countCursorTokens', () => {
  it('counts cursor tokens', () => {
    expect(countCursorTokens('a{{cursor}}b{{cursor}}')).toBe(2);
    expect(countCursorTokens('none')).toBe(0);
  });
});

describe('collectFields', () => {
  it('collects fields in first-appearance order and dedupes', () => {
    const root = snippet({
      id: 'r',
      plainText: '{{input:first}} {{input:last}} {{input:first}}',
      fields: [
        { kind: 'input', key: 'first', label: 'First', required: true, multiline: false },
        { kind: 'input', key: 'last', label: 'Last', required: false, multiline: false },
      ],
    });
    const { fields, errors } = collectFields(root, () => undefined);
    expect(errors).toHaveLength(0);
    expect(fields.map((f) => f.key)).toEqual(['first', 'last']);
  });

  it('synthesizes a default field when metadata is missing', () => {
    const root = snippet({ id: 'r', plainText: '{{input:city}}' });
    const { fields } = collectFields(root, () => undefined);
    expect(fields[0]).toMatchObject({ kind: 'input', key: 'city' });
  });

  it('walks nested snippets and reports missing references', () => {
    const root = snippet({ id: 'r', plainText: 'Hello {{snippet:sig}}' });
    const { errors } = collectFields(root, () => undefined);
    expect(errors[0]).toMatch(/Missing nested snippet/);
  });

  it('detects circular references', () => {
    const a = snippet({ id: 'a', shortcut: 'a', plainText: '{{snippet:b}}' });
    const b = snippet({ id: 'b', shortcut: 'b', plainText: '{{snippet:a}}' });
    const lookup = (s: string) => (s === 'a' ? a : s === 'b' ? b : undefined);
    const { errors } = collectFields(a, lookup);
    expect(errors.some((e) => /Circular/.test(e))).toBe(true);
  });
});

describe('resolvePlain', () => {
  const ctx = {
    fieldValues: { name: 'Alex' },
    now: new Date('2026-07-29T10:30:00Z'),
    locale: 'en-US',
    timezone: 'UTC',
    pageTitle: 'My Page',
    pageUrl: 'https://example.com/',
    selection: 'selected',
    lookup: () => undefined,
  };

  it('substitutes field, date, page, and selection tokens', () => {
    const root = snippet({
      id: 'r',
      plainText: 'Hi {{input:name}} on {{date:YYYY-MM-DD}} at {{page:title}} sel={{selection}}',
    });
    const { plainText } = resolvePlain(root, ctx);
    expect(plainText).toBe('Hi Alex on 2026-07-29 at My Page sel=selected');
  });

  it('computes the cursor offset and strips the cursor token', () => {
    const root = snippet({ id: 'r', plainText: 'ab{{cursor}}cd' });
    const { plainText, cursorOffset } = resolvePlain(root, ctx);
    expect(plainText).toBe('abcd');
    expect(cursorOffset).toBe(2);
  });

  it('defaults the cursor to the end when no token is present', () => {
    const root = snippet({ id: 'r', plainText: 'abcd' });
    expect(resolvePlain(root, ctx).cursorOffset).toBe(4);
  });

  it('resolves nested snippets', () => {
    const child = snippet({ id: 'c', shortcut: 'sig', plainText: 'Best, Alex' });
    const root = snippet({ id: 'r', plainText: 'Text. {{snippet:sig}}' });
    const { plainText } = resolvePlain(root, { ...ctx, lookup: (s) => (s === 'sig' ? child : undefined) });
    expect(plainText).toBe('Text. Best, Alex');
  });

  it('keeps unknown tokens literally', () => {
    const root = snippet({ id: 'r', plainText: 'x {{weird}} y' });
    expect(resolvePlain(root, ctx).plainText).toBe('x {{weird}} y');
  });
});

describe('resolveHtml', () => {
  const ctx = {
    fieldValues: { name: '<b>Alex</b>' },
    now: new Date('2026-07-29T10:30:00Z'),
    locale: 'en-US',
    timezone: 'UTC',
    pageTitle: 'T',
    pageUrl: 'u',
    selection: '',
    lookup: () => undefined,
  };

  it('html-escapes field values', () => {
    const root = snippet({ id: 'r', format: 'rich', sanitizedHtml: '<p>Hi {{input:name}}</p>', plainText: 'Hi {{input:name}}' } as never);
    const { html } = resolveHtml(root, ctx);
    expect(html).toContain('&lt;b&gt;Alex&lt;/b&gt;');
    expect(html).not.toContain('<b>Alex</b>');
  });

  it('inserts the cursor sentinel', () => {
    const root = snippet({ id: 'r', sanitizedHtml: '<p>a{{cursor}}b</p>', plainText: 'a{{cursor}}b' });
    const { html } = resolveHtml(root, ctx);
    expect(html).toContain(CURSOR_SENTINEL);
  });
});
