import type { StorageArea } from '@/src/storage/repository';

/** In-memory StorageArea implementing the subset used by the Repository. */
export class FakeStorageArea implements StorageArea {
  private store = new Map<string, unknown>();

  async get(keys?: string | string[] | null): Promise<Record<string, unknown>> {
    if (keys == null) return Object.fromEntries(this.store);
    const list = Array.isArray(keys) ? keys : [keys];
    const out: Record<string, unknown> = {};
    for (const key of list) {
      if (this.store.has(key)) out[key] = this.store.get(key);
    }
    return out;
  }

  async set(items: Record<string, unknown>): Promise<void> {
    for (const [k, v] of Object.entries(items)) {
      // Emulate structured cloning so tests catch accidental references.
      this.store.set(k, JSON.parse(JSON.stringify(v)));
    }
  }

  async remove(keys: string | string[]): Promise<void> {
    const list = Array.isArray(keys) ? keys : [keys];
    for (const key of list) this.store.delete(key);
  }

  async getBytesInUse(keys?: string | string[] | null): Promise<number> {
    const data = await this.get(keys ?? null);
    return JSON.stringify(data).length;
  }

  /** Test helper to inspect raw keys. */
  keys(): string[] {
    return Array.from(this.store.keys());
  }
}
