import { describe, it, expect } from 'vitest';
import {
  buildBackup,
  parseBackup,
  computePreview,
  prepareImport,
  backupFilename,
} from '@/src/import-export/json';
import {
  snippetsToCsv,
  parseCsvText,
  detectDelimiter,
  csvRowsToSnippets,
} from '@/src/import-export/csv';
import { DEFAULT_SETTINGS } from '@/src/domain/defaults';
import type { Snippet } from '@/src/domain/models';

function snippet(overrides: Partial<Snippet> = {}): Snippet {
  return {
    id: crypto.randomUUID(),
    name: 'Snippet',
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

describe('JSON backup', () => {
  it('round-trips through build and parse', () => {
    const s = snippet({ name: 'Alpha' });
    const bundle = buildBackup({ settings: DEFAULT_SETTINGS, folders: [], tags: [], snippets: [s] });
    const text = JSON.stringify(bundle);
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.bundle.snippets[0]!.name).toBe('Alpha');
  });

  it('rejects non-JSON and malformed backups', () => {
    expect(parseBackup('not json').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ format: 'wrong' })).ok).toBe(false);
  });

  it('names the export file by date', () => {
    expect(backupFilename(new Date('2026-07-29T00:00:00Z'))).toBe('text-shortcuts-backup-2026-07-29.json');
  });

  it('computes conflicts against existing snippets', () => {
    const shared = snippet({ name: 'Shared' });
    const bundle = buildBackup({ settings: DEFAULT_SETTINGS, folders: [], tags: [], snippets: [shared, snippet()] });
    const preview = computePreview(bundle, [shared]);
    expect(preview.conflictCount).toBe(1);
    expect(preview.snippetCount).toBe(2);
  });

  it('applies the keep / replace / copy strategies', () => {
    const shared = snippet({ name: 'Shared' });
    const bundle = buildBackup({ settings: DEFAULT_SETTINGS, folders: [], tags: [], snippets: [shared] });

    expect(prepareImport(bundle, [shared], 'keep', false).snippets).toHaveLength(0);
    expect(prepareImport(bundle, [shared], 'replace', false).snippets[0]!.id).toBe(shared.id);

    const copy = prepareImport(bundle, [shared], 'copy', false).snippets[0]!;
    expect(copy.id).not.toBe(shared.id);
    expect(copy.name).toBe('Shared (copy)');
  });

  it('sanitizes imported rich content', () => {
    const evil = snippet({ format: 'rich', sanitizedHtml: '<p>hi<script>alert(1)</script></p>', plainText: 'hi' });
    const bundle = buildBackup({ settings: DEFAULT_SETTINGS, folders: [], tags: [], snippets: [evil] });
    const out = prepareImport(bundle, [], 'copy', false).snippets[0]!;
    expect(out.sanitizedHtml).not.toContain('script');
  });
});

describe('CSV', () => {
  it('round-trips export and parse', () => {
    const s = snippet({ name: 'Greeting', shortcut: ';hi', plainText: 'Hello, world' });
    const csv = snippetsToCsv([s], [], []);
    const rows = parseCsvText(csv, ',');
    expect(rows[0]).toEqual([
      'name',
      'shortcut',
      'content',
      'format',
      'folder',
      'tags',
      'domains',
      'expansion_mode',
      'enabled',
    ]);
    expect(rows[1]![0]).toBe('Greeting');
    expect(rows[1]![2]).toBe('Hello, world');
  });

  it('handles quoted fields containing commas and newlines', () => {
    const rows = parseCsvText('name,content\r\n"a,b","line1\nline2"', ',');
    expect(rows[1]).toEqual(['a,b', 'line1\nline2']);
  });

  it('detects the delimiter', () => {
    expect(detectDelimiter('a;b;c')).toBe(';');
    expect(detectDelimiter('a\tb\tc')).toBe('\t');
    expect(detectDelimiter('a,b,c')).toBe(',');
  });

  it('maps rows to snippets and creates folders and tags', () => {
    const rows = [
      ['Welcome', ';w', 'Hi there', 'Work', 'a|b'],
    ];
    const result = csvRowsToSnippets(rows, { name: 0, shortcut: 1, content: 2, folder: 3, tags: 4 }, { folders: [], tags: [] });
    expect(result.snippets).toHaveLength(1);
    expect(result.snippets[0]!.name).toBe('Welcome');
    expect(result.folders).toHaveLength(1);
    expect(result.tags).toHaveLength(2);
  });

  it('derives the name from the shortcut and skips empty content', () => {
    const rows = [
      ['', ';x', 'content only'],
      ['', '', ''],
    ];
    const result = csvRowsToSnippets(rows, { name: 0, shortcut: 1, content: 2 }, { folders: [], tags: [] });
    expect(result.snippets).toHaveLength(1);
    expect(result.snippets[0]!.name).toBe(';x');
    expect(result.skipped).toBe(1);
  });
});
