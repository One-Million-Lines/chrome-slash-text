import { useEffect, useMemo, useRef, useState } from 'react';
import { rankLauncherEntries } from '@/src/domain/matching';
import { loadStarterSnippets } from '@/src/domain/starter';
import { actions } from '@/src/ui/actions';
import { applyTheme } from '@/src/ui/theme';
import { t } from '@/src/utils/i18n';
import type { Snippet, SnippetSnapshotEntry } from '@/src/domain/models';

/** Self-contained launcher demo (the real content script does not run on extension pages). */
function DemoField() {
  const date = new Date().toISOString().slice(0, 10);
  const demoEntries = useMemo<SnippetSnapshotEntry[]>(
    () => [
      {
        id: '1',
        name: t('onboardingDemoEmailGreeting'),
        shortcut: ';hi',
        format: 'plain',
        favorite: true,
        scopeKind: 'global',
        domainScoped: false,
        expansionMode: 'launcher_only',
        caseSensitive: false,
        hasFields: true,
        preview: t('onboardingDemoEmailPreview'),
        searchText: `${t('onboardingDemoEmailGreeting')} ;hi ${t('onboardingDemoEmailPreview')}`,
      },
      {
        id: '2',
        name: t('onboardingDemoSignature'),
        shortcut: ';sig',
        format: 'plain',
        favorite: false,
        scopeKind: 'global',
        domainScoped: false,
        expansionMode: 'launcher_only',
        caseSensitive: false,
        hasFields: false,
        preview: t('onboardingDemoSignaturePreview'),
        searchText: `${t('onboardingDemoSignature')} ;sig ${t('onboardingDemoSignaturePreview')}`,
      },
      {
        id: '3',
        name: t('onboardingDemoCurrentDate'),
        shortcut: ';date',
        format: 'plain',
        favorite: false,
        scopeKind: 'global',
        domainScoped: false,
        expansionMode: 'launcher_only',
        caseSensitive: false,
        hasFields: false,
        preview: date,
        searchText: `${t('onboardingDemoCurrentDate')} ;date`,
      },
    ],
    [date],
  );
  const demoText = useMemo<Record<string, string>>(
    () => ({
      '1': `${t('onboardingDemoEmailPreview')} `,
      '2': t('onboardingDemoSignaturePreview').replace(', ', ',\n'),
      '3': date,
    }),
    [date],
  );
  const [value, setValue] = useState(t('onboardingDemoInitialText'));
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const results = useMemo(() => rankLauncherEntries(demoEntries, query, 5), [demoEntries, query]);

  const recompute = (text: string, caret: number) => {
    const before = text.slice(0, caret);
    const match = before.match(/(?:^|\s)\/(\S*)$/);
    if (match) {
      setOpen(true);
      setQuery(match[1] ?? '');
      setSelected(0);
    } else {
      setOpen(false);
    }
  };

  const choose = (entry: SnippetSnapshotEntry) => {
    const ta = taRef.current;
    if (!ta) return;
    const caret = ta.selectionEnd ?? value.length;
    const before = value.slice(0, caret);
    const start = before.lastIndexOf('/');
    const next = value.slice(0, start) + (demoText[entry.id] ?? '') + value.slice(caret);
    setValue(next);
    setOpen(false);
    setTimeout(() => ta.focus(), 0);
  };

  return (
    <div className="relative">
      <textarea
        ref={taRef}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          recompute(e.target.value, e.target.selectionEnd ?? 0);
        }}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setSelected((s) => (s + 1) % results.length); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSelected((s) => (s - 1 + results.length) % results.length); }
          else if (e.key === 'Enter') { e.preventDefault(); if (results[selected]) choose(results[selected]!); }
          else if (e.key === 'Escape') { setOpen(false); }
        }}
        className="min-h-28 w-full rounded-xl border border-neutral-300 bg-white p-3 font-mono text-sm shadow-inner focus:border-indigo-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900"
        aria-label={t('onboardingDemoAria')}
      />
      {open && results.length > 0 ? (
        <ul className="absolute left-3 top-14 z-10 w-72 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-neutral-800" role="listbox">
          {results.map((r, i) => (
            <li key={r.id}>
              <button
                onMouseDown={(e) => { e.preventDefault(); choose(r); }}
                onMouseMove={() => setSelected(i)}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${i === selected ? 'bg-indigo-50 dark:bg-indigo-900/40' : ''}`}
                role="option"
                aria-selected={i === selected}
              >
                <span>
                  <span className="font-semibold">{r.name}</span>
                  <span className="ml-2 text-xs text-neutral-500">{r.preview}</span>
                </span>
                {r.shortcut ? <code className="rounded bg-neutral-100 px-1 text-xs dark:bg-neutral-700">{r.shortcut}</code> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function Onboarding() {
  const [starters, setStarters] = useState<Snippet[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    applyTheme('system');
    void loadStarterSnippets().then((list) => {
      setStarters(list);
      setSelectedIds(new Set(list.map((s) => s.id)));
    });
  }, []);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const install = async () => {
    const chosen = starters.filter((s) => selectedIds.has(s.id));
    for (const s of chosen) await actions.saveSnippet(s);
    setInstalled(true);
  };

  const openPanel = async () => {
    try {
      const tab = await chrome.tabs.getCurrent();
      if (tab?.id != null) await chrome.sidePanel.open({ tabId: tab.id });
    } catch {
      // Fall back silently; the user can click the toolbar icon.
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-8 flex items-center gap-2">
        <span className="rounded-lg bg-indigo-600 px-2 py-1 text-lg font-bold text-white">/</span>
        <h1 className="text-2xl font-bold">SlashText</h1>
      </div>

      <p className="text-lg font-medium text-neutral-700 dark:text-neutral-200">{t('onboardingTagline')}</p>

      <section className="mt-6 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm dark:border-neutral-800 dark:bg-neutral-800/50">
        <h2 className="mb-2 font-bold">{t('onboardingPrivacyTitle')}</h2>
        <ul className="list-inside list-disc space-y-1 text-neutral-600 dark:text-neutral-300">
          <li>{t('onboardingPrivacySnippetStorage')}</li>
          <li>{t('onboardingPrivacyNoAccount')}</li>
          <li>{t('onboardingPrivacyCursor')}</li>
          <li>{t('onboardingPrivacyAccess')}</li>
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-neutral-400">{t('onboardingTryTitle')}</h2>
        <p className="mb-3 text-sm text-neutral-600 dark:text-neutral-300">{t('onboardingTryInstruction')}</p>
        <DemoField />
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-neutral-400">{t('onboardingStarterTitle')}</h2>
        <p className="mb-3 text-sm text-neutral-600 dark:text-neutral-300">{t('onboardingStarterDescription')}</p>
        <div className="space-y-2">
          {starters.map((s) => (
            <label key={s.id} className="flex items-center gap-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
              <input type="checkbox" checked={selectedIds.has(s.id)} onChange={() => toggle(s.id)} disabled={installed} />
              <span className="flex-1">
                <span className="font-semibold">{s.name}</span>
                <span className="ml-2 text-xs text-neutral-500">{s.plainText.replace(/\s+/g, ' ').slice(0, 60)}</span>
              </span>
              {s.shortcut ? <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs dark:bg-neutral-800">{s.shortcut}</code> : null}
            </label>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            onClick={install}
            disabled={installed || selectedIds.size === 0}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {installed
              ? t('onboardingInstalled')
              : selectedIds.size === 1
                ? t('onboardingInstallOne')
                : t('onboardingInstallMany', selectedIds.size)}
          </button>
          <button onClick={openPanel} className="rounded-lg bg-neutral-100 px-4 py-2 text-sm font-semibold hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700">
            {t('onboardingOpenSlashText')}
          </button>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-neutral-200 p-4 text-sm dark:border-neutral-800">
        <h2 className="mb-2 font-bold">{t('onboardingGoodToKnowTitle')}</h2>
        <ul className="list-inside list-disc space-y-1 text-neutral-600 dark:text-neutral-300">
          <li>{t('onboardingGoodPages')}</li>
          <li>{t('onboardingGoodSensitive')}</li>
          <li>{t('onboardingGoodImport')}</li>
        </ul>
      </section>

      <footer className="mt-10 text-center text-xs text-neutral-400">
        {t('onboardingFooter')}
      </footer>
    </div>
  );
}
