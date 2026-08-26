import { useEffect, useState } from 'react';
import { actions, getActiveHost } from '@/src/ui/actions';
import type { SiteState } from '@/src/messaging/messages';
import { t } from '@/src/utils/i18n';
import { Button, Toggle } from './ui';
import { IconChevronLeft } from './Icons';

export function SiteControls({ onBack, notify }: { onBack: () => void; notify: (m: string, k?: 'info' | 'success' | 'error') => void }) {
  const [host, setHost] = useState<string>('');
  const [state, setState] = useState<SiteState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const h = await getActiveHost();
      setHost(h);
      if (h) {
        try {
          setState(await actions.getSiteState(h));
        } catch {
          setState({ host: h, paused: false, disabled: false });
        }
      }
      setLoading(false);
    })();
  }, []);

  const setPaused = async (paused: boolean) => {
    if (!host) return;
    const next = await actions.setPaused(host, paused);
    setState(next);
    notify(paused ? t('toastPausedSession') : t('toastResumed'), 'info');
  };

  const setDisabled = async (disabled: boolean) => {
    if (!host) return;
    const next = await actions.setDisabled(host, disabled);
    setState(next);
    notify(disabled ? t('toastDisabledSite') : t('toastEnabledSite'), 'info');
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2 dark:border-neutral-800">
        <button onClick={onBack} aria-label={t('commonBack')} className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <IconChevronLeft />
        </button>
        <h1 className="text-sm font-bold">{t('siteTitle')}</h1>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
        {loading ? (
          <p className="text-neutral-500">{t('commonLoading')}</p>
        ) : !host ? (
          <p className="text-neutral-500">{t('siteOpenWebsite')}</p>
        ) : (
          <>
            <div className="rounded-lg bg-neutral-100 px-3 py-2 dark:bg-neutral-800">
              <span className="text-xs text-neutral-500">{t('siteCurrentSite')}</span>
              <div className="font-semibold">{host}</div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">{t('sitePauseSession')}</div>
                <p className="text-xs text-neutral-500">{t('sitePauseDescription')}</p>
              </div>
              <Toggle checked={state?.paused ?? false} onChange={setPaused} label={t('sitePauseToggle')} />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">{t('siteDisablePermanent')}</div>
                <p className="text-xs text-neutral-500">{t('siteDisableDescription', host)}</p>
              </div>
              <Toggle checked={state?.disabled ?? false} onChange={setDisabled} label={t('siteDisableToggle')} />
            </div>

            <Button variant="secondary" onClick={async () => { await actions.clearPauses(); notify(t('toastClearedTemporaryPauses'), 'info'); if (host) setState(await actions.getSiteState(host)); }}>
              {t('settingsClearPauses')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
