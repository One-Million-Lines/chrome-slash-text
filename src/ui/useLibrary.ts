/**
 * React hook that loads the full library from storage (read path) and keeps it
 * fresh by listening to chrome.storage.onChanged. Writes happen via `actions`.
 */
import { useCallback, useEffect, useState } from 'react';
import { createRepository } from '../storage/chrome-repository';
import type { Folder, Settings, Snippet, Tag } from '../domain/models';
import { DEFAULT_SETTINGS } from '../domain/defaults';

export interface LibrarySnapshot {
  settings: Settings;
  folders: Folder[];
  tags: Tag[];
  snippets: Snippet[];
  usage: { bytesInUse: number; quota: number };
  revision: number;
  loading: boolean;
}

const EMPTY: LibrarySnapshot = {
  settings: DEFAULT_SETTINGS,
  folders: [],
  tags: [],
  snippets: [],
  usage: { bytesInUse: 0, quota: 10 * 1024 * 1024 },
  revision: 0,
  loading: true,
};

export function useLibrary(): LibrarySnapshot & { reload: () => void } {
  const [data, setData] = useState<LibrarySnapshot>(EMPTY);

  const reload = useCallback(async () => {
    const repo = createRepository();
    const [settings, folders, tags, snippets, meta, usage] = await Promise.all([
      repo.getSettings(),
      repo.listFolders(),
      repo.listTags(),
      repo.listSnippets(),
      repo.getMeta(),
      repo.getStorageUsage(),
    ]);
    setData({
      settings,
      folders,
      tags,
      snippets,
      usage,
      revision: meta.dataRevision,
      loading: false,
    });
  }, []);

  useEffect(() => {
    void reload();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChange = (_changes: unknown, area: string) => {
      if (area !== 'local') return;
      clearTimeout(timer);
      timer = setTimeout(() => void reload(), 60);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => {
      chrome.storage.onChanged.removeListener(onChange);
      clearTimeout(timer);
    };
  }, [reload]);

  return { ...data, reload };
}
