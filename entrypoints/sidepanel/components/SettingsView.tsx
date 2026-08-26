import { useState } from 'react';
import type { Settings } from '@/src/domain/models';
import { APP_VERSION } from '@/src/version';
import { t } from '@/src/utils/i18n';
import { Field, inputClass, Toggle } from './ui';
import { IconChevronLeft } from './Icons';

const FEEDBACK_API_URL = 'https://api.onemillionlines.com/api/extension-feedback';
type FeedbackType = 'bug' | 'suggestion' | 'praise' | 'other';

const NAMED_DELIMITERS: Array<{ labelKey: string; char: string }> = [
  { labelKey: 'settingsDelimiterSpace', char: ' ' },
  { labelKey: 'settingsDelimiterEnter', char: '\n' },
  { labelKey: 'settingsDelimiterTab', char: '\t' },
  { labelKey: 'settingsDelimiterPeriod', char: '.' },
  { labelKey: 'settingsDelimiterComma', char: ',' },
  { labelKey: 'settingsDelimiterSemicolon', char: ';' },
  { labelKey: 'settingsDelimiterColon', char: ':' },
  { labelKey: 'settingsDelimiterExclamation', char: '!' },
  { labelKey: 'settingsDelimiterQuestion', char: '?' },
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
        <button onClick={onBack} aria-label={t('commonBack')} className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <IconChevronLeft />
        </button>
        <h1 className="text-sm font-bold">{t('settingsTitle')}</h1>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto p-4 text-sm">
        <Section title={t('settingsGeneral')}>
          <Row label={t('settingsEnableEverywhere')}>
            <Toggle checked={settings.enabledGlobally} onChange={(v) => set({ enabledGlobally: v })} label={t('settingsEnableGlobally')} />
          </Row>
          <Field label={t('settingsLauncherCharacter')} hint={t('settingsLauncherCharacterHint')}>
            <input className={inputClass} maxLength={2} value={settings.launcherCharacter} onChange={(e) => set({ launcherCharacter: e.target.value || '/' })} />
          </Field>
          <Row label={t('settingsOpenEmpty')}>
            <Toggle checked={settings.openLauncherOnEmptyQuery} onChange={(v) => set({ openLauncherOnEmptyQuery: v })} label={t('settingsOpenEmptyToggle')} />
          </Row>
          <Row label={t('settingsChooseTab')}>
            <Toggle checked={settings.selectWithTab} onChange={(v) => set({ selectWithTab: v })} label={t('settingsSelectTab')} />
          </Row>
          <Field label={t('settingsTheme')}>
            <select className={inputClass} value={settings.theme} onChange={(e) => set({ theme: e.target.value as Settings['theme'] })}>
              <option value="system">{t('settingsThemeSystem')}</option>
              <option value="light">{t('settingsThemeLight')}</option>
              <option value="dark">{t('settingsThemeDark')}</option>
            </select>
          </Field>
          <Field label={t('settingsDensity')}>
            <select className={inputClass} value={settings.density} onChange={(e) => set({ density: e.target.value as Settings['density'] })}>
              <option value="comfortable">{t('settingsDensityComfortable')}</option>
              <option value="compact">{t('settingsDensityCompact')}</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('settingsLocale')} hint={t('settingsLocaleHint')}>
              <input className={inputClass} placeholder="en-US" value={settings.locale} onChange={(e) => set({ locale: e.target.value })} />
            </Field>
            <Field label={t('settingsTimezone')} hint={t('settingsTimezoneHint')}>
              <input className={inputClass} placeholder="Europe/Zurich" value={settings.timezone} onChange={(e) => set({ timezone: e.target.value })} />
            </Field>
          </div>
        </Section>

        <Section title={t('settingsDirectExpansion')}>
          <Field label={t('settingsDefaultExpansion')}>
            <select className={inputClass} value={settings.defaultExpansionMode} onChange={(e) => set({ defaultExpansionMode: e.target.value as Settings['defaultExpansionMode'] })}>
              <option value="launcher_only">{t('settingsExpansionLauncher')}</option>
              <option value="delimiter">{t('settingsExpansionDelimiter')}</option>
              <option value="immediate">{t('settingsExpansionImmediate')}</option>
            </select>
          </Field>
          <div>
            <span className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">{t('settingsDelimiters')}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {NAMED_DELIMITERS.map((d) => (
                <label key={d.char} className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={settings.delimiters.includes(d.char)} onChange={() => toggleDelimiter(d.char)} />
                  {t(d.labelKey)}
                </label>
              ))}
            </div>
          </div>
          <Row label={t('settingsPreserveDelimiter')}>
            <Toggle checked={settings.preserveDelimiter} onChange={(v) => set({ preserveDelimiter: v })} label={t('settingsPreserveDelimiterToggle')} />
          </Row>
          <Row label={t('settingsPreserveTab')}>
            <Toggle checked={settings.preserveTabAfterExpansion} onChange={(v) => set({ preserveTabAfterExpansion: v })} label={t('settingsPreserveTabToggle')} />
          </Row>
          <Row label={t('settingsCaseSensitiveNew')}>
            <Toggle checked={settings.defaultCaseSensitive} onChange={(v) => set({ defaultCaseSensitive: v })} label={t('settingsCaseSensitiveDefault')} />
          </Row>
        </Section>

        <Section title={t('settingsPrivacySites')}>
          <Row label={t('settingsDisableTelephone')}>
            <Toggle checked={settings.disableInTelephoneFields} onChange={(v) => set({ disableInTelephoneFields: v })} label={t('settingsDisableTelephone')} />
          </Row>
          <Row label={t('settingsDisableEmailAddress')}>
            <Toggle checked={settings.disableInEmailFields} onChange={(v) => set({ disableInEmailFields: v })} label={t('settingsDisableEmailFields')} />
          </Row>
          <Row label={t('settingsDisableNumeric')}>
            <Toggle checked={settings.disableInNumericFields} onChange={(v) => set({ disableInNumericFields: v })} label={t('settingsDisableNumeric')} />
          </Row>
          <div>
            <span className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">{t('settingsDisabledSites')}</span>
            {settings.disabledHosts.length === 0 ? (
              <p className="text-xs text-neutral-400">{t('settingsDisabledSitesEmpty')}</p>
            ) : (
              <ul className="space-y-1">
                {settings.disabledHosts.map((host) => (
                  <li key={host} className="flex items-center justify-between rounded bg-neutral-100 px-2 py-1 text-xs dark:bg-neutral-800">
                    <span>{host}</span>
                    <button onClick={() => removeHost(host)} className="text-neutral-500 hover:text-red-500" aria-label={t('settingsReenableHost', host)}>
                      {t('commonRemove')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button onClick={onClearPauses} className="rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700">
            {t('settingsClearPauses')}
          </button>
        </Section>

        <Section title={t('settingsAbout')}>
          <div className="space-y-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">SlashText</span>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                v{APP_VERSION}
              </span>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              {t('settingsAboutDescription')}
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
                {t('settingsFeedback')}
              </button>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              {t('settingsProjectPrefix')}{' '}
              <a
                href="https://onemillionlines.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                OneMillionLines
              </a>{' '}
              {t('settingsProjectSuffix')}
            </p>
          </div>
        </Section>

        <p className="pb-4 text-center text-[11px] text-neutral-400">
          {t('settingsLocalFooter')}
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
      setError(t('feedbackRequired'));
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
      if (!response.ok) throw new Error(t('feedbackRequestFailed'));
      setSuccess(true);
      setDescription('');
      setHoneypot('');
    } catch {
      setError(t('feedbackSendFailed'));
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
            <div className="text-base font-bold">{t('feedbackTitle')}</div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">{t('feedbackSubtitle')}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            {t('commonClose')}
          </button>
        </div>

        {success ? (
          <p className="mt-4 text-sm text-emerald-600 dark:text-emerald-400">
            {t('feedbackSuccess')}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            <Field label={t('feedbackType')}>
              <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as FeedbackType)}>
                <option value="bug">{t('feedbackBug')}</option>
                <option value="suggestion">{t('feedbackSuggestion')}</option>
                <option value="praise">{t('feedbackPraise')}</option>
                <option value="other">{t('feedbackOther')}</option>
              </select>
            </Field>
            <Field label={t('feedbackDescription')}>
              <textarea
                className={`${inputClass} min-h-28 resize-y`}
                placeholder={t('feedbackPlaceholder')}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <label className="absolute left-[-9999px] h-0 overflow-hidden opacity-0" aria-hidden="true">
              {t('feedbackHoneypot')}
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
              {t('commonDone')}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-semibold hover:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:hover:bg-neutral-700"
              >
                {t('commonCancel')}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitting ? t('feedbackSending') : t('feedbackSend')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
