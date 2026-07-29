/**
 * Runtime schemas (Zod) for all persisted and transmitted data.
 *
 * These schemas are the single source of truth for validation. Storage reads,
 * storage writes, imported files, and incoming messages all pass through them.
 */
import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1;

/** Maximum length of a single snippet's plain text (250 KB of UTF-16). */
export const MAX_SNIPPET_TEXT_LENGTH = 250_000;
export const MAX_FILL_FIELDS = 50;
export const MAX_SHORTCUT_LENGTH = 40;
export const MAX_NAME_LENGTH = 120;

const isoDate = z.string().datetime({ offset: true }).or(z.string().datetime());

/** Field key grammar: lowercase start, then lowercase/digit/underscore, max 40. */
export const fieldKeySchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,39}$/, 'Field key must match [a-z][a-z0-9_]{0,39}');

export const inputFillFieldSchema = z.object({
  kind: z.literal('input'),
  key: fieldKeySchema,
  label: z.string().min(1).max(120),
  defaultValue: z.string().max(2000).optional(),
  placeholder: z.string().max(200).optional(),
  required: z.boolean(),
  multiline: z.boolean(),
});

export const selectFillFieldSchema = z.object({
  kind: z.literal('select'),
  key: fieldKeySchema,
  label: z.string().min(1).max(120),
  options: z
    .array(
      z.object({
        label: z.string().min(1).max(200),
        value: z.string().max(2000),
      }),
    )
    .min(1)
    .max(100),
  defaultValue: z.string().max(2000).optional(),
  required: z.boolean(),
});

export const fillFieldSchema = z.discriminatedUnion('kind', [
  inputFillFieldSchema,
  selectFillFieldSchema,
]);

export const snippetFormatSchema = z.enum(['plain', 'rich']);
export const expansionModeSchema = z.enum(['launcher_only', 'delimiter', 'immediate']);

/** A shortcut: 1-40 visible chars, no whitespace, not "/". */
export const shortcutSchema = z
  .string()
  .min(1)
  .max(MAX_SHORTCUT_LENGTH)
  .refine((s) => !/\s/.test(s), 'Shortcut cannot contain whitespace')
  .refine((s) => s !== '/', 'Shortcut cannot be "/"');

/** A domain pattern: exact host or "*.example.com". No scheme/path/regex. */
export const domainPatternSchema = z
  .string()
  .min(1)
  .max(253)
  .refine((s) => {
    const host = s.startsWith('*.') ? s.slice(2) : s;
    if (host.length === 0) return false;
    // Reject scheme, path, query, whitespace, uppercase-only concerns handled by normalization.
    if (/[\s/:?#]/.test(host)) return false;
    if (host === '*') return false;
    // Basic label validation: labels of letters/digits/hyphen, dot-separated.
    return /^([a-z0-9](-*[a-z0-9])*)(\.[a-z0-9](-*[a-z0-9])*)+$/i.test(host);
  }, 'Invalid domain pattern');

export const snippetScopeSchema = z.object({
  kind: z.enum(['global', 'domains']),
  domains: z.array(domainPatternSchema).max(200),
});

export const snippetExpansionSchema = z.object({
  mode: expansionModeSchema,
  caseSensitive: z.boolean(),
  delimiterOverride: z.array(z.string().min(1).max(4)).max(20).optional(),
});

export const snippetSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
    shortcut: shortcutSchema.optional(),
    format: snippetFormatSchema,
    plainText: z.string().max(MAX_SNIPPET_TEXT_LENGTH),
    sanitizedHtml: z.string().max(MAX_SNIPPET_TEXT_LENGTH * 2).optional(),
    fields: z.array(fillFieldSchema).max(MAX_FILL_FIELDS),
    folderId: z.string().optional(),
    tagIds: z.array(z.string()).max(100),
    favorite: z.boolean(),
    enabled: z.boolean(),
    scope: snippetScopeSchema,
    expansion: snippetExpansionSchema,
    createdAt: isoDate,
    updatedAt: isoDate,
  })
  .refine(
    (s) => s.plainText.trim().length > 0 || (s.sanitizedHtml ?? '').trim().length > 0 || s.fields.length > 0,
    { message: 'Snippet requires content or at least one field', path: ['plainText'] },
  );

export const folderSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  order: z.number().int(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const tagSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const themeSchema = z.enum(['system', 'light', 'dark']);
export const densitySchema = z.enum(['comfortable', 'compact']);

export const settingsSchema = z.object({
  enabledGlobally: z.boolean(),
  launcherCharacter: z.string().min(1).max(2),
  openLauncherOnEmptyQuery: z.boolean(),
  selectWithTab: z.boolean(),
  theme: themeSchema,
  density: densitySchema,
  locale: z.string().max(35),
  timezone: z.string().max(64),
  defaultExpansionMode: expansionModeSchema,
  delimiters: z.array(z.string().min(1).max(4)).max(30),
  preserveDelimiter: z.boolean(),
  defaultCaseSensitive: z.boolean(),
  preserveTabAfterExpansion: z.boolean(),
  disabledHosts: z.array(z.string().max(253)).max(5000),
  disableInTelephoneFields: z.boolean(),
  disableInEmailFields: z.boolean(),
  disableInNumericFields: z.boolean(),
});

export const appMetaSchema = z.object({
  schemaVersion: z.number().int().nonnegative(),
  dataRevision: z.number().int().nonnegative(),
  installedAt: isoDate,
  lastMigratedAt: isoDate.optional(),
});

export const backupBundleSchema = z.object({
  format: z.literal('text-shortcut-expander'),
  schemaVersion: z.number().int().positive(),
  exportedAt: isoDate,
  appVersion: z.string().max(20),
  settings: settingsSchema.partial(),
  folders: z.array(folderSchema),
  tags: z.array(tagSchema),
  snippets: z.array(snippetSchema),
});

export type SnippetInput = z.input<typeof snippetSchema>;
export type BackupBundleInput = z.input<typeof backupBundleSchema>;
