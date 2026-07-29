import { useEffect, useState } from 'react';
import { actions, getActiveHost } from '@/src/ui/actions';
import type { SiteState } from '@/src/messaging/messages';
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
    notify(paused ? 'Paused for this session.' : 'Resumed.', 'info');
  };

  const setDisabled = async (disabled: boolean) => {
    if (!host) return;
    const next = await actions.setDisabled(host, disabled);
    setState(next);
    notify(disabled ? 'Disabled on this site.' : 'Enabled on this site.', 'info');
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2 dark:border-neutral-800">
        <button onClick={onBack} aria-label="Back" className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <IconChevronLeft />
        </button>
        <h1 className="text-sm font-bold">Site controls</h1>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
        {loading ? (
          <p className="text-neutral-500">Loading…</p>
        ) : !host ? (
          <p className="text-neutral-500">Open a website tab to control SlashText for that site. Browser pages such as chrome:// are unsupported.</p>
        ) : (
          <>
            <div className="rounded-lg bg-neutral-100 px-3 py-2 dark:bg-neutral-800">
              <span className="text-xs text-neutral-500">Current site</span>
              <div className="font-semibold">{host}</div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Pause for this session</div>
                <p className="text-xs text-neutral-500">Temporary. Clears when the browser closes.</p>
              </div>
              <Toggle checked={state?.paused ?? false} onChange={setPaused} label="Pause for session" />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Disable permanently here</div>
                <p className="text-xs text-neutral-500">Overrides all snippets on {host}.</p>
              </div>
              <Toggle checked={state?.disabled ?? false} onChange={setDisabled} label="Disable on this site" />
            </div>

            <Button variant="secondary" onClick={async () => { await actions.clearPauses(); notify('Cleared temporary pauses.', 'info'); if (host) setState(await actions.getSiteState(host)); }}>
              Clear all temporary pauses
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
