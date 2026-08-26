import { useState, useRef, useEffect } from 'react';
import { t } from '@/src/utils/i18n';
import { IconChevronDown } from './Icons';

const TOKENS: Array<{ groupKey: string; items: Array<{ labelKey: string; token: string }> }> = [
  {
    groupKey: 'tokenGroupDynamic',
    items: [
      { labelKey: 'tokenCursorPosition', token: '{{cursor}}' },
      { labelKey: 'tokenSelectedText', token: '{{selection}}' },
    ],
  },
  {
    groupKey: 'tokenGroupDateTime',
    items: [
      { labelKey: 'tokenDateYmd', token: '{{date:YYYY-MM-DD}}' },
      { labelKey: 'tokenTimeHm', token: '{{time:HH:mm}}' },
      { labelKey: 'tokenDateTime', token: '{{datetime:YYYY-MM-DD HH:mm}}' },
    ],
  },
  {
    groupKey: 'tokenGroupPage',
    items: [
      { labelKey: 'tokenPageTitle', token: '{{page:title}}' },
      { labelKey: 'tokenPageUrl', token: '{{page:url}}' },
    ],
  },
  {
    groupKey: 'tokenGroupFillIn',
    items: [
      { labelKey: 'tokenTextField', token: '{{input:field_name}}' },
      { labelKey: 'tokenDropdownField', token: '{{select:field_name}}' },
    ],
  },
  {
    groupKey: 'tokenGroupNested',
    items: [{ labelKey: 'tokenInsertSnippetShortcut', token: '{{snippet:shortcut}}' }],
  },
];

export function TokenMenu({ onInsert }: { onInsert: (token: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2 py-1 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
      >
        {t('tokenMenuInsert')}
        <IconChevronDown width={12} height={12} />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 max-h-72 w-56 overflow-y-auto rounded-lg border border-neutral-200 bg-white p-1 shadow-xl dark:border-neutral-700 dark:bg-neutral-900"
        >
          {TOKENS.map((group) => (
            <div key={group.groupKey}>
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                {t(group.groupKey)}
              </div>
              {group.items.map((item) => (
                <button
                  key={item.token}
                  role="menuitem"
                  onClick={() => {
                    onInsert(item.token);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  <span>{t(item.labelKey)}</span>
                  <code className="text-[10px] text-neutral-400">{item.token.replace(/\{\{|\}\}/g, '')}</code>
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
