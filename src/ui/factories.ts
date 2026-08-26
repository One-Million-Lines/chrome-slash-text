import type { ExpansionMode, Folder, Settings, Snippet, Tag } from '../domain/models';
import { newId, nowIso } from '../domain/ids';
import { t } from '../utils/i18n';

export function createSnippet(settings: Settings, overrides: Partial<Snippet> = {}): Snippet {
  const now = nowIso();
  return {
    id: newId(),
    name: '',
    shortcut: undefined,
    format: 'plain',
    plainText: '',
    sanitizedHtml: undefined,
    fields: [],
    folderId: undefined,
    tagIds: [],
    favorite: false,
    enabled: true,
    scope: { kind: 'global', domains: [] },
    expansion: {
      mode: settings.defaultExpansionMode as ExpansionMode,
      caseSensitive: settings.defaultCaseSensitive,
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function createFolder(name: string, order = 0): Folder {
  const now = nowIso();
  return { id: newId(), name, order, createdAt: now, updatedAt: now };
}

export function createTag(name: string): Tag {
  const now = nowIso();
  return { id: newId(), name, createdAt: now, updatedAt: now };
}

export function duplicateSnippet(snippet: Snippet): Snippet {
  const now = nowIso();
  return {
    ...snippet,
    id: newId(),
    name: `${snippet.name} (${t('snippetCopySuffix')})`,
    shortcut: undefined,
    createdAt: now,
    updatedAt: now,
  };
}
