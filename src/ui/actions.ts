/**
 * Mutation actions for UI contexts. Every write goes through the service worker
 * (the single writer), which validates, persists, and bumps the data revision.
 */
import { sendToBackground } from '../messaging/client';
import type { Folder, Settings, Snippet, Tag } from '../domain/models';
import type { SiteState } from '../messaging/messages';

export const actions = {
  saveSnippet: (snippet: Snippet) => sendToBackground({ type: 'snippet:save', snippet }),
  deleteSnippet: (id: string) => sendToBackground({ type: 'snippet:delete', id }),
  saveFolder: (folder: Folder) => sendToBackground({ type: 'folder:save', folder }),
  deleteFolder: (id: string) => sendToBackground({ type: 'folder:delete', id }),
  saveTag: (tag: Tag) => sendToBackground({ type: 'tag:save', tag }),
  deleteTag: (id: string) => sendToBackground({ type: 'tag:delete', id }),
  updateSettings: (settings: Settings) => sendToBackground({ type: 'settings:update', settings }),
  resetAll: () => sendToBackground({ type: 'data:reset' }),
  applyImport: (payload: {
    folders: Folder[];
    tags: Tag[];
    snippets: Snippet[];
    replace: boolean;
    settings?: Settings;
  }) => sendToBackground({ type: 'data:applyImport', ...payload }),
  setPaused: (host: string, paused: boolean) =>
    sendToBackground<SiteState>({ type: 'site:setPaused', host, paused }),
  setDisabled: (host: string, disabled: boolean) =>
    sendToBackground<SiteState>({ type: 'site:setDisabled', host, disabled }),
  clearPauses: () => sendToBackground({ type: 'site:clearPauses' }),
  getSiteState: (host: string) => sendToBackground<SiteState>({ type: 'site:getState', host }),
  consumePrefill: () => sendToBackground<{ text: string }>({ type: 'selection:consumePrefill' }),
};

/** Resolve the active tab's host using the activeTab permission. */
export async function getActiveHost(): Promise<string> {
  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const url = tabs[0]?.url;
    if (!url) return '';
    return new URL(url).hostname;
  } catch {
    return '';
  }
}
