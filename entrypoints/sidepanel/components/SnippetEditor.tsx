import { useMemo, useState } from 'react';
import type { ExpansionMode, FillField, Folder, Snippet, SnippetFormat, Tag } from '@/src/domain/models';
import { snippetSchema } from '@/src/domain/schemas';
import { countCursorTokens, collectFields } from '@/src/domain/tokens';
import { findShortcutCollision } from '@/src/domain/matching';
import { sanitizeHtml, htmlToPlainText } from '@/src/utils/sanitize';
import { nowIso } from '@/src/domain/ids';
import { t } from '@/src/utils/i18n';
import { Button, Field, inputClass, Toggle, Badge } from './ui';
import { IconChevronLeft, IconTrash, IconCopy, IconStar, IconStarFilled } from './Icons';
import { RichEditor } from './RichEditor';
import { TokenMenu } from './TokenMenu';
import { FieldsEditor } from './FieldsEditor';

interface Props {
  snippet: Snippet;
  allSnippets: Snippet[];
  folders: Folder[];
  tags: Tag[];
  onSave: (snippet: Snippet) => void;
  onDelete: (id: string) => void;
  onDuplicate: (snippet: Snippet) => void;
  onBack: () => void;
  onCreateFolder: (name: string) => Promise<string>;
  onCreateTag: (name: string) => Promise<string>;
  onDirtyChange: (dirty: boolean) => void;
}

export function SnippetEditor(props: Props) {
  const { snippet, allSnippets, folders, tags } = props;
  const [draft, setDraft] = useState<Snippet>(snippet);
  const [dirty, setDirtyState] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [insertToken, setInsertToken] = useState<((t: string) => void) | null>(null);
  const isNew = !allSnippets.some((s) => s.id === snippet.id);

  const setDirty = (v: boolean) => {
    setDirtyState(v);
    props.onDirtyChange(v);
  };

  const patch = (partial: Partial<Snippet>) => {
    setDraft((prev) => ({ ...prev, ...partial }));
    setDirty(true);
  };

  const collision = useMemo(() => {
    if (!draft.shortcut || draft.expansion.mode === 'launcher_only') return false;
    return findShortcutCollision(
      {
        id: draft.id,
        shortcut: draft.shortcut,
        caseSensitive: draft.expansion.caseSensitive,
        expansionMode: draft.expansion.mode,
        scopeGlobal: draft.scope.kind === 'global',
        domains: draft.scope.domains,
      },
      allSnippets.map((s) => ({
        id: s.id,
        shortcut: s.shortcut,
        enabled: s.enabled,
        caseSensitive: s.expansion.caseSensitive,
        expansionMode: s.expansion.mode,
        scopeGlobal: s.scope.kind === 'global',
        domains: s.scope.domains,
      })),
    );
  }, [draft, allSnippets]);

  const changeFormat = (format: SnippetFormat) => {
    if (format === draft.format) return;
    if (format === 'rich') {
      const html = draft.plainText
        ? draft.plainText
            .split('\n')
            .map((line) => `<p>${escapeHtml(line) || '<br>'}</p>`)
            .join('')
        : '<p></p>';
      patch({ format, sanitizedHtml: sanitizeHtml(html) });
    } else {
      patch({ format, plainText: draft.sanitizedHtml ? htmlToPlainText(draft.sanitizedHtml) : draft.plainText, sanitizedHtml: undefined });
    }
  };

  const insertIntoContent = (token: string) => {
    if (draft.format === 'rich' && insertToken) {
      insertToken(token);
    } else {
      patch({ plainText: `${draft.plainText}${token}` });
    }
  };

  const validate = (candidate: Snippet): string[] => {
    const problems: string[] = [];
    const parsed = snippetSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) problems.push(issue.message);
    }
    if (countCursorTokens(candidate.plainText) > 1) problems.push(t('snippetOneCursorAllowed'));
    const bySc = new Map(allSnippets.filter((s) => s.shortcut).map((s) => [s.shortcut!, s] as const));
    const lookup = (sc: string) => {
      const found = bySc.get(sc);
      return found ? { id: found.id, shortcut: found.shortcut, plainText: found.plainText, sanitizedHtml: found.sanitizedHtml, fields: found.fields } : undefined;
    };
    const { errors: fieldErrors } = collectFields(
      { id: candidate.id, shortcut: candidate.shortcut, plainText: candidate.plainText, sanitizedHtml: candidate.sanitizedHtml, fields: candidate.fields },
      lookup,
    );
    problems.push(...fieldErrors);
    return problems;
  };

  const handleSave = () => {
    const candidate: Snippet = {
      ...draft,
      name: draft.name.trim(),
      shortcut: draft.shortcut?.trim() || undefined,
      plainText: draft.format === 'rich' && draft.sanitizedHtml ? htmlToPlainText(draft.sanitizedHtml) : draft.plainText,
      sanitizedHtml: draft.format === 'rich' && draft.sanitizedHtml ? sanitizeHtml(draft.sanitizedHtml) : undefined,
      updatedAt: nowIso(),
    };
    const problems = validate(candidate);
    if (problems.length > 0) {
      setErrors(problems);
      return;
    }
    setErrors([]);
    setDirty(false);
    props.onSave(candidate);
  };

  const toggleTag = (tagId: string) => {
    patch({
      tagIds: draft.tagIds.includes(tagId)
        ? draft.tagIds.filter((t) => t !== tagId)
        : [...draft.tagIds, tagId],
    });
  };

  const addDomain = async (value: string) => {
    const v = value.trim().toLowerCase();
    if (!v || draft.scope.domains.includes(v)) return;
    patch({ scope: { kind: 'domains', domains: [...draft.scope.domains, v] } });
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2 dark:border-neutral-800">
        <button onClick={props.onBack} aria-label={t('commonBackToList')} className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <IconChevronLeft />
        </button>
        <h1 className="flex-1 truncate text-sm font-bold">{isNew ? t('snippetNew') : t('snippetEdit')}</h1>
        <button
          aria-label={draft.favorite ? t('commonUnfavorite') : t('commonFavorite')}
          onClick={() => patch({ favorite: !draft.favorite })}
          className="rounded-lg p-1 text-amber-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          {draft.favorite ? <IconStarFilled /> : <IconStar />}
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {errors.length > 0 ? (
          <div className="rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
            <ul className="list-inside list-disc">
              {errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t('snippetName')} htmlFor="snippet-name">
            <input
              id="snippet-name"
              className={inputClass}
              value={draft.name}
              maxLength={120}
              onChange={(e) => patch({ name: e.target.value })}
              placeholder={t('snippetNamePlaceholder')}
            />
          </Field>
          <Field label={t('snippetShortcut')} hint={collision ? '' : t('snippetShortcutHint')} htmlFor="snippet-shortcut">
            <input
              id="snippet-shortcut"
              className={`${inputClass} ${collision ? 'border-amber-500' : ''}`}
              value={draft.shortcut ?? ''}
              maxLength={40}
              onChange={(e) => patch({ shortcut: e.target.value.replace(/\s/g, '') })}
              placeholder={t('snippetShortcutPlaceholder')}
            />
            {collision ? (
              <span className="mt-1 block text-[11px] font-semibold text-amber-600">
                {t('snippetShortcutConflict')}
              </span>
            ) : null}
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t('snippetExpansion')} htmlFor="expansion-mode">
            <select
              id="expansion-mode"
              className={inputClass}
              value={draft.expansion.mode}
              onChange={(e) => patch({ expansion: { ...draft.expansion, mode: e.target.value as ExpansionMode } })}
            >
              <option value="launcher_only">{t('settingsExpansionLauncherTyped')}</option>
              <option value="delimiter">{t('settingsExpansionDelimiterTyped')}</option>
              <option value="immediate">{t('settingsExpansionImmediateAdvanced')}</option>
            </select>
          </Field>
          <div className="flex items-end gap-4 pb-1">
            <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
              <Toggle checked={draft.expansion.caseSensitive} onChange={(v) => patch({ expansion: { ...draft.expansion, caseSensitive: v } })} label={t('snippetCaseSensitive')} />
              {t('snippetCaseSensitive')}
            </label>
            <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
              <Toggle checked={draft.enabled} onChange={(v) => patch({ enabled: v })} label={t('commonEnabled')} />
              {t('commonEnabled')}
            </label>
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">{t('snippetContent')}</span>
            <div className="flex items-center gap-2">
              <div className="flex rounded-lg border border-neutral-300 text-xs dark:border-neutral-700">
                <button
                  onClick={() => changeFormat('plain')}
                  className={`rounded-l-lg px-2 py-1 ${draft.format === 'plain' ? 'bg-indigo-600 text-white' : ''}`}
                >
                  {t('libraryPlain')}
                </button>
                <button
                  onClick={() => changeFormat('rich')}
                  className={`rounded-r-lg px-2 py-1 ${draft.format === 'rich' ? 'bg-indigo-600 text-white' : ''}`}
                >
                  {t('libraryRich')}
                </button>
              </div>
              <TokenMenu onInsert={insertIntoContent} />
            </div>
          </div>
          {draft.format === 'rich' ? (
            <RichEditor
              html={draft.sanitizedHtml ?? ''}
              onChange={(html) => patch({ sanitizedHtml: html })}
              onInsertTokenRef={(fn) => setInsertToken(() => fn)}
            />
          ) : (
            <textarea
              className={`${inputClass} min-h-32 font-mono`}
              value={draft.plainText}
              onChange={(e) => patch({ plainText: e.target.value })}
              placeholder={t('snippetContentPlaceholder')}
              aria-label={t('richEditorSnippetContent')}
            />
          )}
        </div>

        <details className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-800" open={draft.fields.length > 0}>
          <summary className="cursor-pointer text-xs font-semibold text-neutral-700 dark:text-neutral-300">
            {t('snippetFillFields')} {draft.fields.length > 0 ? <Badge className="ml-1 bg-indigo-100 text-indigo-700">{draft.fields.length}</Badge> : null}
          </summary>
          <div className="mt-3">
            <FieldsEditor fields={draft.fields} onChange={(fields: FillField[]) => patch({ fields })} />
          </div>
        </details>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t('snippetFolder')} htmlFor="folder">
            <select
              id="folder"
              className={inputClass}
              value={draft.folderId ?? ''}
              onChange={async (e) => {
                if (e.target.value === '__new__') {
                  const name = window.prompt(t('snippetNewFolderPrompt'));
                  if (name) patch({ folderId: await props.onCreateFolder(name) });
                } else {
                  patch({ folderId: e.target.value || undefined });
                }
              }}
            >
              <option value="">{t('snippetUnfiled')}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
              <option value="__new__">{t('snippetNewFolder')}</option>
            </select>
          </Field>

          <Field label={t('snippetScope')} htmlFor="scope">
            <select
              id="scope"
              className={inputClass}
              value={draft.scope.kind}
              onChange={(e) =>
                patch({ scope: e.target.value === 'global' ? { kind: 'global', domains: [] } : { kind: 'domains', domains: draft.scope.domains } })
              }
            >
              <option value="global">{t('commonAllSites')}</option>
              <option value="domains">{t('snippetSpecificSites')}</option>
            </select>
          </Field>
        </div>

        {draft.scope.kind === 'domains' ? (
          <div>
            <span className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">{t('snippetSites')}</span>
            <div className="mb-2 flex flex-wrap gap-1">
              {draft.scope.domains.map((d) => (
                <span key={d} className="inline-flex items-center gap-1 rounded bg-neutral-100 px-2 py-0.5 text-xs dark:bg-neutral-800">
                  {d}
                  <button aria-label={t('snippetRemoveHost', d)} onClick={() => patch({ scope: { kind: 'domains', domains: draft.scope.domains.filter((x) => x !== d) } })}>
                    ×
                  </button>
                </span>
              ))}
              {draft.scope.domains.length === 0 ? <span className="text-xs text-neutral-400">{t('snippetNoSites')}</span> : null}
            </div>
            <input
              className={inputClass}
              placeholder={t('snippetDomainPlaceholder')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void addDomain((e.target as HTMLInputElement).value);
                  (e.target as HTMLInputElement).value = '';
                }
              }}
            />
          </div>
        ) : null}

        <div>
          <span className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">{t('snippetTags')}</span>
          <div className="flex flex-wrap gap-1">
            {tags.map((t) => (
              <button
                key={t.id}
                onClick={() => toggleTag(t.id)}
                className={`rounded-full px-2.5 py-0.5 text-xs ${
                  draft.tagIds.includes(t.id)
                    ? 'bg-indigo-600 text-white'
                    : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'
                }`}
              >
                {t.name}
              </button>
            ))}
            <button
              onClick={async () => {
                const name = window.prompt(t('snippetNewTagPrompt'));
                if (name) {
                  const id = await props.onCreateTag(name);
                  toggleTag(id);
                }
              }}
              className="rounded-full border border-dashed border-neutral-300 px-2.5 py-0.5 text-xs text-neutral-500 dark:border-neutral-600"
            >
              {t('snippetTagButton')}
            </button>
          </div>
        </div>
      </div>

      <footer className="flex items-center gap-2 border-t border-neutral-200 p-3 dark:border-neutral-800">
        <Button variant="primary" onClick={handleSave} disabled={!dirty && !isNew}>
          {t('commonSave')}
        </Button>
        {!isNew ? (
          <>
            <Button variant="ghost" onClick={() => props.onDuplicate(draft)} aria-label={t('commonDuplicate')}>
              <IconCopy /> {t('commonDuplicate')}
            </Button>
            <Button variant="ghost" className="ml-auto text-red-600" onClick={() => props.onDelete(draft.id)} aria-label={t('commonDelete')}>
              <IconTrash /> {t('commonDelete')}
            </Button>
          </>
        ) : null}
      </footer>
    </div>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
