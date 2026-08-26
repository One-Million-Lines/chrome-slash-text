/**
 * Lossless JSON backup / restore (spec §6.13).
 *
 * The whole file is validated before any data is applied. Rich content is
 * re-sanitized on import because backup files are treated as untrusted.
 */
import { backupBundleSchema } from '../domain/schemas';
import type { BackupBundle, Folder, Settings, Snippet, Tag } from '../domain/models';
import { sanitizeHtml, htmlToPlainText } from '../utils/sanitize';
import { newId, nowIso } from '../domain/ids';
import { APP_VERSION } from '../version';
import { t } from '../utils/i18n';
import type { ImportStrategy } from '../messaging/messages';

export const MAX_JSON_IMPORT_BYTES = 10 * 1024 * 1024;
const SCHEMA_VERSION = 1;

export function buildBackup(data: {
  settings: Settings;
  folders: Folder[];
  tags: Tag[];
  snippets: Snippet[];
}): BackupBundle {
  return {
    format: 'text-shortcut-expander',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowIso(),
    appVersion: APP_VERSION,
    settings: data.settings,
    folders: data.folders,
    tags: data.tags,
    snippets: data.snippets,
  };
}

export function backupFilename(date = new Date()): string {
  const iso = date.toISOString().slice(0, 10);
  return `text-shortcuts-backup-${iso}.json`;
}

export type ParseResult =
  | { ok: true; bundle: BackupBundle }
  | { ok: false; error: string };

export function parseBackup(text: string): ParseResult {
  if (text.length > MAX_JSON_IMPORT_BYTES) {
    return { ok: false, error: t('backupFileTooLarge') };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: t('backupInvalidJson') };
  }
  const parsed = backupBundleSchema.safeParse(json);
  if (!parsed.success) {
    const count = parsed.error.issues.length;
    return { ok: false, error: t('backupInvalid', [count, count === 1 ? '' : t('backupInvalidPlural')]) };
  }
  return { ok: true, bundle: parsed.data as BackupBundle };
}

export interface ImportPreview {
  folderCount: number;
  tagCount: number;
  snippetCount: number;
  conflictCount: number;
  conflictIds: Set<string>;
}

export function computePreview(bundle: BackupBundle, existing: Snippet[]): ImportPreview {
  const existingIds = new Set(existing.map((s) => s.id));
  const conflictIds = new Set<string>();
  for (const s of bundle.snippets) if (existingIds.has(s.id)) conflictIds.add(s.id);
  return {
    folderCount: bundle.folders.length,
    tagCount: bundle.tags.length,
    snippetCount: bundle.snippets.length,
    conflictCount: conflictIds.size,
    conflictIds,
  };
}

export interface PreparedImport {
  folders: Folder[];
  tags: Tag[];
  snippets: Snippet[];
  settings?: Settings;
}

/** Sanitize a snippet from an untrusted backup and refresh its plain fallback. */
function sanitizeSnippet(s: Snippet): Snippet {
  if (s.format === 'rich' && s.sanitizedHtml) {
    const html = sanitizeHtml(s.sanitizedHtml);
    return {
      ...s,
      sanitizedHtml: html,
      plainText: s.plainText || htmlToPlainText(html),
    };
  }
  return s;
}

/**
 * Resolve the imported entities to apply, honouring the conflict strategy.
 * Returns a merge-style set (the service worker merges by id).
 */
export function prepareImport(
  bundle: BackupBundle,
  existing: Snippet[],
  strategy: ImportStrategy,
  includeSettings: boolean,
): PreparedImport {
  const existingIds = new Set(existing.map((s) => s.id));
  const snippets: Snippet[] = [];

  for (const raw of bundle.snippets) {
    const snippet = sanitizeSnippet(raw);
    const conflicts = existingIds.has(snippet.id);
    if (!conflicts) {
      snippets.push(snippet);
      continue;
    }
    if (strategy === 'keep') continue; // keep existing, skip imported
    if (strategy === 'replace') {
      snippets.push(snippet); // overwrite by id
      continue;
    }
    // copy: assign a new identity so both survive
    snippets.push({
      ...snippet,
      id: newId(),
      name: `${snippet.name} (${t('snippetCopySuffix')})`,
      shortcut: undefined, // avoid shortcut collisions on the copy
      updatedAt: nowIso(),
    });
  }

  return {
    folders: bundle.folders,
    tags: bundle.tags,
    snippets,
    settings: includeSettings && bundle.settings ? (bundle.settings as Settings) : undefined,
  };
}
