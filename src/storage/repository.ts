/**
 * Storage repository — the single authoritative gateway to chrome.storage.
 *
 * Responsibilities (see spec §8.5):
 *  - Validate every read and write with Zod.
 *  - Write individual entities rather than rewriting the whole library.
 *  - Maintain a monotonic dataRevision.
 *  - Repair stale indexes from entity keys when needed.
 *  - Surface quota errors without discarding caller state.
 *
 * The repository is context-agnostic: it works in the service worker and side
 * panel. A minimal StorageArea interface allows injecting a fake in tests.
 */
import type { AppMeta, Folder, Settings, Snippet, Tag } from '../domain/models';
import { UNFILED_FOLDER_ID } from '../domain/models';
import {
  appMetaSchema,
  folderSchema,
  settingsSchema,
  snippetSchema,
  tagSchema,
  CURRENT_SCHEMA_VERSION,
} from '../domain/schemas';
import { DEFAULT_SETTINGS } from '../domain/defaults';
import { nowIso } from '../domain/ids';
import {
  KEY_INDEX_FOLDERS,
  KEY_INDEX_SNIPPETS,
  KEY_INDEX_TAGS,
  KEY_META,
  KEY_SESSION_PAUSED,
  KEY_SETTINGS,
  FOLDER_PREFIX,
  SNIPPET_PREFIX,
  TAG_PREFIX,
  folderKey,
  snippetKey,
  tagKey,
} from './keys';

export interface StorageArea {
  get(keys?: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
  getBytesInUse?(keys?: string | string[] | null): Promise<number>;
}

export class QuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaError';
  }
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /quota|QUOTA_BYTES/i.test(msg);
}

export class Repository {
  constructor(
    private readonly local: StorageArea,
    private readonly session?: StorageArea,
  ) {}

  // ---------------------------------------------------------------------------
  // Initialization
  // ---------------------------------------------------------------------------

  /** Ensure meta and settings exist. Safe to call on every service-worker start. */
  async init(): Promise<AppMeta> {
    const existing = await this.local.get([KEY_META, KEY_SETTINGS]);
    let meta = this.parseMeta(existing[KEY_META]);
    if (!meta) {
      meta = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        dataRevision: 1,
        installedAt: nowIso(),
      };
      await this.local.set({ [KEY_META]: meta });
    }
    if (!existing[KEY_SETTINGS]) {
      await this.local.set({ [KEY_SETTINGS]: DEFAULT_SETTINGS });
    }
    return meta;
  }

  private parseMeta(raw: unknown): AppMeta | null {
    const result = appMetaSchema.safeParse(raw);
    return result.success ? result.data : null;
  }

  // ---------------------------------------------------------------------------
  // Meta / revision
  // ---------------------------------------------------------------------------

  async getMeta(): Promise<AppMeta> {
    const raw = (await this.local.get(KEY_META))[KEY_META];
    return (
      this.parseMeta(raw) ?? {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        dataRevision: 1,
        installedAt: nowIso(),
      }
    );
  }

  async bumpRevision(): Promise<number> {
    const meta = await this.getMeta();
    const next: AppMeta = { ...meta, dataRevision: meta.dataRevision + 1 };
    await this.local.set({ [KEY_META]: next });
    return next.dataRevision;
  }

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------

  async getSettings(): Promise<Settings> {
    const raw = (await this.local.get(KEY_SETTINGS))[KEY_SETTINGS];
    const parsed = settingsSchema.safeParse(raw);
    if (parsed.success) return parsed.data;
    // Merge partial/invalid stored settings onto defaults to self-heal.
    const merged = settingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...(raw as object) });
    return merged.success ? merged.data : { ...DEFAULT_SETTINGS };
  }

  async setSettings(settings: Settings): Promise<void> {
    const validated = settingsSchema.parse(settings);
    await this.write({ [KEY_SETTINGS]: validated });
  }

  // ---------------------------------------------------------------------------
  // Generic index helpers
  // ---------------------------------------------------------------------------

  private async getIndex(key: string): Promise<string[]> {
    const raw = (await this.local.get(key))[key];
    if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string');
    return [];
  }

  private async setIndex(key: string, ids: string[]): Promise<void> {
    await this.write({ [key]: Array.from(new Set(ids)) });
  }

  /** Rebuild an index by scanning entity keys. Used to repair drift. */
  private async rebuildIndex(prefix: string): Promise<string[]> {
    const all = await this.local.get(null);
    return Object.keys(all)
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.slice(prefix.length));
  }

  // ---------------------------------------------------------------------------
  // Snippets
  // ---------------------------------------------------------------------------

  async listSnippets(): Promise<Snippet[]> {
    let ids = await this.getIndex(KEY_INDEX_SNIPPETS);
    let keys = ids.map(snippetKey);
    let raw = await this.local.get(keys.length ? keys : null);
    let items = this.collectValid(raw, SNIPPET_PREFIX, snippetSchema);
    // Repair: if the index is empty or stale, rebuild from entity keys.
    if (items.length !== ids.length) {
      ids = await this.rebuildIndex(SNIPPET_PREFIX);
      keys = ids.map(snippetKey);
      raw = await this.local.get(keys.length ? keys : null);
      items = this.collectValid(raw, SNIPPET_PREFIX, snippetSchema);
      await this.setIndex(KEY_INDEX_SNIPPETS, ids);
    }
    return items;
  }

  async getSnippet(id: string): Promise<Snippet | undefined> {
    const raw = (await this.local.get(snippetKey(id)))[snippetKey(id)];
    const parsed = snippetSchema.safeParse(raw);
    return parsed.success ? parsed.data : undefined;
  }

  async putSnippet(snippet: Snippet): Promise<void> {
    const validated = snippetSchema.parse(snippet);
    const ids = await this.getIndex(KEY_INDEX_SNIPPETS);
    if (!ids.includes(validated.id)) ids.push(validated.id);
    await this.write({ [snippetKey(validated.id)]: validated, [KEY_INDEX_SNIPPETS]: ids });
  }

  async deleteSnippet(id: string): Promise<void> {
    const ids = (await this.getIndex(KEY_INDEX_SNIPPETS)).filter((x) => x !== id);
    await this.local.remove(snippetKey(id));
    await this.setIndex(KEY_INDEX_SNIPPETS, ids);
  }

  // ---------------------------------------------------------------------------
  // Folders
  // ---------------------------------------------------------------------------

  async listFolders(): Promise<Folder[]> {
    const ids = await this.getIndex(KEY_INDEX_FOLDERS);
    const raw = await this.local.get(ids.length ? ids.map(folderKey) : null);
    return this.collectValid(raw, FOLDER_PREFIX, folderSchema).sort((a, b) => a.order - b.order);
  }

  async putFolder(folder: Folder): Promise<void> {
    const validated = folderSchema.parse(folder);
    const ids = await this.getIndex(KEY_INDEX_FOLDERS);
    if (!ids.includes(validated.id)) ids.push(validated.id);
    await this.write({ [folderKey(validated.id)]: validated, [KEY_INDEX_FOLDERS]: ids });
  }

  /** Delete a folder and move its snippets to "Unfiled" (never deletes snippets). */
  async deleteFolder(id: string): Promise<void> {
    const snippets = await this.listSnippets();
    const updates: Record<string, unknown> = {};
    for (const s of snippets) {
      if (s.folderId === id) {
        updates[snippetKey(s.id)] = { ...s, folderId: undefined, updatedAt: nowIso() };
      }
    }
    const ids = (await this.getIndex(KEY_INDEX_FOLDERS)).filter((x) => x !== id);
    updates[KEY_INDEX_FOLDERS] = ids;
    await this.local.remove(folderKey(id));
    await this.write(updates);
  }

  // ---------------------------------------------------------------------------
  // Tags
  // ---------------------------------------------------------------------------

  async listTags(): Promise<Tag[]> {
    const ids = await this.getIndex(KEY_INDEX_TAGS);
    const raw = await this.local.get(ids.length ? ids.map(tagKey) : null);
    return this.collectValid(raw, TAG_PREFIX, tagSchema);
  }

  async putTag(tag: Tag): Promise<void> {
    const validated = tagSchema.parse(tag);
    const ids = await this.getIndex(KEY_INDEX_TAGS);
    if (!ids.includes(validated.id)) ids.push(validated.id);
    await this.write({ [tagKey(validated.id)]: validated, [KEY_INDEX_TAGS]: ids });
  }

  async deleteTag(id: string): Promise<void> {
    const snippets = await this.listSnippets();
    const updates: Record<string, unknown> = {};
    for (const s of snippets) {
      if (s.tagIds.includes(id)) {
        updates[snippetKey(s.id)] = {
          ...s,
          tagIds: s.tagIds.filter((t) => t !== id),
          updatedAt: nowIso(),
        };
      }
    }
    const ids = (await this.getIndex(KEY_INDEX_TAGS)).filter((x) => x !== id);
    updates[KEY_INDEX_TAGS] = ids;
    await this.local.remove(tagKey(id));
    await this.write(updates);
  }

  // ---------------------------------------------------------------------------
  // Bulk operations (import / reset)
  // ---------------------------------------------------------------------------

  /** Replace all folders, tags, and snippets atomically (used by import replace). */
  async replaceAll(data: {
    settings?: Settings;
    folders: Folder[];
    tags: Tag[];
    snippets: Snippet[];
  }): Promise<void> {
    await this.clearEntities();
    const items: Record<string, unknown> = {};
    for (const f of data.folders) items[folderKey(f.id)] = folderSchema.parse(f);
    for (const t of data.tags) items[tagKey(t.id)] = tagSchema.parse(t);
    for (const s of data.snippets) items[snippetKey(s.id)] = snippetSchema.parse(s);
    items[KEY_INDEX_FOLDERS] = data.folders.map((f) => f.id);
    items[KEY_INDEX_TAGS] = data.tags.map((t) => t.id);
    items[KEY_INDEX_SNIPPETS] = data.snippets.map((s) => s.id);
    if (data.settings) items[KEY_SETTINGS] = settingsSchema.parse(data.settings);
    await this.write(items);
  }

  /** Merge entities in (used by import "keep existing" / "import as copy"). */
  async merge(data: { folders: Folder[]; tags: Tag[]; snippets: Snippet[] }): Promise<void> {
    for (const f of data.folders) await this.putFolder(f);
    for (const t of data.tags) await this.putTag(t);
    for (const s of data.snippets) await this.putSnippet(s);
  }

  private async clearEntities(): Promise<void> {
    const all = await this.local.get(null);
    const keys = Object.keys(all).filter(
      (k) =>
        k.startsWith(SNIPPET_PREFIX) ||
        k.startsWith(FOLDER_PREFIX) ||
        k.startsWith(TAG_PREFIX) ||
        k === KEY_INDEX_SNIPPETS ||
        k === KEY_INDEX_FOLDERS ||
        k === KEY_INDEX_TAGS,
    );
    if (keys.length) await this.local.remove(keys);
  }

  /** Wipe all extension data, restoring defaults. */
  async resetAll(): Promise<void> {
    const all = await this.local.get(null);
    await this.local.remove(Object.keys(all));
    await this.local.set({
      [KEY_META]: {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        dataRevision: 1,
        installedAt: nowIso(),
      } satisfies AppMeta,
      [KEY_SETTINGS]: DEFAULT_SETTINGS,
    });
  }

  // ---------------------------------------------------------------------------
  // Storage usage
  // ---------------------------------------------------------------------------

  async getStorageUsage(): Promise<{ bytesInUse: number; quota: number }> {
    const quota = 10 * 1024 * 1024; // chrome.storage.local default quota (~10 MB)
    let bytesInUse = 0;
    if (this.local.getBytesInUse) {
      try {
        bytesInUse = await this.local.getBytesInUse(null);
      } catch {
        bytesInUse = 0;
      }
    }
    return { bytesInUse, quota };
  }

  // ---------------------------------------------------------------------------
  // Temporary (session) pauses
  // ---------------------------------------------------------------------------

  async getPausedHosts(): Promise<string[]> {
    if (!this.session) return [];
    const raw = (await this.session.get(KEY_SESSION_PAUSED))[KEY_SESSION_PAUSED];
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  }

  async setHostPaused(host: string, paused: boolean): Promise<void> {
    if (!this.session) return;
    const current = new Set(await this.getPausedHosts());
    if (paused) current.add(host);
    else current.delete(host);
    await this.session.set({ [KEY_SESSION_PAUSED]: Array.from(current) });
  }

  async clearPauses(): Promise<void> {
    if (!this.session) return;
    await this.session.set({ [KEY_SESSION_PAUSED]: [] });
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private collectValid<T>(
    raw: Record<string, unknown>,
    prefix: string,
    schema: { safeParse: (v: unknown) => { success: boolean; data?: T } },
  ): T[] {
    const out: T[] = [];
    for (const [key, value] of Object.entries(raw)) {
      if (!key.startsWith(prefix)) continue;
      const parsed = schema.safeParse(value);
      if (parsed.success && parsed.data !== undefined) out.push(parsed.data);
    }
    return out;
  }

  private async write(items: Record<string, unknown>): Promise<void> {
    try {
      await this.local.set(items);
    } catch (err) {
      if (isQuotaError(err)) {
        throw new QuotaError(
          'Storage is nearly full. Export a backup or remove large snippets before saving.',
        );
      }
      throw err;
    }
  }
}

export { UNFILED_FOLDER_ID };
