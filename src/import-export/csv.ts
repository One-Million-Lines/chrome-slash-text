/**
 * CSV import / export (spec §6.13).
 *
 * Export uses UTF-8 with a fixed column order. Import previews rows, supports
 * comma / semicolon / tab delimiters, requires content, and treats every cell
 * as literal plain text — spreadsheet formulas and HTML are never interpreted.
 */
import type { Folder, Snippet, Tag } from '../domain/models';
import { newId, nowIso } from '../domain/ids';
import { t } from '../utils/i18n';

export const CSV_COLUMNS = [
  'name',
  'shortcut',
  'content',
  'format',
  'folder',
  'tags',
  'domains',
  'expansion_mode',
  'enabled',
] as const;

export const MAX_CSV_IMPORT_BYTES = 5 * 1024 * 1024;

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function snippetsToCsv(snippets: Snippet[], folders: Folder[], tags: Tag[]): string {
  const folderName = new Map(folders.map((f) => [f.id, f.name]));
  const tagName = new Map(tags.map((t) => [t.id, t.name]));
  const lines = [CSV_COLUMNS.join(',')];
  for (const s of snippets) {
    const row = [
      s.name,
      s.shortcut ?? '',
      s.plainText,
      s.format,
      s.folderId ? (folderName.get(s.folderId) ?? '') : '',
      s.tagIds.map((id) => tagName.get(id) ?? '').filter(Boolean).join('|'),
      s.scope.kind === 'domains' ? s.scope.domains.join('|') : '',
      s.expansion.mode,
      s.enabled ? 'true' : 'false',
    ];
    lines.push(row.map((v) => escapeCsv(String(v))).join(','));
  }
  return lines.join('\r\n');
}

export function detectDelimiter(text: string): string {
  const firstLine = text.slice(0, text.indexOf('\n') === -1 ? text.length : text.indexOf('\n'));
  const counts: Record<string, number> = {
    ',': (firstLine.match(/,/g) ?? []).length,
    ';': (firstLine.match(/;/g) ?? []).length,
    '\t': (firstLine.match(/\t/g) ?? []).length,
  };
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]![0];
}

/** Parse CSV text into rows of cells (RFC-4180-ish with quote support). */
export function parseCsvText(text: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export interface CsvMapping {
  name?: number;
  shortcut?: number;
  content: number;
  folder?: number;
  tags?: number;
  domains?: number;
}

export interface CsvImportContext {
  folders: Folder[];
  tags: Tag[];
}

export interface CsvImportResult {
  snippets: Snippet[];
  folders: Folder[];
  tags: Tag[];
  skipped: number;
}

/**
 * Convert CSV data rows into snippets using the column mapping. New folders and
 * tags referenced by name are created. Content is always imported as plain text.
 */
export function csvRowsToSnippets(
  rows: string[][],
  mapping: CsvMapping,
  context: CsvImportContext,
): CsvImportResult {
  const folders = [...context.folders];
  const tags = [...context.tags];
  const folderByName = new Map(folders.map((f) => [f.name.toLowerCase(), f]));
  const tagByName = new Map(tags.map((t) => [t.name.toLowerCase(), t]));
  const snippets: Snippet[] = [];
  let skipped = 0;

  const ensureFolder = (name: string): string | undefined => {
    const key = name.trim().toLowerCase();
    if (!key) return undefined;
    const existing = folderByName.get(key);
    if (existing) return existing.id;
    const folder: Folder = {
      id: newId(),
      name: name.trim(),
      order: folders.length,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    folders.push(folder);
    folderByName.set(key, folder);
    return folder.id;
  };

  const ensureTag = (name: string): string | undefined => {
    const key = name.trim().toLowerCase();
    if (!key) return undefined;
    const existing = tagByName.get(key);
    if (existing) return existing.id;
    const tag: Tag = {
      id: newId(),
      name: name.trim(),
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    tags.push(tag);
    tagByName.set(key, tag);
    return tag.id;
  };

  for (const row of rows) {
    const content = (row[mapping.content] ?? '').trim();
    if (!content) {
      skipped++;
      continue;
    }
    const shortcut = mapping.shortcut != null ? (row[mapping.shortcut] ?? '').trim() : '';
    const name =
      (mapping.name != null ? (row[mapping.name] ?? '').trim() : '') ||
      shortcut ||
      t('csvImportedSnippetName');
    const folderId = mapping.folder != null ? ensureFolder(row[mapping.folder] ?? '') : undefined;
    const tagIds =
      mapping.tags != null
        ? (row[mapping.tags] ?? '')
            .split(/[|,;]/)
            .map((t) => ensureTag(t))
            .filter((id): id is string => Boolean(id))
        : [];
    const domains =
      mapping.domains != null
        ? (row[mapping.domains] ?? '').split(/[|,;]/).map((d) => d.trim()).filter(Boolean)
        : [];

    snippets.push({
      id: newId(),
      name: name.slice(0, 120),
      shortcut: shortcut && !/\s/.test(shortcut) && shortcut !== '/' ? shortcut : undefined,
      format: 'plain',
      plainText: content,
      fields: [],
      folderId,
      tagIds,
      favorite: false,
      enabled: true,
      scope: domains.length ? { kind: 'domains', domains } : { kind: 'global', domains: [] },
      expansion: { mode: 'launcher_only', caseSensitive: false },
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
  }

  return { snippets, folders, tags, skipped };
}
