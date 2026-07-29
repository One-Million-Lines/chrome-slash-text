/** Storage key strategy for chrome.storage.local. */

export const KEY_META = 'meta';
export const KEY_SETTINGS = 'settings';
export const KEY_INDEX_SNIPPETS = 'index:snippets';
export const KEY_INDEX_FOLDERS = 'index:folders';
export const KEY_INDEX_TAGS = 'index:tags';

/** Session-storage key for temporarily paused hosts (cleared when browser closes). */
export const KEY_SESSION_PAUSED = 'session:pausedHosts';
/** Session-storage key holding a pending "create from selection" prefill. */
export const KEY_SESSION_PREFILL = 'session:prefill';

export const SNIPPET_PREFIX = 'snippet:';
export const FOLDER_PREFIX = 'folder:';
export const TAG_PREFIX = 'tag:';

export const snippetKey = (id: string) => `${SNIPPET_PREFIX}${id}`;
export const folderKey = (id: string) => `${FOLDER_PREFIX}${id}`;
export const tagKey = (id: string) => `${TAG_PREFIX}${id}`;
