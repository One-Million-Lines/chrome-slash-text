import { describe, it, expect } from 'vitest';
import {
  shouldActivateLauncher,
  extractLauncherQuery,
  findDirectMatch,
  rankLauncherEntries,
  findShortcutCollision,
} from '@/src/domain/matching';
import type { SnippetSnapshotEntry } from '@/src/domain/models';

function entry(partial: Partial<SnippetSnapshotEntry> & { id: string; name: string }): SnippetSnapshotEntry {
  return {
    shortcut: undefined,
    format: 'plain',
    favorite: false,
    scopeKind: 'global',
    domainScoped: false,
    expansionMode: 'launcher_only',
    caseSensitive: false,
    hasFields: false,
    preview: '',
    searchText: `${partial.name} ${partial.shortcut ?? ''}`.toLowerCase(),
    ...partial,
  };
}

describe('shouldActivateLauncher', () => {
  it('activates at the start of the field', () => {
    expect(shouldActivateLauncher('/', '/', false)).toBe(true);
  });

  it('activates after whitespace or newline', () => {
    expect(shouldActivateLauncher('hello /', '/', false)).toBe(true);
    expect(shouldActivateLauncher('line\n/', '/', false)).toBe(true);
  });

  it('does not activate after a letter, number, slash, or colon', () => {
    expect(shouldActivateLauncher('word/', '/', false)).toBe(false);
    expect(shouldActivateLauncher('123/', '/', false)).toBe(false);
    expect(shouldActivateLauncher('http:/', '/', false)).toBe(false);
    expect(shouldActivateLauncher('path//', '/', false)).toBe(false);
  });

  it('never activates during IME composition', () => {
    expect(shouldActivateLauncher('/', '/', true)).toBe(false);
  });
});

describe('extractLauncherQuery', () => {
  it('returns the text after the launcher character', () => {
    expect(extractLauncherQuery('hello /sig', '/')).toEqual({ query: 'sig', triggerOffset: 6 });
  });

  it('returns null when whitespace ends the token', () => {
    expect(extractLauncherQuery('/sig now', '/')).toBeNull();
  });

  it('returns null when there is no launcher character', () => {
    expect(extractLauncherQuery('hello', '/')).toBeNull();
  });
});

describe('findDirectMatch', () => {
  const entries = [
    entry({ id: '1', name: 'Signature', shortcut: ';sig', expansionMode: 'delimiter' }),
    entry({ id: '2', name: 'Address', shortcut: 'addr', expansionMode: 'immediate' }),
    entry({ id: '3', name: 'Launcher only', shortcut: 'lo', expansionMode: 'launcher_only' }),
  ];
  const delimiters = [' ', '.', '\n'];

  it('matches a delimiter-triggered shortcut', () => {
    const match = findDirectMatch('type ;sig ', entries, delimiters);
    expect(match?.entry.id).toBe('1');
    expect(match?.delimiter).toBe(' ');
    expect('type ;sig '.slice(match!.matchStart, match!.matchEnd)).toBe(';sig');
  });

  it('matches an immediate shortcut without a delimiter', () => {
    const match = findDirectMatch('addr', entries, delimiters);
    expect(match?.entry.id).toBe('2');
    expect(match?.delimiter).toBeNull();
  });

  it('does not match launcher_only shortcuts', () => {
    expect(findDirectMatch('lo ', entries, delimiters)).toBeNull();
  });

  it('does not expand mid-word', () => {
    expect(findDirectMatch('xaddr', entries, delimiters)).toBeNull();
  });

  it('returns null when nothing matches', () => {
    expect(findDirectMatch('nothing ', entries, delimiters)).toBeNull();
  });

  it('respects case sensitivity', () => {
    const cs = [entry({ id: '4', name: 'CS', shortcut: 'Foo', expansionMode: 'immediate', caseSensitive: true })];
    expect(findDirectMatch('foo', cs, delimiters)).toBeNull();
    expect(findDirectMatch('Foo', cs, delimiters)?.entry.id).toBe('4');
  });
});

describe('rankLauncherEntries', () => {
  const entries = [
    entry({ id: 'a', name: 'Apple', shortcut: 'app', favorite: false }),
    entry({ id: 'b', name: 'Banana', shortcut: 'ban', favorite: true }),
    entry({ id: 'c', name: 'Apricot', shortcut: 'apr', favorite: false }),
  ];

  it('shows favorites first for an empty query', () => {
    const ranked = rankLauncherEntries(entries, '');
    expect(ranked[0]!.id).toBe('b');
  });

  it('ranks prefix matches on shortcut highest', () => {
    const ranked = rankLauncherEntries(entries, 'app');
    expect(ranked[0]!.id).toBe('a');
  });

  it('limits results', () => {
    const many = Array.from({ length: 20 }, (_, i) => entry({ id: `x${i}`, name: `Item ${i}` }));
    expect(rankLauncherEntries(many, '', 8)).toHaveLength(8);
  });

  it('excludes non-matching entries', () => {
    expect(rankLauncherEntries(entries, 'zzz')).toHaveLength(0);
  });
});

describe('findShortcutCollision', () => {
  const base = {
    id: 'new',
    shortcut: 'sig',
    caseSensitive: false,
    expansionMode: 'delimiter',
    scopeGlobal: true,
    domains: [] as string[],
  };

  it('detects a collision with an overlapping enabled snippet', () => {
    const others = [
      { id: 'x', shortcut: 'sig', enabled: true, caseSensitive: false, expansionMode: 'delimiter', scopeGlobal: true, domains: [] },
    ];
    expect(findShortcutCollision(base, others)).toBe(true);
  });

  it('ignores launcher_only snippets', () => {
    const others = [
      { id: 'x', shortcut: 'sig', enabled: true, caseSensitive: false, expansionMode: 'launcher_only', scopeGlobal: true, domains: [] },
    ];
    expect(findShortcutCollision(base, others)).toBe(false);
  });

  it('ignores non-overlapping domains', () => {
    const scoped = { ...base, scopeGlobal: false, domains: ['a.com'] };
    const others = [
      { id: 'x', shortcut: 'sig', enabled: true, caseSensitive: false, expansionMode: 'delimiter', scopeGlobal: false, domains: ['b.com'] },
    ];
    expect(findShortcutCollision(scoped, others)).toBe(false);
  });
});
