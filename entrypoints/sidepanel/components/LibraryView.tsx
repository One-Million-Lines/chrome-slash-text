import { useMemo, useState } from 'react';
import type { Folder, Snippet, Tag } from '@/src/domain/models';
import {
  filterSnippets,
  type SnippetFilters,
  type SortKey,
  type StatusFilter,
} from '@/src/ui/search';
import { t } from '@/src/utils/i18n';
import { IconSearch, IconPlus, IconStarFilled, IconSettings, IconDatabase, IconGlobe } from './Icons';
import { Badge } from './ui';

interface Props {
  snippets: Snippet[];
  folders: Folder[];
  tags: Tag[];
  filters: SnippetFilters;
  onFiltersChange: (filters: SnippetFilters) => void;
  onOpen: (snippet: Snippet) => void;
  onCreate: () => void;
  onOpenSettings: () => void;
  onOpenData: () => void;
  onOpenSite: () => void;
  pausedActive: boolean;
}

export function LibraryView(props: Props) {
  const { snippets, folders, tags, filters } = props;
  const [showFilters, setShowFilters] = useState(false);

  const results = useMemo(
    () => filterSnippets(snippets, filters, folders, tags),
    [snippets, filters, folders, tags],
  );

  const set = (partial: Partial<SnippetFilters>) => props.onFiltersChange({ ...filters, ...partial });
  const folderName = (id?: string) => folders.find((f) => f.id === id)?.name;

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-neutral-200 px-3 py-2 dark:border-neutral-800">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 font-bold">
            <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-xs text-white">/</span>
            <span className="text-sm">SlashText</span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <button aria-label={t('librarySiteControls')} title={t('librarySiteControls')} onClick={props.onOpenSite} className="relative rounded-lg p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <IconGlobe />
              {props.pausedActive ? <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-500" /> : null}
            </button>
            <button aria-label={t('libraryBackupData')} title={t('libraryBackupData')} onClick={props.onOpenData} className="rounded-lg p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <IconDatabase />
            </button>
            <button aria-label={t('librarySettings')} title={t('librarySettings')} onClick={props.onOpenSettings} className="rounded-lg p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              <IconSettings />
            </button>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <div className="relative flex-1">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" width={14} height={14} />
            <input
              className="w-full rounded-lg border border-neutral-300 bg-white py-1.5 pl-8 pr-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900"
              placeholder={t('librarySearchPlaceholder')}
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
              aria-label={t('librarySearchAria')}
            />
          </div>
          <button
            onClick={props.onCreate}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <IconPlus width={16} height={16} /> {t('libraryNew')}
          </button>
        </div>

        <div className="mt-2 flex items-center gap-1 text-xs">
          {(['all', 'favorites', 'disabled'] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => set({ status: s })}
              className={`rounded-full px-2.5 py-1 capitalize ${
                filters.status === s ? 'bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-900' : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {s === 'all' ? t('libraryStatusAll') : s === 'favorites' ? t('libraryStatusFavorites') : t('libraryStatusDisabled')}
            </button>
          ))}
          <button onClick={() => setShowFilters((v) => !v)} className="ml-auto text-neutral-500 hover:underline">
            {showFilters ? t('libraryHideFilters') : t('libraryMoreFilters')}
          </button>
        </div>

        {showFilters ? (
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <select className="rounded border border-neutral-300 bg-white px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900" value={filters.folderId ?? ''} onChange={(e) => set({ folderId: e.target.value || null })}>
              <option value="">{t('libraryAllFolders')}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
            <select className="rounded border border-neutral-300 bg-white px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900" value={filters.tagId ?? ''} onChange={(e) => set({ tagId: e.target.value || null })}>
              <option value="">{t('libraryAllTags')}</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <select className="rounded border border-neutral-300 bg-white px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900" value={filters.scope} onChange={(e) => set({ scope: e.target.value as SnippetFilters['scope'] })}>
              <option value="all">{t('libraryAnyScope')}</option>
              <option value="global">{t('libraryGlobalOnly')}</option>
              <option value="site">{t('librarySiteSpecific')}</option>
            </select>
            <select className="rounded border border-neutral-300 bg-white px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900" value={filters.format} onChange={(e) => set({ format: e.target.value as SnippetFilters['format'] })}>
              <option value="all">{t('libraryAnyFormat')}</option>
              <option value="plain">{t('libraryPlain')}</option>
              <option value="rich">{t('libraryRich')}</option>
            </select>
            <select className="rounded border border-neutral-300 bg-white px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900" value={filters.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
              <option value="name">{t('librarySortName')}</option>
              <option value="updated">{t('librarySortUpdated')}</option>
              <option value="shortcut">{t('librarySortShortcut')}</option>
            </select>
            <label className="flex items-center gap-2 px-1">
              <input type="checkbox" checked={filters.hasFields} onChange={(e) => set({ hasFields: e.target.checked })} />
              {t('libraryHasFields')}
            </label>
          </div>
        ) : null}
      </header>

      <div className="flex-1 overflow-y-auto">
        {results.length === 0 ? (
          <EmptyState hasSnippets={snippets.length > 0} onCreate={props.onCreate} />
        ) : (
          <ul>
            {results.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => props.onOpen(s)}
                  className="flex w-full items-start gap-2 border-b border-neutral-100 px-3 py-2.5 text-left hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {s.favorite ? <IconStarFilled className="text-amber-500" width={12} height={12} /> : null}
                      <span className={`truncate text-sm font-semibold ${s.enabled ? '' : 'text-neutral-400 line-through'}`}>{s.name || t('commonUntitled')}</span>
                      {s.format === 'rich' ? <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">{t('commonRich')}</Badge> : null}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-neutral-500">{s.plainText.replace(/\s+/g, ' ').trim() || '—'}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] text-neutral-400">
                      {s.scope.kind === 'domains' ? <span>{s.scope.domains[0]}{s.scope.domains.length > 1 ? ` +${s.scope.domains.length - 1}` : ''}</span> : <span>{t('commonAllSites')}</span>}
                      {folderName(s.folderId) ? <span>· {folderName(s.folderId)}</span> : null}
                    </div>
                  </div>
                  {s.shortcut ? (
                    <code className="shrink-0 rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[11px] text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                      {s.shortcut}
                    </code>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function EmptyState({ hasSnippets, onCreate }: { hasSnippets: boolean; onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
      <p className="text-sm text-neutral-500">
        {hasSnippets ? t('libraryNoFilterMatches') : t('libraryNoSnippetsYet')}
      </p>
      <button onClick={onCreate} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500">
        <IconPlus width={16} height={16} /> {t('libraryCreateFirst')}
      </button>
    </div>
  );
}
