import { useEffect, useState } from 'react';
import { useLibrary } from '@/src/ui/useLibrary';
import { actions } from '@/src/ui/actions';
import { applyTheme } from '@/src/ui/theme';
import { createSnippet, createFolder, createTag, duplicateSnippet } from '@/src/ui/factories';
import { DEFAULT_FILTERS, type SnippetFilters } from '@/src/ui/search';
import { t } from '@/src/utils/i18n';
import type { Settings, Snippet } from '@/src/domain/models';
import { ToastProvider, useToasts } from './components/Toasts';
import { LibraryView } from './components/LibraryView';
import { SnippetEditor } from './components/SnippetEditor';
import { SettingsView } from './components/SettingsView';
import { DataView } from './components/DataView';
import { SiteControls } from './components/SiteControls';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ReviewPrompt } from './components/ReviewPrompt';
import { shouldPromptForReview } from '@/src/review/review';

type View = 'list' | 'editor' | 'settings' | 'data' | 'site';

function Shell() {
  const library = useLibrary();
  const { notify } = useToasts();
  const [view, setView] = useState<View>('list');
  const [editing, setEditing] = useState<Snippet | null>(null);
  const [filters, setFilters] = useState<SnippetFilters>(DEFAULT_FILTERS);
  const [dirty, setDirty] = useState(false);
  const [pendingNav, setPendingNav] = useState<null | (() => void)>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);

  useEffect(() => {
    applyTheme(library.settings.theme);
  }, [library.settings.theme]);

  // Offer the review prompt once the local usage threshold is reached.
  useEffect(() => {
    void shouldPromptForReview().then(setShowReview);
  }, []);

  // Consume a "create from selection" prefill when the panel opens.
  useEffect(() => {
    if (library.loading) return;
    void actions.consumePrefill().then((res) => {
      if (res?.text) {
        setEditing(createSnippet(library.settings, { plainText: res.text, name: '' }));
        setView('editor');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library.loading]);

  const guardedNav = (fn: () => void) => {
    if (dirty && view === 'editor') {
      setPendingNav(() => fn);
    } else {
      fn();
    }
  };

  const openEditor = (snippet: Snippet) => {
    setEditing(snippet);
    setView('editor');
    setDirty(false);
  };

  const createNew = () => openEditor(createSnippet(library.settings));

  const handleSave = async (snippet: Snippet) => {
    await actions.saveSnippet(snippet);
    setDirty(false);
    setEditing(snippet);
    notify(t('toastSnippetSaved'), 'success');
    setView('list');
  };

  const handleDelete = async (id: string) => {
    await actions.deleteSnippet(id);
    setConfirmDelete(null);
    setDirty(false);
    setView('list');
    notify(t('toastSnippetDeleted'), 'info');
  };

  const handleDuplicate = async (snippet: Snippet) => {
    const copy = duplicateSnippet(snippet);
    await actions.saveSnippet(copy);
    openEditor(copy);
    notify(t('toastSnippetDuplicated'), 'success');
  };

  const createFolderAction = async (name: string): Promise<string> => {
    const folder = createFolder(name.trim(), library.folders.length);
    await actions.saveFolder(folder);
    return folder.id;
  };

  const createTagAction = async (name: string): Promise<string> => {
    const existing = library.tags.find((t) => t.name.toLowerCase() === name.trim().toLowerCase());
    if (existing) return existing.id;
    const tag = createTag(name.trim());
    await actions.saveTag(tag);
    return tag.id;
  };

  const saveSettings = async (settings: Settings) => {
    await actions.updateSettings(settings);
  };

  return (
    <div className="mx-auto flex h-full max-w-[600px] flex-col bg-white text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100">
      {view === 'list' && (
        <LibraryView
          snippets={library.snippets}
          folders={library.folders}
          tags={library.tags}
          filters={filters}
          onFiltersChange={setFilters}
          onOpen={openEditor}
          onCreate={createNew}
          onOpenSettings={() => setView('settings')}
          onOpenData={() => setView('data')}
          onOpenSite={() => setView('site')}
          pausedActive={false}
        />
      )}

      {view === 'editor' && editing && (
        <SnippetEditor
          key={editing.id}
          snippet={editing}
          allSnippets={library.snippets}
          folders={library.folders}
          tags={library.tags}
          onSave={handleSave}
          onDelete={(id) => setConfirmDelete(id)}
          onDuplicate={handleDuplicate}
          onBack={() => guardedNav(() => setView('list'))}
          onCreateFolder={createFolderAction}
          onCreateTag={createTagAction}
          onDirtyChange={setDirty}
        />
      )}

      {view === 'settings' && (
        <SettingsView
          settings={library.settings}
          onSave={saveSettings}
          onClearPauses={() => void actions.clearPauses().then(() => notify(t('toastClearedTemporaryPauses'), 'info'))}
          onBack={() => setView('list')}
        />
      )}

      {view === 'data' && (
        <DataView
          library={library}
          onApplyImport={async (payload) => {
            await actions.applyImport(payload);
          }}
          onReset={async () => {
            await actions.resetAll();
          }}
          notify={notify}
          onBack={() => setView('list')}
        />
      )}

      {view === 'site' && <SiteControls onBack={() => setView('list')} notify={notify} />}

      {confirmDelete && (
        <ConfirmDialog
          title={t('confirmDeleteSnippetTitle')}
          message={t('confirmDeleteSnippetMessage')}
          confirmLabel={t('commonDelete')}
          danger
          onConfirm={() => handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      {pendingNav && (
        <ConfirmDialog
          title={t('confirmDiscardChangesTitle')}
          message={t('confirmDiscardChangesMessage')}
          confirmLabel={t('commonDiscard')}
          danger
          onConfirm={() => {
            setDirty(false);
            const fn = pendingNav;
            setPendingNav(null);
            fn();
          }}
          onCancel={() => setPendingNav(null)}
        />
      )}

      {showReview && <ReviewPrompt onClose={() => setShowReview(false)} />}
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
