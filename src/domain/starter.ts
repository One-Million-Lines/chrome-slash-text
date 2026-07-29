/**
 * Loads packaged starter snippets from the extension bundle (never the network)
 * and converts them into full Snippet records. Auto-generates fill fields from
 * {{input:*}} / {{select:*}} tokens so they appear in the editor.
 */
import type { ExpansionMode, FillField, Snippet, SnippetFormat } from './models';
import { newId, nowIso } from './ids';
import { extractTokens } from './tokens';

interface StarterDef {
  name: string;
  shortcut?: string;
  format: SnippetFormat;
  plainText: string;
  expansionMode: ExpansionMode;
}

function labelize(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function fieldsFromContent(plainText: string): FillField[] {
  const fields: FillField[] = [];
  const seen = new Set<string>();
  for (const token of extractTokens(plainText)) {
    if ((token.type === 'input' || token.type === 'select') && token.key && !seen.has(token.key)) {
      seen.add(token.key);
      if (token.type === 'input') {
        fields.push({ kind: 'input', key: token.key, label: labelize(token.key), required: false, multiline: false });
      } else {
        fields.push({ kind: 'select', key: token.key, label: labelize(token.key), options: [{ label: 'Option 1', value: 'Option 1' }], required: false });
      }
    }
  }
  return fields;
}

export function starterDefToSnippet(def: StarterDef): Snippet {
  const now = nowIso();
  return {
    id: newId(),
    name: def.name,
    shortcut: def.shortcut,
    format: def.format,
    plainText: def.plainText,
    fields: fieldsFromContent(def.plainText),
    tagIds: [],
    favorite: false,
    enabled: true,
    scope: { kind: 'global', domains: [] },
    expansion: { mode: def.expansionMode, caseSensitive: false },
    createdAt: now,
    updatedAt: now,
  };
}

export async function loadStarterSnippets(): Promise<Snippet[]> {
  const url = chrome.runtime.getURL('starter-snippets.json');
  const res = await fetch(url);
  const data = (await res.json()) as { snippets: StarterDef[] };
  return data.snippets.map(starterDefToSnippet);
}
