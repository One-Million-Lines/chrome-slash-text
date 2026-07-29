/**
 * Factory that binds the storage Repository to Chrome's storage areas.
 * Used by the service worker (writes) and the side panel (reads).
 */
import { Repository, type StorageArea } from './repository';

function wrap(area: chrome.storage.StorageArea): StorageArea {
  return {
    get: (keys) => area.get(keys ?? null) as Promise<Record<string, unknown>>,
    set: (items) => area.set(items),
    remove: (keys) => area.remove(keys),
    getBytesInUse: area.getBytesInUse
      ? (keys) => area.getBytesInUse(keys ?? null)
      : undefined,
  };
}

let cached: Repository | null = null;

export function createRepository(): Repository {
  if (cached) return cached;
  const session = (chrome.storage as unknown as { session?: chrome.storage.StorageArea }).session;
  cached = new Repository(wrap(chrome.storage.local), session ? wrap(session) : undefined);
  return cached;
}
