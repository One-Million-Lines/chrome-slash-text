/**
 * Manager search, filtering, and sorting (spec §6.8). Framework-independent so
 * it can be unit-tested. Uses Fuse.js for fuzzy matching across snippet fields.
 */
import Fuse from 'fuse.js';
import type { Folder, Snippet, Tag } from '../domain/models';

export type StatusFilter = 'all' | 'favorites' | 'disabled';
export type ScopeFilter = 'all' | 'global' | 'site';
export type FormatFilter = 'all' | 'plain' | 'rich';
export type SortKey = 'name' | 'updated' | 'shortcut';

export interface SnippetFilters {
  query: string;
  status: StatusFilter;
  folderId: string | null;
  tagId: string | null;
  scope: ScopeFilter;
  format: FormatFilter;
  hasFields: boolean;
  sort: SortKey;
}

export const DEFAULT_FILTERS: SnippetFilters = {
  query: '',
  status: 'all',
  folderId: null,
  tagId: null,
  scope: 'all',
  format: 'all',
  hasFields: false,
  sort: 'name',
};

interface SearchDoc {
  snippet: Snippet;
  name: string;
  shortcut: string;
  content: string;
  folder: string;
  tags: string;
  domains: string;
}

function toDoc(snippet: Snippet, folders: Map<string, string>, tags: Map<string, string>): SearchDoc {
  return {
    snippet,
    name: snippet.name,
    shortcut: snippet.shortcut ?? '',
    content: snippet.plainText,
    folder: snippet.folderId ? (folders.get(snippet.folderId) ?? '') : '',
    tags: snippet.tagIds.map((id) => tags.get(id) ?? '').join(' '),
    domains: snippet.scope.domains.join(' '),
  };
}

function applyFilters(snippet: Snippet, filters: SnippetFilters): boolean {
  if (filters.status === 'favorites' && !snippet.favorite) return false;
  if (filters.status === 'disabled' && snippet.enabled) return false;
  if (filters.folderId && snippet.folderId !== filters.folderId) return false;
  if (filters.tagId && !snippet.tagIds.includes(filters.tagId)) return false;
  if (filters.scope === 'global' && snippet.scope.kind !== 'global') return false;
  if (filters.scope === 'site' && snippet.scope.kind !== 'domains') return false;
  if (filters.format !== 'all' && snippet.format !== filters.format) return false;
  if (filters.hasFields && snippet.fields.length === 0 && !/\{\{\s*(input|select)\s*:/.test(snippet.plainText))
    return false;
  return true;
}

function sortSnippets(list: Snippet[], sort: SortKey): Snippet[] {
  const sorted = [...list];
  switch (sort) {
    case 'updated':
      sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      break;
    case 'shortcut':
      sorted.sort((a, b) => (a.shortcut ?? '').localeCompare(b.shortcut ?? ''));
      break;
    default:
      sorted.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }
  return sorted;
}

export function filterSnippets(
  snippets: Snippet[],
  filters: SnippetFilters,
  folders: Folder[],
  tags: Tag[],
): Snippet[] {
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));
  const tagMap = new Map(tags.map((t) => [t.id, t.name]));

  const base = snippets.filter((s) => applyFilters(s, filters));

  const query = filters.query.trim();
  if (query) {
    const docs = base.map((s) => toDoc(s, folderMap, tagMap));
    const fuse = new Fuse(docs, {
      includeScore: true,
      threshold: 0.4,
      ignoreLocation: true,
      keys: [
        { name: 'name', weight: 3 },
        { name: 'shortcut', weight: 3 },
        { name: 'tags', weight: 2 },
        { name: 'folder', weight: 1 },
        { name: 'domains', weight: 1 },
        { name: 'content', weight: 1 },
      ],
    });
    return fuse.search(query).map((r) => r.item.snippet);
  }

  return sortSnippets(base, filters.sort);
}
