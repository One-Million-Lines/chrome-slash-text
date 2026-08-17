import type { Settings } from '@/src/domain/models';
import { APP_VERSION } from '@/src/version';
import { Field, inputClass, Toggle } from './ui';
import { IconChevronLeft } from './Icons';

const NAMED_DELIMITERS: Array<{ label: string; char: string }> = [
  { label: 'Space', char: ' ' },
  { label: 'Enter', char: '\n' },
  { label: 'Tab', char: '\t' },
  { label: 'Period .', char: '.' },
  { label: 'Comma ,', char: ',' },
  { label: 'Semicolon ;', char: ';' },
  { label: 'Colon :', char: ':' },
  { label: 'Exclamation !', char: '!' },
  { label: 'Question ?', char: '?' },
];

export function SettingsView({
  settings,
  onSave,
  onClearPauses,
  onBack,
}: {
  settings: Settings;
  onSave: (settings: Settings) => void;
  onClearPauses: () => void;
  onBack: () => void;
}) {
  const set = (partial: Partial<Settings>) => onSave({ ...settings, ...partial });

  const toggleDelimiter = (char: string) => {
    const has = settings.delimiters.includes(char);
    set({
      delimiters: has ? settings.delimiters.filter((d) => d !== char) : [...settings.delimiters, char],
    });
  };

  const removeHost = (host: string) => set({ disabledHosts: settings.disabledHosts.filter((h) => h !== host) });

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2 dark:border-neutral-800">
        <button onClick={onBack} aria-label="Back" className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <IconChevronLeft />
        </button>
        <h1 className="text-sm font-bold">Settings</h1>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto p-4 text-sm">
        <Section title="General">
          <Row label="Enable SlashText everywhere">
            <Toggle checked={settings.enabledGlobally} onChange={(v) => set({ enabledGlobally: v })} label="Enable globally" />
          </Row>
          <Field label="Launcher character" hint="The key that opens the launcher. Default is /.">
            <input className={inputClass} maxLength={2} value={settings.launcherCharacter} onChange={(e) => set({ launcherCharacter: e.target.value || '/' })} />
          </Field>
          <Row label="Open launcher on empty query">
            <Toggle checked={settings.openLauncherOnEmptyQuery} onChange={(v) => set({ openLauncherOnEmptyQuery: v })} label="Open on empty query" />
          </Row>
          <Row label="Choose result with Tab">
            <Toggle checked={settings.selectWithTab} onChange={(v) => set({ selectWithTab: v })} label="Select with Tab" />
          </Row>
          <Field label="Theme">
            <select className={inputClass} value={settings.theme} onChange={(e) => set({ theme: e.target.value as Settings['theme'] })}>
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </Field>
          <Field label="Density">
            <select className={inputClass} value={settings.density} onChange={(e) => set({ density: e.target.value as Settings['density'] })}>
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Locale" hint="Blank = browser default">
              <input className={inputClass} placeholder="en-US" value={settings.locale} onChange={(e) => set({ locale: e.target.value })} />
            </Field>
            <Field label="Timezone" hint="Blank = system">
              <input className={inputClass} placeholder="Europe/Zurich" value={settings.timezone} onChange={(e) => set({ timezone: e.target.value })} />
            </Field>
          </div>
        </Section>

        <Section title="Direct expansion">
          <Field label="Default expansion mode for new snippets">
            <select className={inputClass} value={settings.defaultExpansionMode} onChange={(e) => set({ defaultExpansionMode: e.target.value as Settings['defaultExpansionMode'] })}>
              <option value="launcher_only">Launcher only</option>
              <option value="delimiter">Delimiter</option>
              <option value="immediate">Immediate</option>
            </select>
          </Field>
          <div>
            <span className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">Delimiters</span>
            <div className="grid grid-cols-3 gap-1.5">
              {NAMED_DELIMITERS.map((d) => (
                <label key={d.char} className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={settings.delimiters.includes(d.char)} onChange={() => toggleDelimiter(d.char)} />
                  {d.label}
                </label>
              ))}
            </div>
          </div>
          <Row label="Preserve the delimiter after expansion">
            <Toggle checked={settings.preserveDelimiter} onChange={(v) => set({ preserveDelimiter: v })} label="Preserve delimiter" />
          </Row>
          <Row label="Preserve Tab after expansion">
            <Toggle checked={settings.preserveTabAfterExpansion} onChange={(v) => set({ preserveTabAfterExpansion: v })} label="Preserve Tab" />
          </Row>
          <Row label="New snippets are case sensitive">
            <Toggle checked={settings.defaultCaseSensitive} onChange={(v) => set({ defaultCaseSensitive: v })} label="Case sensitive default" />
          </Row>
        </Section>

        <Section title="Privacy & sites">
          <Row label="Disable in telephone fields">
            <Toggle checked={settings.disableInTelephoneFields} onChange={(v) => set({ disableInTelephoneFields: v })} label="Disable in telephone fields" />
          </Row>
          <Row label="Disable in email-address fields">
            <Toggle checked={settings.disableInEmailFields} onChange={(v) => set({ disableInEmailFields: v })} label="Disable in email fields" />
          </Row>
          <Row label="Disable in numeric fields">
            <Toggle checked={settings.disableInNumericFields} onChange={(v) => set({ disableInNumericFields: v })} label="Disable in numeric fields" />
          </Row>
          <div>
            <span className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">Permanently disabled sites</span>
            {settings.disabledHosts.length === 0 ? (
              <p className="text-xs text-neutral-400">None. Use “Site controls” to disable the current site.</p>
            ) : (
              <ul className="space-y-1">
                {settings.disabledHosts.map((host) => (
                  <li key={host} className="flex items-center justify-between rounded bg-neutral-100 px-2 py-1 text-xs dark:bg-neutral-800">
                    <span>{host}</span>
                    <button onClick={() => removeHost(host)} className="text-neutral-500 hover:text-red-500" aria-label={`Re-enable ${host}`}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button onClick={onClearPauses} className="rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700">
            Clear all temporary pauses
          </button>
        </Section>

        <Section title="About">
          <div className="space-y-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">SlashText</span>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                v{APP_VERSION}
              </span>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              SlashText is free and open source. Browse the code, report issues, or contribute on GitHub.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href="https://github.com/One-Million-Lines"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
              >
                GitHub
              </a>
              <a
                href="https://onemillionlines.com"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
              >
                OneMillionLines
              </a>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Part of the{' '}
              <a
                href="https://onemillionlines.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                OneMillionLines
              </a>{' '}
              project. Try all our tools — they're free and open source.
            </p>
          </div>
        </Section>

        <p className="pb-4 text-center text-[11px] text-neutral-400">
          SlashText stores everything locally. No account, no servers, no tracking.
        </p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[11px] font-bold uppercase tracking-wide text-neutral-400">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-neutral-700 dark:text-neutral-300">{label}</span>
      {children}
    </div>
  );
}
