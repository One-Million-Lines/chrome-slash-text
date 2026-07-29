/**
 * Core domain models for SlashText.
 *
 * These types are framework-independent and shared across the service worker,
 * content script, side panel, and onboarding page. Keep this module free of any
 * Chrome, React, or DOM dependencies so it can be unit-tested in isolation.
 */

export type SnippetFormat = 'plain' | 'rich';

export type ExpansionMode = 'launcher_only' | 'delimiter' | 'immediate';

export type ScopeKind = 'global' | 'domains';

/** A user-entered free-text fill-in field. */
export interface InputFillField {
  kind: 'input';
  key: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  required: boolean;
  multiline: boolean;
}

/** A user-selected option fill-in field. */
export interface SelectFillField {
  kind: 'select';
  key: string;
  label: string;
  options: Array<{ label: string; value: string }>;
  defaultValue?: string;
  required: boolean;
}

export type FillField = InputFillField | SelectFillField;

export interface SnippetScope {
  kind: ScopeKind;
  /** Host patterns, e.g. "mail.google.com" or "*.example.com". Empty when global. */
  domains: string[];
}

export interface SnippetExpansion {
  mode: ExpansionMode;
  caseSensitive: boolean;
  /** Optional override of the global delimiter set for this snippet. */
  delimiterOverride?: string[];
}

export interface Snippet {
  id: string;
  name: string;
  shortcut?: string;
  format: SnippetFormat;
  plainText: string;
  sanitizedHtml?: string;
  fields: FillField[];
  folderId?: string;
  tagIds: string[];
  favorite: boolean;
  enabled: boolean;
  scope: SnippetScope;
  expansion: SnippetExpansion;
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  name: string;
  /** Manual ordering weight within the folder list. */
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export type ThemePreference = 'system' | 'light' | 'dark';
export type UiDensity = 'comfortable' | 'compact';

export interface Settings {
  /** Master on/off switch for the whole extension. */
  enabledGlobally: boolean;
  launcherCharacter: string;
  openLauncherOnEmptyQuery: boolean;
  selectWithTab: boolean;
  theme: ThemePreference;
  density: UiDensity;
  /** BCP-47 locale, e.g. "en-US". Empty string means "use browser locale". */
  locale: string;
  /** IANA timezone, e.g. "Europe/Zurich". Empty string means "use system timezone". */
  timezone: string;

  // Direct expansion
  defaultExpansionMode: ExpansionMode;
  delimiters: string[];
  preserveDelimiter: boolean;
  defaultCaseSensitive: boolean;
  preserveTabAfterExpansion: boolean;

  // Privacy and sites
  disabledHosts: string[];
  disableInTelephoneFields: boolean;
  disableInEmailFields: boolean;
  disableInNumericFields: boolean;
}

export interface AppMeta {
  schemaVersion: number;
  dataRevision: number;
  installedAt: string;
  lastMigratedAt?: string;
}

/**
 * Compact representation of a snippet sent to content scripts. It omits editor
 * metadata and includes only what is required for matching and insertion.
 */
export interface SnippetSnapshotEntry {
  id: string;
  name: string;
  shortcut?: string;
  format: SnippetFormat;
  favorite: boolean;
  scopeKind: ScopeKind;
  /** Whether this entry matched the host by a domain rule (vs. global). */
  domainScoped: boolean;
  expansionMode: ExpansionMode;
  caseSensitive: boolean;
  delimiterOverride?: string[];
  hasFields: boolean;
  /** Short single-line preview of the content for launcher rows. */
  preview: string;
  /** Lightweight searchable text: name + shortcut + tags + plain content. */
  searchText: string;
}

/**
 * The full payload delivered to a content-script frame for a given host.
 * Everything needed for launcher + direct expansion without another round-trip.
 */
export interface HostSnapshot {
  dataRevision: number;
  host: string;
  paused: boolean;
  disabled: boolean;
  settings: Pick<
    Settings,
    | 'enabledGlobally'
    | 'launcherCharacter'
    | 'openLauncherOnEmptyQuery'
    | 'selectWithTab'
    | 'delimiters'
    | 'preserveDelimiter'
    | 'preserveTabAfterExpansion'
    | 'disableInTelephoneFields'
    | 'disableInEmailFields'
    | 'disableInNumericFields'
    | 'locale'
    | 'timezone'
    | 'theme'
  >;
  entries: SnippetSnapshotEntry[];
}

/** A snippet fully resolved to insertable content for a specific target. */
export interface ResolvedContent {
  format: SnippetFormat;
  plainText: string;
  html?: string;
  /** Offset (in the plain text) where the caret should land after insertion. */
  cursorOffset: number;
}

/** Bundle used for JSON backup / restore. */
export interface BackupBundle {
  format: 'text-shortcut-expander';
  schemaVersion: number;
  exportedAt: string;
  appVersion: string;
  settings: Settings;
  folders: Folder[];
  tags: Tag[];
  snippets: Snippet[];
}

export const UNFILED_FOLDER_ID = '__unfiled__';
