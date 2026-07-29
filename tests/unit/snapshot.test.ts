import { describe, it, expect } from 'vitest';
import { buildHostSnapshot, toSnapshotEntry } from '@/src/domain/snapshot';
import { DEFAULT_SETTINGS } from '@/src/domain/defaults';
import type { Snippet, Tag } from '@/src/domain/models';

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

describe('toSnapshotEntry', () => {
  it('produces a compact single-line preview and search text', () => {
    const entry = toSnapshotEntry(snippet({ name: 'Greeting', plainText: 'line one\nline two' }), ['work']);
    expect(entry.preview).toBe('line one line two');
    expect(entry.searchText).toContain('greeting');
    expect(entry.searchText).toContain('work');
  });

  it('flags fill fields from tokens', () => {
    const entry = toSnapshotEntry(snippet({ plainText: 'Hi {{input:name}}' }), []);
    expect(entry.hasFields).toBe(true);
  });
});

describe('buildHostSnapshot', () => {
  const tags: Tag[] = [{ id: 't1', name: 'work', createdAt: '', updatedAt: '' }];

  it('includes global and matching-domain snippets, excludes others and disabled', () => {
    const snippets = [
      snippet({ name: 'Global' }),
      snippet({ name: 'Scoped', scope: { kind: 'domains', domains: ['example.com'] } }),
      snippet({ name: 'Other', scope: { kind: 'domains', domains: ['other.com'] } }),
      snippet({ name: 'Disabled', enabled: false }),
    ];
    const snap = buildHostSnapshot({
      snippets,
      tags,
      settings: DEFAULT_SETTINGS,
      host: 'example.com',
      dataRevision: 5,
      paused: false,
      disabled: false,
    });
    const names = snap.entries.map((e) => e.name).sort();
    expect(names).toEqual(['Global', 'Scoped']);
    expect(snap.dataRevision).toBe(5);
    expect(snap.entries.find((e) => e.name === 'Scoped')!.domainScoped).toBe(true);
  });

  it('exposes only the settings subset needed by content scripts', () => {
    const snap = buildHostSnapshot({
      snippets: [],
      tags: [],
      settings: DEFAULT_SETTINGS,
      host: 'x.com',
      dataRevision: 1,
      paused: true,
      disabled: false,
    });
    expect(snap.settings.launcherCharacter).toBe('/');
    expect(snap.paused).toBe(true);
    expect('disabledHosts' in snap.settings).toBe(false);
  });
});
