import { describe, it, expect } from 'vitest';
import { snippetSchema, settingsSchema, shortcutSchema, domainPatternSchema, fieldKeySchema } from '@/src/domain/schemas';
import { DEFAULT_SETTINGS } from '@/src/domain/defaults';
import type { Snippet } from '@/src/domain/models';

function validSnippet(overrides: Partial<Snippet> = {}): Snippet {
  return {
    id: crypto.randomUUID(),
    name: 'Test',
    format: 'plain',
    plainText: 'Hello world',
    fields: [],
    tagIds: [],
    favorite: false,
    enabled: true,
    scope: { kind: 'global', domains: [] },
    expansion: { mode: 'launcher_only', caseSensitive: false },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('shortcutSchema', () => {
  it('accepts valid shortcuts', () => {
    expect(shortcutSchema.safeParse(';sig').success).toBe(true);
  });
  it('rejects whitespace and slash', () => {
    expect(shortcutSchema.safeParse('a b').success).toBe(false);
    expect(shortcutSchema.safeParse('/').success).toBe(false);
  });
});

describe('domainPatternSchema', () => {
  it('accepts hosts and wildcards', () => {
    expect(domainPatternSchema.safeParse('example.com').success).toBe(true);
    expect(domainPatternSchema.safeParse('*.example.com').success).toBe(true);
  });
  it('rejects schemes, paths, and bare tlds', () => {
    expect(domainPatternSchema.safeParse('https://x.com').success).toBe(false);
    expect(domainPatternSchema.safeParse('x.com/path').success).toBe(false);
    expect(domainPatternSchema.safeParse('*.com').success).toBe(false);
  });
});

describe('fieldKeySchema', () => {
  it('enforces the key grammar', () => {
    expect(fieldKeySchema.safeParse('first_name').success).toBe(true);
    expect(fieldKeySchema.safeParse('1name').success).toBe(false);
    expect(fieldKeySchema.safeParse('Name').success).toBe(false);
  });
});

describe('snippetSchema', () => {
  it('accepts a valid snippet', () => {
    expect(snippetSchema.safeParse(validSnippet()).success).toBe(true);
  });

  it('requires content or a field', () => {
    const empty = validSnippet({ plainText: '   ', fields: [] });
    expect(snippetSchema.safeParse(empty).success).toBe(false);
  });

  it('accepts an empty body when a field is present', () => {
    const withField = validSnippet({
      plainText: '',
      fields: [{ kind: 'input', key: 'a', label: 'A', required: false, multiline: false }],
    });
    expect(snippetSchema.safeParse(withField).success).toBe(true);
  });

  it('rejects an invalid name length', () => {
    expect(snippetSchema.safeParse(validSnippet({ name: '' })).success).toBe(false);
    expect(snippetSchema.safeParse(validSnippet({ name: 'x'.repeat(200) })).success).toBe(false);
  });
});

describe('settingsSchema', () => {
  it('accepts the defaults', () => {
    expect(settingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
  });
});
