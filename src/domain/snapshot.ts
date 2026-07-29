/**
 * Build the compact, host-filtered snapshot delivered to content scripts.
 * Only fields required for matching and insertion are included — never the full
 * snippet body beyond a short preview and search text.
 */
import type {
  HostSnapshot,
  Settings,
  Snippet,
  SnippetSnapshotEntry,
  Tag,
} from './models';
import { scopeAppliesToHost } from './scopes';

function singleLinePreview(text: string, max = 80): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed.length > max ? `${collapsed.slice(0, max - 1)}…` : collapsed;
}

function hasFillFields(snippet: Snippet): boolean {
  if (snippet.fields.length > 0) return true;
  return /\{\{\s*(input|select)\s*:/.test(snippet.plainText);
}

export function toSnapshotEntry(snippet: Snippet, tagNames: string[]): SnippetSnapshotEntry {
  return {
    id: snippet.id,
    name: snippet.name,
    shortcut: snippet.shortcut,
    format: snippet.format,
    favorite: snippet.favorite,
    scopeKind: snippet.scope.kind,
    domainScoped: snippet.scope.kind === 'domains',
    expansionMode: snippet.expansion.mode,
    caseSensitive: snippet.expansion.caseSensitive,
    delimiterOverride: snippet.expansion.delimiterOverride,
    hasFields: hasFillFields(snippet),
    preview: singleLinePreview(snippet.plainText),
    searchText: [snippet.name, snippet.shortcut ?? '', ...tagNames, snippet.plainText]
      .join(' ')
      .toLowerCase(),
  };
}

export function buildHostSnapshot(params: {
  snippets: Snippet[];
  tags: Tag[];
  settings: Settings;
  host: string;
  dataRevision: number;
  paused: boolean;
  disabled: boolean;
}): HostSnapshot {
  const { snippets, tags, settings, host, dataRevision, paused, disabled } = params;
  const tagNameById = new Map(tags.map((t) => [t.id, t.name] as const));

  const entries: SnippetSnapshotEntry[] = snippets
    .filter((s) => s.enabled && scopeAppliesToHost(s.scope, host))
    .map((s) =>
      toSnapshotEntry(
        s,
        s.tagIds.map((id) => tagNameById.get(id) ?? '').filter(Boolean),
      ),
    );

  return {
    dataRevision,
    host,
    paused,
    disabled,
    settings: {
      enabledGlobally: settings.enabledGlobally,
      launcherCharacter: settings.launcherCharacter,
      openLauncherOnEmptyQuery: settings.openLauncherOnEmptyQuery,
      selectWithTab: settings.selectWithTab,
      delimiters: settings.delimiters,
      preserveDelimiter: settings.preserveDelimiter,
      preserveTabAfterExpansion: settings.preserveTabAfterExpansion,
      disableInTelephoneFields: settings.disableInTelephoneFields,
      disableInEmailFields: settings.disableInEmailFields,
      disableInNumericFields: settings.disableInNumericFields,
      locale: settings.locale,
      timezone: settings.timezone,
      theme: settings.theme,
    },
    entries,
  };
}
