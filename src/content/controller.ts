/**
 * Content-script controller (spec §8.2, §6.3, §6.4).
 *
 * Owns per-frame session state: the host snapshot, launcher lifecycle, direct
 * expansion matching, IME suppression, and insertion. Reads only a bounded
 * region around the caret and never persists anything.
 */
import type { HostSnapshot, SnippetSnapshotEntry } from '../domain/models';
import { sendToBackground } from '../messaging/client';
import { normalizeHost } from '../domain/scopes';
import {
  extractLauncherQuery,
  findDirectMatch,
  rankLauncherEntries,
  MAX_MATCH_BUFFER,
  type DirectMatch,
} from '../domain/matching';
import {
  collectFields,
  resolveHtml,
  resolvePlain,
  type ResolvableSnippet,
  type ResolveContext,
} from '../domain/tokens';
import { evaluateField } from '../privacy/sensitive-fields';
import { isSyntheticEvent } from '../insertion/events';
import { getCaretRect } from '../insertion/caret';
import {
  findEditableInPath,
  getActiveEditable,
  readBeforeCaret,
  type EditableTarget,
} from '../insertion/target';
import { insertResolved } from '../insertion';
import { Launcher } from '../launcher/launcher';
import { recordUsage } from '../review/review';
import { openFillForm } from '../launcher/fill-form';
import { t } from '../utils/i18n';

const KEY_META = 'meta';

export class ContentController {
  private host = normalizeHost(location.hostname);
  private snapshot: HostSnapshot | null = null;
  private directEntries: SnippetSnapshotEntry[] = [];
  private launcher: Launcher;
  private launcherActive = false;
  private launcherTarget: EditableTarget | null = null;
  private composing = false;
  private busy = false;
  private repositionQueued = false;
  /** Trigger offset of the currently open launcher token. */
  private currentTriggerOffset: number | null = null;
  /** Trigger offset the user dismissed, so we don't immediately reopen it. */
  private suppressedOffset: number | null = null;

  constructor() {
    this.launcher = new Launcher({
      onChoose: (entry) => void this.handleChoose(entry),
      onDismiss: () => this.dismissLauncher(),
      onOpenInPanel: (entry) => void this.openInPanel(entry),
    });
  }

  async start(): Promise<void> {
    await this.refreshSnapshot();
    this.attachListeners();
  }

  private async refreshSnapshot(): Promise<void> {
    try {
      this.snapshot = await sendToBackground<HostSnapshot>({
        type: 'snapshot:getForHost',
        host: this.host,
      });
      this.directEntries = this.snapshot.entries.filter(
        (e) => e.shortcut && (e.expansionMode === 'delimiter' || e.expansionMode === 'immediate'),
      );
      if (!this.isActive()) this.closeLauncher();
    } catch {
      this.snapshot = null;
    }
  }

  private isActive(): boolean {
    const s = this.snapshot;
    return !!s && s.settings.enabledGlobally && !s.disabled && !s.paused;
  }

  private attachListeners(): void {
    document.addEventListener('input', this.onInput, true);
    document.addEventListener('keydown', this.onKeydown, true);
    document.addEventListener('compositionstart', () => (this.composing = true), true);
    document.addEventListener('compositionend', () => (this.composing = false), true);
    document.addEventListener('scroll', this.onScrollOrResize, true);
    window.addEventListener('resize', this.onScrollOrResize, true);

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[KEY_META]) void this.refreshSnapshot();
      if (area === 'session') void this.refreshSnapshot();
    });

    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === 'launcher:open') this.openLauncherAtActive();
    });
  }

  private onScrollOrResize = (): void => {
    if (!this.launcher.isOpen() || this.repositionQueued) return;
    this.repositionQueued = true;
    requestAnimationFrame(() => {
      this.repositionQueued = false;
      if (this.launcherTarget) this.launcher.reposition(this.anchorFor(this.launcherTarget));
    });
  };

  private onInput = (event: Event): void => {
    if (isSyntheticEvent(event)) return;
    if (this.composing || this.busy) return;
    if (!this.isActive()) return;

    const target = findEditableInPath(event.composedPath()) ?? getActiveEditable(document);
    if (!target) {
      this.closeLauncher();
      return;
    }

    const eligibility = evaluateField(target.element, this.eligibilitySettings());
    if (!eligibility.eligible) {
      this.closeLauncher();
      return;
    }

    const { before, collapsed } = readBeforeCaret(target, MAX_MATCH_BUFFER);
    if (!collapsed) {
      this.closeLauncher();
      return;
    }

    const launcherChar = this.snapshot!.settings.launcherCharacter;

    if (this.launcherActive) {
      this.updateLauncher(target, before, launcherChar);
      return;
    }

    // Activate when a launcher token sits at the caret. This handles both the
    // just-typed "/" and the case where the first keystroke arrived before the
    // snapshot was ready (activation would otherwise be missed).
    const parsed = extractLauncherQuery(before, launcherChar);
    if (parsed) {
      if (parsed.triggerOffset !== this.suppressedOffset) {
        this.activateLauncher(target, before, launcherChar);
      }
      return;
    }

    // No launcher token before the caret: clear any dismissal and try to expand.
    this.suppressedOffset = null;
    this.tryDirectExpansion(target, before);
  };

  private onKeydown = (event: KeyboardEvent): void => {
    if (!this.launcher.isOpen()) return;
    if (this.composing) return;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        event.stopPropagation();
        this.launcher.move(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        event.stopPropagation();
        this.launcher.move(-1);
        break;
      case 'Enter':
        event.preventDefault();
        event.stopPropagation();
        if (event.metaKey || event.ctrlKey) this.launcher.openCurrentInPanel();
        else this.launcher.chooseCurrent();
        break;
      case 'Tab':
        if (this.snapshot?.settings.selectWithTab) {
          event.preventDefault();
          event.stopPropagation();
          this.launcher.chooseCurrent();
        } else {
          this.closeLauncher();
        }
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        this.dismissLauncher();
        break;
      default:
        break;
    }
  };

  private activateLauncher(target: EditableTarget, before: string, launcherChar: string): void {
    this.launcherActive = true;
    this.launcherTarget = target;
    this.suppressedOffset = null;
    this.updateLauncher(target, before, launcherChar, true);
  }

  private updateLauncher(
    target: EditableTarget,
    before: string,
    launcherChar: string,
    initial = false,
  ): void {
    const parsed = extractLauncherQuery(before, launcherChar);
    if (!parsed) {
      this.closeLauncher();
      return;
    }
    this.currentTriggerOffset = parsed.triggerOffset;
    const query = parsed.query;
    const results = rankLauncherEntries(this.snapshot!.entries, query, 8);
    const showOnEmpty = this.snapshot!.settings.openLauncherOnEmptyQuery;

    if (query === '' && !showOnEmpty) {
      if (this.launcher.isOpen()) this.launcher.close();
      return;
    }

    const anchor = this.anchorFor(target);
    if (initial || !this.launcher.isOpen()) {
      this.launcher.show(results, query, anchor);
    } else {
      this.launcher.update(results, query, anchor);
    }
  }

  private anchorFor(target: EditableTarget): DOMRect {
    return getCaretRect(target.element, target.kind) ?? target.element.getBoundingClientRect();
  }

  private openLauncherAtActive(): void {
    if (!this.isActive()) return;
    const target = getActiveEditable(document);
    if (!target) return;
    if (!evaluateField(target.element, this.eligibilitySettings()).eligible) return;
    this.launcherActive = true;
    this.launcherTarget = target;
    const results = rankLauncherEntries(this.snapshot!.entries, '', 8);
    this.launcher.show(results, '', this.anchorFor(target));
  }

  private closeLauncher(): void {
    this.launcherActive = false;
    this.launcherTarget = null;
    this.currentTriggerOffset = null;
    this.launcher.close();
  }

  /** Dismiss the launcher and remember the trigger so it does not reopen. */
  private dismissLauncher(): void {
    this.suppressedOffset = this.currentTriggerOffset;
    this.closeLauncher();
  }

  private tryDirectExpansion(target: EditableTarget, before: string): void {
    if (this.directEntries.length === 0) return;
    const match = findDirectMatch(before, this.directEntries, this.snapshot!.settings.delimiters);
    if (!match) return;
    void this.performExpansion(target, before, match);
  }

  private async performExpansion(
    target: EditableTarget,
    before: string,
    match: DirectMatch,
  ): Promise<void> {
    const preserveDelimiter = this.snapshot!.settings.preserveDelimiter;
    const startBack = before.length - match.matchStart;
    let endBack = before.length - match.matchEnd;
    if (match.delimiter && !preserveDelimiter) endBack = 0;
    await this.resolveAndInsert(target, match.entry, { startBack, endBack });
  }

  private async handleChoose(entry: SnippetSnapshotEntry): Promise<void> {
    const target = this.launcherTarget;
    this.closeLauncher();
    if (!target) return;
    const { before } = readBeforeCaret(target, MAX_MATCH_BUFFER);
    const launcherChar = this.snapshot!.settings.launcherCharacter;
    const parsed = extractLauncherQuery(before, launcherChar);
    const queryLen = parsed ? parsed.query.length : 0;
    const startBack = launcherChar.length + queryLen;
    await this.resolveAndInsert(target, entry, { startBack, endBack: 0 });
  }

  private async resolveAndInsert(
    target: EditableTarget,
    entry: SnippetSnapshotEntry,
    window: { startBack: number; endBack: number },
  ): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const bundle = await sendToBackground<{ rootId: string; snippets: ResolvableSnippet[] }>({
        type: 'snippet:getResolvable',
        id: entry.id,
      });
      const root = bundle.snippets.find((s) => s.id === bundle.rootId);
      if (!root) return;

      const byShortcut = new Map<string, ResolvableSnippet>();
      for (const s of bundle.snippets) if (s.shortcut) byShortcut.set(s.shortcut, s);
      const lookup = (shortcut: string) => byShortcut.get(shortcut);

      const selection = this.captureSelection(target);

      const { fields, errors: fieldErrors } = collectFields(root, lookup);
      if (fieldErrors.length > 0) {
        this.notify(fieldErrors[0]!);
        return;
      }

      let fieldValues: Record<string, string> = {};
      if (fields.length > 0) {
        const result = await openFillForm(fields, entry.name);
        if (result === null) return; // cancelled: leave trigger unchanged
        fieldValues = result;
      }

      const ctx: ResolveContext = {
        fieldValues,
        now: new Date(),
        locale: this.snapshot!.settings.locale,
        timezone: this.snapshot!.settings.timezone || undefined,
        pageTitle: document.title,
        pageUrl: location.href,
        selection,
        lookup,
      };

      const plain = resolvePlain(root, ctx);
      if (plain.errors.length > 0) {
        this.notify(plain.errors[0]!);
        return;
      }

      const wantsRich = entry.format === 'rich' && target.kind === 'contenteditable';
      const html = wantsRich ? resolveHtml(root, ctx).html : undefined;

      const result = insertResolved(target, window, {
        format: entry.format,
        plainText: plain.plainText,
        html,
        cursorOffset: plain.cursorOffset,
      });

      // Count each successful snippet insertion toward the local review prompt.
      void recordUsage();

      if (result.fellBackToPlain && entry.format === 'rich') {
        this.notify(t('notifyFormattedBlocked'));
      }
    } catch (err) {
      this.notify(t('notifyInsertionFailed'));
      console.error('[SlashText] insertion failed', err);
    } finally {
      this.busy = false;
    }
  }

  private captureSelection(target: EditableTarget): string {
    try {
      if (target.kind === 'input' || target.kind === 'textarea') {
        const el = target.element as HTMLInputElement | HTMLTextAreaElement;
        const start = el.selectionStart ?? 0;
        const end = el.selectionEnd ?? 0;
        return start !== end ? el.value.slice(start, end) : '';
      }
      return target.element.ownerDocument.defaultView?.getSelection()?.toString() ?? '';
    } catch {
      return '';
    }
  }

  private async openInPanel(entry: SnippetSnapshotEntry): Promise<void> {
    this.closeLauncher();
    try {
      await sendToBackground({ type: 'panel:open' });
    } catch {
      // best effort
    }
    void entry;
  }

  private eligibilitySettings() {
    const s = this.snapshot!.settings;
    return {
      disableInTelephoneFields: s.disableInTelephoneFields,
      disableInEmailFields: s.disableInEmailFields,
      disableInNumericFields: s.disableInNumericFields,
    };
  }

  private notify(message: string): void {
    try {
      const host = document.createElement('div');
      const root = host.attachShadow({ mode: 'open' });
      const box = document.createElement('div');
      box.textContent = message;
      box.style.cssText = `position:fixed;bottom:16px;left:50%;transform:translateX(-50%);
        z-index:2147483647;background:#16181d;color:#fff;padding:10px 14px;border-radius:8px;
        font:13px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:min(90vw,420px)`;
      root.appendChild(box);
      (document.body ?? document.documentElement).appendChild(host);
      setTimeout(() => host.remove(), 4000);
    } catch {
      // ignore
    }
  }
}
