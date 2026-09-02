import { createRepository } from '@/src/storage/chrome-repository';
import { buildHostSnapshot } from '@/src/domain/snapshot';
import { requestMessageSchema } from '@/src/messaging/schema';
import { ok, fail, type ResponseMessage, type SiteState } from '@/src/messaging/messages';
import { normalizeHost } from '@/src/domain/scopes';
import { extractTokens, type ResolvableSnippet } from '@/src/domain/tokens';
import { foldCase } from '@/src/domain/matching';
import { KEY_SESSION_PREFILL } from '@/src/storage/keys';
import { t } from '@/src/utils/i18n';
import { loadStarterSnippets } from '@/src/domain/starter';
import type { HostSnapshot } from '@/src/domain/models';

declare const browser: typeof chrome | undefined;

// Cross-browser panel helpers — Chrome/Edge use the sidePanel API while
// Firefox exposes sidebarAction. We detect at runtime so the same build
// works in both environments.
const hasSidePanel = typeof chrome !== 'undefined' && !!(chrome as unknown as Record<string, unknown>).sidePanel;
const hasSidebar = typeof browser !== 'undefined' && !!(browser as unknown as Record<string, unknown>)?.sidebarAction;

async function openPanel(tabId?: number): Promise<void> {
  if (hasSidePanel && tabId != null) {
    try {
      await (chrome as unknown as { sidePanel: { open(o: object): Promise<void> } }).sidePanel.open({ tabId });
      return;
    } catch {
      // A user-gesture may be required; fall through to sidebar fallback.
    }
  }
  if (hasSidebar) {
    try {
      await (browser as unknown as { sidebarAction: { open(): Promise<void> } }).sidebarAction.open();
      return;
    } catch {
      // Ignore.
    }
  }
}

const MENU_SAVE_SELECTION = 'slashtext-save-selection';
const MENU_OPEN_SEARCH = 'slashtext-open-search';

export default defineBackground(() => {
  const repo = createRepository();

  // Every event handler awaits this so a cold service worker is always ready.
  let readyPromise: Promise<void> | null = null;
  const ready = (): Promise<void> => {
    if (!readyPromise) {
      readyPromise = repo.init().then(() => undefined);
    }
    return readyPromise;
  };

  // Open the side panel when the toolbar icon is clicked (Chrome / Edge).
  if (hasSidePanel) {
    chrome.sidePanel
      ?.setPanelBehavior({ openPanelOnActionClick: true })
      .catch((err) => console.error('setPanelBehavior failed', err));
  }

  chrome.runtime.onInstalled.addListener(async (details) => {
    await ready();
    registerContextMenus();
    if (details.reason === 'install') {
      // Auto-install starter snippets so new users have something to try immediately.
      try {
        const starters = await loadStarterSnippets();
        for (const snippet of starters) {
          await repo.putSnippet(snippet);
        }
        await repo.bumpRevision();
      } catch (err) {
        console.error('[SlashText] Failed to install starter snippets', err);
      }
      const url = chrome.runtime.getURL('onboarding.html');
      chrome.tabs.create({ url }).catch((err) => console.error('open onboarding failed', err));
    }
  });

  chrome.runtime.onStartup?.addListener(() => {
    void ready();
    registerContextMenus();
  });

  function registerContextMenus(): void {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: MENU_SAVE_SELECTION,
        title: t('contextMenuSaveSelection'),
        contexts: ['selection'],
      });
      chrome.contextMenus.create({
        id: MENU_OPEN_SEARCH,
        title: t('contextMenuOpenSearch'),
        contexts: ['editable', 'page'],
      });
    });
  }

  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    await ready();
    if (info.menuItemId === MENU_SAVE_SELECTION && info.selectionText) {
      // Hold the selection in session storage only; never persist until Save.
      await chrome.storage.session
        ?.set({ [KEY_SESSION_PREFILL]: info.selectionText })
        .catch(() => undefined);
      await openPanel(tab?.id);
    } else if (info.menuItemId === MENU_OPEN_SEARCH && tab?.id != null) {
      chrome.tabs.sendMessage(tab.id, { type: 'launcher:open' }).catch(() => undefined);
    }
  });

  chrome.commands.onCommand.addListener(async (command, tab) => {
    await ready();
    if (command === 'open-snippet-search' && tab?.id != null) {
      chrome.tabs.sendMessage(tab.id, { type: 'launcher:open' }).catch(() => undefined);
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handleMessage(message, sender)
      .then(sendResponse)
      .catch((err) => sendResponse(fail(err instanceof Error ? err.message : String(err))));
    return true; // keep the message channel open for the async response
  });

  async function handleMessage(raw: unknown, sender?: chrome.runtime.MessageSender): Promise<ResponseMessage> {
    const parsed = requestMessageSchema.safeParse(raw);
    if (!parsed.success) return fail(`Invalid message: ${parsed.error.message}`);
    await ready();
    const msg = parsed.data;

    switch (msg.type) {
      case 'snapshot:getForHost':
        return ok(await getSnapshot(msg.host));

      case 'snippet:getResolvable':
        return ok(await getResolvable(msg.id));

      case 'site:getState':
        return ok(await getSiteState(msg.host));

      case 'site:setPaused': {
        await repo.setHostPaused(normalizeHost(msg.host), msg.paused);
        return ok(await getSiteState(msg.host));
      }

      case 'site:setDisabled': {
        await setHostDisabled(normalizeHost(msg.host), msg.disabled);
        await repo.bumpRevision();
        return ok(await getSiteState(msg.host));
      }

      case 'site:clearPauses':
        await repo.clearPauses();
        return ok({ cleared: true });

      case 'snippet:save':
        await repo.putSnippet(msg.snippet);
        await repo.bumpRevision();
        return ok({ id: msg.snippet.id });

      case 'snippet:delete':
        await repo.deleteSnippet(msg.id);
        await repo.bumpRevision();
        return ok({ id: msg.id });

      case 'folder:save':
        await repo.putFolder(msg.folder);
        await repo.bumpRevision();
        return ok({ id: msg.folder.id });

      case 'folder:delete':
        await repo.deleteFolder(msg.id);
        await repo.bumpRevision();
        return ok({ id: msg.id });

      case 'tag:save':
        await repo.putTag(msg.tag);
        await repo.bumpRevision();
        return ok({ id: msg.tag.id });

      case 'tag:delete':
        await repo.deleteTag(msg.id);
        await repo.bumpRevision();
        return ok({ id: msg.id });

      case 'settings:update':
        await repo.setSettings(msg.settings);
        await repo.bumpRevision();
        return ok({ saved: true });

      case 'data:applyImport': {
        if (msg.replace) {
          await repo.replaceAll({
            folders: msg.folders,
            tags: msg.tags,
            snippets: msg.snippets,
            settings: msg.settings,
          });
        } else {
          await repo.merge({ folders: msg.folders, tags: msg.tags, snippets: msg.snippets });
          if (msg.settings) await repo.setSettings(msg.settings);
        }
        await repo.bumpRevision();
        return ok({
          folders: msg.folders.length,
          tags: msg.tags.length,
          snippets: msg.snippets.length,
        });
      }

      case 'data:reset':
        await repo.resetAll();
        return ok({ reset: true });

      case 'panel:open': {
        const tabId = sender?.tab?.id;
        await openPanel(tabId);
        return ok({ opened: true });
      }

      case 'selection:consumePrefill': {
        const store = await chrome.storage.session?.get(KEY_SESSION_PREFILL);
        const text = (store?.[KEY_SESSION_PREFILL] as string | undefined) ?? '';
        if (text) await chrome.storage.session?.remove(KEY_SESSION_PREFILL);
        return ok({ text });
      }

      default:
        return fail('Unhandled message type');
    }
  }

  async function getSnapshot(rawHost: string): Promise<HostSnapshot> {
    const host = normalizeHost(rawHost);
    const [settings, snippets, tags, meta, paused] = await Promise.all([
      repo.getSettings(),
      repo.listSnippets(),
      repo.listTags(),
      repo.getMeta(),
      repo.getPausedHosts(),
    ]);
    const disabled = settings.disabledHosts.some((h) => normalizeHost(h) === host);
    return buildHostSnapshot({
      snippets,
      tags,
      settings,
      host,
      dataRevision: meta.dataRevision,
      paused: paused.map(normalizeHost).includes(host),
      disabled,
    });
  }

  async function getResolvable(
    id: string,
  ): Promise<{ rootId: string; snippets: ResolvableSnippet[] }> {
    const all = await repo.listSnippets();
    const byId = new Map(all.map((s) => [s.id, s] as const));
    const byShortcut = new Map<string, (typeof all)[number]>();
    for (const s of all) {
      if (s.shortcut) {
        if (!byShortcut.has(s.shortcut)) byShortcut.set(s.shortcut, s);
        const folded = foldCase(s.shortcut);
        if (!byShortcut.has(folded)) byShortcut.set(folded, s);
      }
    }
    const root = byId.get(id);
    if (!root) throw new Error('Snippet not found');

    const collected = new Map<string, ResolvableSnippet>();
    const visit = (s: (typeof all)[number], depth: number): void => {
      if (collected.has(s.id) || depth > 5) return;
      collected.set(s.id, {
        id: s.id,
        shortcut: s.shortcut,
        plainText: s.plainText,
        sanitizedHtml: s.sanitizedHtml,
        fields: s.fields,
      });
      for (const token of extractTokens(s.plainText)) {
        if (token.type === 'snippet') {
          const ref = byShortcut.get(token.shortcut) ?? byShortcut.get(foldCase(token.shortcut));
          if (ref) visit(ref, depth + 1);
        }
      }
    };
    visit(root, 0);
    return { rootId: root.id, snippets: Array.from(collected.values()) };
  }

  async function getSiteState(rawHost: string): Promise<SiteState> {
    const host = normalizeHost(rawHost);
    const [settings, paused] = await Promise.all([repo.getSettings(), repo.getPausedHosts()]);
    return {
      host,
      paused: paused.map(normalizeHost).includes(host),
      disabled: settings.disabledHosts.some((h) => normalizeHost(h) === host),
    };
  }

  async function setHostDisabled(host: string, disabled: boolean): Promise<void> {
    const settings = await repo.getSettings();
    const set = new Set(settings.disabledHosts.map(normalizeHost));
    if (disabled) set.add(host);
    else set.delete(host);
    await repo.setSettings({ ...settings, disabledHosts: Array.from(set).filter(Boolean) });
  }
});
