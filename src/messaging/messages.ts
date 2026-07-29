/**
 * Runtime message contracts between extension contexts.
 *
 * Architecture: the service worker is the single writer. It owns persistent
 * storage mutations, bumps the data revision, and builds host-filtered
 * snapshots for content scripts. UI contexts read directly from the repository
 * (fast, validated) and perform every mutation through these messages.
 *
 * Messages never contain executable code; content scripts receive only the
 * minimal fields required for matching and insertion.
 */
import type { Folder, Settings, Snippet, Tag } from '../domain/models';

export type ImportStrategy = 'keep' | 'replace' | 'copy';

/** Messages sent to the service worker. */
export type RequestMessage =
  | { type: 'snapshot:getForHost'; host: string }
  | { type: 'snippet:getResolvable'; id: string }
  | { type: 'site:getState'; host: string }
  | { type: 'site:setPaused'; host: string; paused: boolean }
  | { type: 'site:setDisabled'; host: string; disabled: boolean }
  | { type: 'site:clearPauses' }
  | { type: 'snippet:save'; snippet: Snippet }
  | { type: 'snippet:delete'; id: string }
  | { type: 'folder:save'; folder: Folder }
  | { type: 'folder:delete'; id: string }
  | { type: 'tag:save'; tag: Tag }
  | { type: 'tag:delete'; id: string }
  | { type: 'settings:update'; settings: Settings }
  | {
      type: 'data:applyImport';
      folders: Folder[];
      tags: Tag[];
      snippets: Snippet[];
      replace: boolean;
      settings?: Settings;
    }
  | { type: 'data:reset' }
  | { type: 'panel:open' }
  | { type: 'selection:consumePrefill' };

export type ResponseMessage<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

/** Broadcast messages sent from the service worker to content scripts / UI. */
export type BroadcastMessage =
  | { type: 'launcher:open' }
  | { type: 'selection:prefillReady'; text: string };

export interface SiteState {
  host: string;
  paused: boolean;
  disabled: boolean;
}

export function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}
