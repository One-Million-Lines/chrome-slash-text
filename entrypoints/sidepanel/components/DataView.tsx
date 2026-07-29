import { useState } from 'react';
import type { Settings, Snippet } from '@/src/domain/models';
import type { LibrarySnapshot } from '@/src/ui/useLibrary';
import {
  buildBackup,
  backupFilename,
  parseBackup,
  computePreview,
  prepareImport,
  type ImportPreview,
} from '@/src/import-export/json';
import {
  snippetsToCsv,
  parseCsvText,
  detectDelimiter,
  csvRowsToSnippets,
  CSV_COLUMNS,
  MAX_CSV_IMPORT_BYTES,
  type CsvMapping,
} from '@/src/import-export/csv';
import type { BackupBundle } from '@/src/domain/models';
import type { ImportStrategy } from '@/src/messaging/messages';
import { Button, inputClass } from './ui';
import { IconChevronLeft } from './Icons';

interface Props {
  library: LibrarySnapshot;
  onApplyImport: (payload: {
    folders: LibrarySnapshot['folders'];
    tags: LibrarySnapshot['tags'];
    snippets: Snippet[];
    replace: boolean;
    settings?: Settings;
  }) => Promise<void>;
  onReset: () => Promise<void>;
  notify: (message: string, kind?: 'info' | 'success' | 'error') => void;
  onBack: () => void;
}

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataView({ library, onApplyImport, onReset, notify, onBack }: Props) {
  const [jsonBundle, setJsonBundle] = useState<BackupBundle | null>(null);
  const [jsonPreview, setJsonPreview] = useState<ImportPreview | null>(null);
  const [strategy, setStrategy] = useState<ImportStrategy>('copy');
  const [includeSettings, setIncludeSettings] = useState(false);

  const [csvRows, setCsvRows] = useState<string[][] | null>(null);
  const [csvHeader, setCsvHeader] = useState<string[]>([]);
  const [csvHasHeader, setCsvHasHeader] = useState(true);
  const [csvMapping, setCsvMapping] = useState<CsvMapping>({ content: 2 });

  const [resetText, setResetText] = useState('');

  const usagePct = Math.min(100, Math.round((library.usage.bytesInUse / library.usage.quota) * 100));

  const exportJson = () => {
    const bundle = buildBackup({
      settings: library.settings,
      folders: library.folders,
      tags: library.tags,
      snippets: library.snippets,
    });
    download(backupFilename(), JSON.stringify(bundle, null, 2), 'application/json');
    notify('Backup exported.', 'success');
  };

  const onJsonFile = async (file: File) => {
    const text = await file.text();
    const result = parseBackup(text);
    if (!result.ok) {
      notify(result.error, 'error');
      return;
    }
    setJsonBundle(result.bundle);
    setJsonPreview(computePreview(result.bundle, library.snippets));
  };

  const applyJsonImport = async () => {
    if (!jsonBundle) return;
    const prepared = prepareImport(jsonBundle, library.snippets, strategy, includeSettings);
    await onApplyImport({ ...prepared, replace: false });
    notify(`Imported ${prepared.snippets.length} snippet(s).`, 'success');
    setJsonBundle(null);
    setJsonPreview(null);
  };

  const exportCsv = () => {
    download(
      `slashtext-${new Date().toISOString().slice(0, 10)}.csv`,
      snippetsToCsv(library.snippets, library.folders, library.tags),
      'text/csv',
    );
    notify('CSV exported.', 'success');
  };

  const onCsvFile = async (file: File) => {
    if (file.size > MAX_CSV_IMPORT_BYTES) {
      notify('CSV file is too large (limit 5 MB).', 'error');
      return;
    }
    const text = await file.text();
    const delimiter = detectDelimiter(text);
    const rows = parseCsvText(text, delimiter);
    if (rows.length === 0) {
      notify('No rows found in CSV.', 'error');
      return;
    }
    setCsvRows(rows);
    setCsvHeader(rows[0] ?? []);
    // Best-effort auto-map by header name.
    const header = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
    const idx = (name: string) => {
      const i = header.indexOf(name);
      return i === -1 ? undefined : i;
    };
    setCsvMapping({
      name: idx('name'),
      shortcut: idx('shortcut'),
      content: idx('content') ?? 0,
      folder: idx('folder'),
      tags: idx('tags'),
      domains: idx('domains'),
    });
  };

  const applyCsvImport = async () => {
    if (!csvRows) return;
    const dataRows = csvHasHeader ? csvRows.slice(1) : csvRows;
    const result = csvRowsToSnippets(dataRows, csvMapping, {
      folders: library.folders,
      tags: library.tags,
    });
    await onApplyImport({
      folders: result.folders,
      tags: result.tags,
      snippets: result.snippets,
      replace: false,
    });
    notify(`Imported ${result.snippets.length} snippet(s)${result.skipped ? `, skipped ${result.skipped}` : ''}.`, 'success');
    setCsvRows(null);
  };

  const columnOptions = (csvHasHeader ? csvHeader : (csvRows?.[0] ?? [])).map((h, i) => ({
    label: csvHasHeader ? h || `Column ${i + 1}` : `Column ${i + 1}`,
    value: i,
  }));

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2 dark:border-neutral-800">
        <button onClick={onBack} aria-label="Back" className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <IconChevronLeft />
        </button>
        <h1 className="text-sm font-bold">Backup &amp; data</h1>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto p-4 text-sm">
        <section className="space-y-2">
          <h2 className="text-[11px] font-bold uppercase tracking-wide text-neutral-400">Storage</h2>
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
            <div className={`h-full ${usagePct >= 80 ? 'bg-red-500' : 'bg-indigo-500'}`} style={{ width: `${usagePct}%` }} />
          </div>
          <p className="text-xs text-neutral-500">
            {(library.usage.bytesInUse / 1024).toFixed(1)} KB used ({usagePct}%){usagePct >= 80 ? ' — nearly full. Export a backup or remove large snippets.' : ''}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-[11px] font-bold uppercase tracking-wide text-neutral-400">JSON backup</h2>
          <div className="flex gap-2">
            <Button variant="primary" onClick={exportJson}>Export JSON</Button>
            <label className="inline-flex cursor-pointer items-center rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-semibold hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700">
              Import JSON
              <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onJsonFile(e.target.files[0])} />
            </label>
          </div>

          {jsonPreview ? (
            <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
              <p className="text-xs">
                {jsonPreview.snippetCount} snippets, {jsonPreview.folderCount} folders, {jsonPreview.tagCount} tags.
                {jsonPreview.conflictCount > 0 ? <span className="font-semibold text-amber-600"> {jsonPreview.conflictCount} conflict(s).</span> : null}
              </p>
              {jsonPreview.conflictCount > 0 ? (
                <div className="mt-2">
                  <span className="mb-1 block text-[11px] font-semibold">On conflict:</span>
                  <div className="flex flex-col gap-1 text-xs">
                    {(['keep', 'replace', 'copy'] as ImportStrategy[]).map((s) => (
                      <label key={s} className="flex items-center gap-2">
                        <input type="radio" name="strategy" checked={strategy === s} onChange={() => setStrategy(s)} />
                        {s === 'keep' ? 'Keep existing' : s === 'replace' ? 'Replace existing' : 'Import as copy'}
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}
              <label className="mt-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={includeSettings} onChange={(e) => setIncludeSettings(e.target.checked)} />
                Also import settings
              </label>
              <div className="mt-3 flex gap-2">
                <Button variant="primary" onClick={applyJsonImport}>Apply import</Button>
                <Button variant="ghost" onClick={() => { setJsonBundle(null); setJsonPreview(null); }}>Cancel</Button>
              </div>
            </div>
          ) : null}
        </section>

        <section className="space-y-2">
          <h2 className="text-[11px] font-bold uppercase tracking-wide text-neutral-400">CSV (migrate from other tools)</h2>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={exportCsv}>Export CSV</Button>
            <label className="inline-flex cursor-pointer items-center rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-semibold hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700">
              Import CSV
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && onCsvFile(e.target.files[0])} />
            </label>
          </div>
          <p className="text-[11px] text-neutral-500">Columns: {CSV_COLUMNS.join(', ')}</p>

          {csvRows ? (
            <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
              <label className="mb-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={csvHasHeader} onChange={(e) => setCsvHasHeader(e.target.checked)} />
                First row is a header
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(['name', 'shortcut', 'content', 'folder', 'tags', 'domains'] as const).map((key) => (
                  <label key={key} className="flex flex-col gap-1">
                    <span className="capitalize text-neutral-500">{key}{key === 'content' ? ' *' : ''}</span>
                    <select
                      className="rounded border border-neutral-300 bg-white px-1 py-1 dark:border-neutral-700 dark:bg-neutral-900"
                      value={csvMapping[key] ?? ''}
                      onChange={(e) => setCsvMapping({ ...csvMapping, [key]: e.target.value === '' ? undefined : Number(e.target.value) })}
                    >
                      <option value="">—</option>
                      {columnOptions.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-neutral-500">
                Preview: {(csvHasHeader ? csvRows.length - 1 : csvRows.length)} row(s) to import.
              </p>
              <div className="mt-3 flex gap-2">
                <Button variant="primary" onClick={applyCsvImport} disabled={csvMapping.content == null}>Import rows</Button>
                <Button variant="ghost" onClick={() => setCsvRows(null)}>Cancel</Button>
              </div>
            </div>
          ) : null}
        </section>

        <section className="space-y-2">
          <h2 className="text-[11px] font-bold uppercase tracking-wide text-red-500">Danger zone</h2>
          <p className="text-xs text-neutral-500">Type RESET to erase all snippets, folders, tags, and settings. This cannot be undone and creates no remote backup.</p>
          <div className="flex gap-2">
            <input className={inputClass} placeholder="RESET" value={resetText} onChange={(e) => setResetText(e.target.value)} aria-label="Type RESET to confirm" />
            <Button
              variant="danger"
              disabled={resetText !== 'RESET'}
              onClick={async () => {
                await onReset();
                setResetText('');
                notify('All data was reset.', 'success');
              }}
            >
              Reset all data
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
