/**
 * The slash launcher — a presentational, framework-free component rendered in an
 * extension-owned open shadow root (spec §6.3, §11).
 *
 * It follows the ARIA combobox/listbox pattern. The content-script controller
 * owns matching state and drives the launcher via method calls; focus remains in
 * the page editor so typing continues to update the query.
 */
import type { SnippetSnapshotEntry } from '../domain/models';
import { t } from '../utils/i18n';
import { launcherStyles } from './styles';

export interface LauncherHandlers {
  onChoose: (entry: SnippetSnapshotEntry) => void;
  onDismiss: () => void;
  onOpenInPanel: (entry: SnippetSnapshotEntry) => void;
}

const CONTAINER_ID = 'slashtext-launcher-root';

export class Launcher {
  private host: HTMLDivElement | null = null;
  private root: ShadowRoot | null = null;
  private panel: HTMLDivElement | null = null;
  private list: HTMLUListElement | null = null;
  private queryLabel: HTMLSpanElement | null = null;
  private entries: SnippetSnapshotEntry[] = [];
  private selectedIndex = 0;
  private open = false;
  private outsideClickHandler = (e: MouseEvent) => this.handleOutsideClick(e);

  constructor(private readonly handlers: LauncherHandlers) {}

  isOpen(): boolean {
    return this.open;
  }

  getSelected(): SnippetSnapshotEntry | null {
    return this.entries[this.selectedIndex] ?? null;
  }

  private ensureMounted(): void {
    if (this.host) return;
    // Remove any stale launcher left by a previous controller instance (e.g.
    // after an extension hot-reload or when the script is injected again).
    document.getElementById(CONTAINER_ID)?.remove();
    const host = document.createElement('div');
    host.id = CONTAINER_ID;
    host.style.cssText = 'all: initial; position: static;';
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = launcherStyles;
    root.appendChild(style);

    const panel = document.createElement('div');
    panel.className = 'st-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', t('launcherAriaLabel'));

    const header = document.createElement('div');
    header.className = 'st-header';
    header.innerHTML = '<span>SlashText</span>';
    const q = document.createElement('span');
    q.className = 'st-q';
    header.appendChild(q);

    const list = document.createElement('ul');
    list.className = 'st-list';
    list.setAttribute('role', 'listbox');
    list.id = 'st-listbox';

    const footer = document.createElement('div');
    footer.className = 'st-footer';
    footer.append(
      this.shortcutHint('↑↓', t('launcherNavigate')),
      this.shortcutHint('↵', t('launcherInsert')),
      this.shortcutHint('esc', t('launcherClose')),
    );

    panel.append(header, list, footer);
    root.appendChild(panel);
    (document.body ?? document.documentElement).appendChild(host);

    this.host = host;
    this.root = root;
    this.panel = panel;
    this.list = list;
    this.queryLabel = q;
  }

  show(entries: SnippetSnapshotEntry[], query: string, anchor: DOMRect): void {
    this.ensureMounted();
    this.open = true;
    this.entries = entries;
    this.selectedIndex = 0;
    this.renderQuery(query);
    this.renderList();
    this.position(anchor);
    document.addEventListener('mousedown', this.outsideClickHandler, true);
  }

  update(entries: SnippetSnapshotEntry[], query: string, anchor: DOMRect | null): void {
    if (!this.open) return;
    this.entries = entries;
    if (this.selectedIndex >= entries.length) this.selectedIndex = Math.max(0, entries.length - 1);
    this.renderQuery(query);
    this.renderList();
    if (anchor) this.position(anchor);
  }

  private renderQuery(query: string): void {
    if (this.queryLabel) this.queryLabel.textContent = query ? `/${query}` : '/';
  }

  private renderList(): void {
    if (!this.list) return;
    this.list.textContent = '';

    if (this.entries.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'st-empty';
      empty.textContent = t('launcherNoSnippetsFound');
      this.list.appendChild(empty);
      this.panel?.removeAttribute('aria-activedescendant');
      return;
    }

    this.entries.forEach((entry, index) => {
      const li = document.createElement('li');
      li.className = 'st-row';
      li.id = `st-opt-${index}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(index === this.selectedIndex));

      const main = document.createElement('div');
      main.className = 'st-main';
      const name = document.createElement('div');
      name.className = 'st-name';
      name.textContent = entry.name;
      const preview = document.createElement('div');
      preview.className = 'st-preview';
      preview.textContent = entry.preview || '—';
      main.append(name, preview);

      const badges = document.createElement('div');
      badges.className = 'st-badges';
      if (entry.favorite) badges.appendChild(this.badge('★', t('launcherBadgeFavorite')));
      if (entry.format === 'rich') badges.appendChild(this.badge(t('commonRich'), t('launcherBadgeRichText')));
      if (entry.hasFields) badges.appendChild(this.badge(t('tokenGroupFillIn'), t('launcherBadgeHasFields')));
      if (entry.domainScoped) badges.appendChild(this.badge(t('librarySiteSpecific'), t('launcherBadgeSiteSpecific')));

      li.append(main, badges);

      if (entry.shortcut) {
        const keycap = document.createElement('span');
        keycap.className = 'st-keycap';
        keycap.textContent = entry.shortcut;
        li.appendChild(keycap);
      }

      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        if (e.metaKey || e.ctrlKey) this.handlers.onOpenInPanel(entry);
        else this.handlers.onChoose(entry);
      });
      li.addEventListener('mousemove', () => {
        if (this.selectedIndex !== index) {
          this.selectedIndex = index;
          this.updateSelection();
        }
      });

      this.list!.appendChild(li);
    });

    this.updateSelection();
  }

  private badge(text: string, label: string): HTMLSpanElement {
    const el = document.createElement('span');
    el.className = 'st-badge';
    el.textContent = text;
    el.title = label;
    el.setAttribute('aria-label', label);
    return el;
  }

  private shortcutHint(keys: string, label: string): HTMLSpanElement {
    const el = document.createElement('span');
    for (const key of keys === '↑↓' ? ['↑', '↓'] : [keys]) {
      const kbd = document.createElement('kbd');
      kbd.textContent = key;
      el.appendChild(kbd);
    }
    el.append(` ${label}`);
    return el;
  }

  private updateSelection(): void {
    if (!this.list) return;
    const options = Array.from(this.list.querySelectorAll('.st-row'));
    options.forEach((opt, i) => {
      opt.setAttribute('aria-selected', String(i === this.selectedIndex));
    });
    const active = options[this.selectedIndex];
    if (active) {
      this.panel?.setAttribute('aria-activedescendant', active.id);
      (active as HTMLElement).scrollIntoView({ block: 'nearest' });
    }
  }

  move(delta: number): void {
    if (!this.open || this.entries.length === 0) return;
    const count = this.entries.length;
    this.selectedIndex = (this.selectedIndex + delta + count) % count;
    this.updateSelection();
  }

  chooseCurrent(): void {
    const entry = this.getSelected();
    if (entry) this.handlers.onChoose(entry);
  }

  openCurrentInPanel(): void {
    const entry = this.getSelected();
    if (entry) this.handlers.onOpenInPanel(entry);
  }

  private position(anchor: DOMRect): void {
    if (!this.panel) return;
    const margin = 6;
    const panelRect = this.panel.getBoundingClientRect();
    const width = panelRect.width || 340;
    const height = panelRect.height || 240;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = anchor.left;
    if (left + width > vw - margin) left = Math.max(margin, vw - width - margin);
    if (left < margin) left = margin;

    // Prefer below the caret; flip above when there is not enough room.
    let top = anchor.bottom + margin;
    if (top + height > vh - margin && anchor.top > height + margin) {
      top = anchor.top - height - margin;
    }
    if (top < margin) top = margin;

    this.panel.style.left = `${Math.round(left)}px`;
    this.panel.style.top = `${Math.round(top)}px`;
  }

  reposition(anchor: DOMRect | null): void {
    if (this.open && anchor) this.position(anchor);
  }

  private handleOutsideClick(e: MouseEvent): void {
    if (!this.open) return;
    const path = e.composedPath();
    if (this.host && path.includes(this.host)) return;
    this.handlers.onDismiss();
  }

  close(): void {
    this.open = false;
    this.entries = [];
    document.removeEventListener('mousedown', this.outsideClickHandler, true);
    if (this.panel) this.panel.style.left = '-9999px';
    if (this.list) this.list.textContent = '';
  }

  destroy(): void {
    this.close();
    this.host?.remove();
    this.host = null;
    this.root = null;
  }
}
