import { describe, it, expect } from 'vitest';
import { sanitizeHtml, htmlToPlainText } from '@/src/utils/sanitize';

describe('sanitizeHtml', () => {
  it('keeps allowed formatting tags', () => {
    const html = '<p>Hello <strong>bold</strong> <em>italic</em></p><ul><li>one</li></ul>';
    expect(sanitizeHtml(html)).toBe(html);
  });

  it('strips scripts and event handlers', () => {
    const out = sanitizeHtml('<p onclick="evil()">hi</p><script>alert(1)</script>');
    expect(out).not.toContain('script');
    expect(out).not.toContain('onclick');
    expect(out).toContain('hi');
  });

  it('removes images and styles', () => {
    const out = sanitizeHtml('<img src="x"><p style="color:red">t</p>');
    expect(out).not.toContain('<img');
    expect(out).not.toContain('style');
  });

  it('hardens links and drops unsafe schemes', () => {
    const safe = sanitizeHtml('<a href="https://example.com">x</a>');
    expect(safe).toContain('rel="noopener noreferrer"');
    expect(safe).toContain('target="_blank"');

    const unsafe = sanitizeHtml('<a href="javascript:alert(1)">x</a>');
    expect(unsafe).not.toContain('javascript:');
  });

  it('allows mailto links', () => {
    expect(sanitizeHtml('<a href="mailto:a@b.com">mail</a>')).toContain('mailto:a@b.com');
  });
});

describe('htmlToPlainText', () => {
  it('converts paragraphs and breaks to newlines', () => {
    expect(htmlToPlainText('<p>one</p><p>two</p>')).toBe('one\ntwo');
    expect(htmlToPlainText('a<br>b')).toBe('a\nb');
  });

  it('renders lists with markers', () => {
    expect(htmlToPlainText('<ul><li>a</li><li>b</li></ul>')).toBe('- a\n- b');
    expect(htmlToPlainText('<ol><li>a</li><li>b</li></ol>')).toBe('1. a\n2. b');
  });

  it('keeps inline formatting as text', () => {
    expect(htmlToPlainText('<p>Hi <strong>there</strong></p>')).toBe('Hi there');
  });
});
