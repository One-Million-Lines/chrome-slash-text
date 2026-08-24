import { useState } from 'react';
import type { Settings } from '@/src/domain/models';
import { APP_VERSION } from '@/src/version';
import { Field, inputClass, Toggle } from './ui';
import { IconChevronLeft } from './Icons';

const FEEDBACK_API_URL = 'https://api.onemillionlines.com/api/extension-feedback';
type FeedbackType = 'bug' | 'suggestion' | 'praise' | 'other';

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
  const [feedbackOpen, setFeedbackOpen] = useState(false);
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
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                className="rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
              >
                Feedback
              </button>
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
      {feedbackOpen ? <FeedbackModal onClose={() => setFeedbackOpen(false)} /> : null}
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

function FeedbackModal({ onClose }: { onClose: () => void }) {
  const [type, setType] = useState<FeedbackType>('bug');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const submit = async () => {
    const text = description.trim();
    if (!text) {
      setError('Please describe your feedback.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(FEEDBACK_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          extension: 'slashtext',
          version: APP_VERSION,
          type,
          description: text,
          honeypot,
          timestamp: new Date().toISOString(),
        }),
      });
      if (!response.ok) throw new Error('Request failed');
      setSuccess(true);
      setDescription('');
      setHoneypot('');
    } catch {
      setError('Could not send feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/55 p-4"
      onClick={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xl dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-base font-bold">Send feedback</div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Help improve SlashText</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            Close
          </button>
        </div>

        {success ? (
          <p className="mt-4 text-sm text-emerald-600 dark:text-emerald-400">
            Thanks — your feedback was sent.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            <Field label="Feedback type">
              <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as FeedbackType)}>
                <option value="bug">Bug report</option>
                <option value="suggestion">Suggestion</option>
                <option value="praise">Praise</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Description">
              <textarea
                className={`${inputClass} min-h-28 resize-y`}
                placeholder="Describe your feedback…"
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <label className="absolute left-[-9999px] h-0 overflow-hidden opacity-0" aria-hidden="true">
              Leave this empty
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </label>
            {error ? <p className="text-xs text-red-600 dark:text-red-400">{error}</p> : null}
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2">
          {success ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-semibold hover:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:hover:bg-neutral-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitting ? 'Sending…' : 'Send feedback'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
