import type { FillField } from '@/src/domain/models';
import { t } from '@/src/utils/i18n';
import { Button, inputClass, Toggle } from './ui';
import { IconTrash, IconPlus } from './Icons';

export function FieldsEditor({
  fields,
  onChange,
}: {
  fields: FillField[];
  onChange: (fields: FillField[]) => void;
}) {
  const update = (index: number, next: FillField) => {
    onChange(fields.map((f, i) => (i === index ? next : f)));
  };
  const remove = (index: number) => onChange(fields.filter((_, i) => i !== index));

  const add = (kind: 'input' | 'select') => {
    const key = `field_${fields.length + 1}`;
    const common = { key, label: t('fieldsDefaultTextLabel', fields.length + 1), required: false };
    const field: FillField =
      kind === 'input'
        ? { kind: 'input', ...common, multiline: false }
        : { kind: 'select', ...common, options: [{ label: t('fieldsDefaultOptionLabel'), value: t('fieldsDefaultOptionLabel') }] };
    onChange([...fields, field]);
  };

  return (
    <div className="space-y-3">
      {fields.length === 0 ? (
        <p className="text-xs text-neutral-500">
          {t('fieldsNoFields')}{' '}
          <code className="rounded bg-neutral-100 px-1 dark:bg-neutral-800">{'{{input:key}}'}</code>.
        </p>
      ) : null}

      {fields.map((field, index) => (
        <div key={index} className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-neutral-400">
              {field.kind === 'input' ? t('fieldsTextField') : t('fieldsDropdown')}
            </span>
            <button
              onClick={() => remove(index)}
              aria-label={t('fieldsRemoveField')}
              className="text-neutral-400 hover:text-red-500"
            >
              <IconTrash width={14} height={14} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[11px] text-neutral-500">{t('fieldsKey')}</span>
              <input
                className={inputClass}
                value={field.key}
                onChange={(e) =>
                  update(index, { ...field, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })
                }
                placeholder="first_name"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] text-neutral-500">{t('fieldsLabel')}</span>
              <input
                className={inputClass}
                value={field.label}
                onChange={(e) => update(index, { ...field, label: e.target.value })}
              />
            </label>
          </div>

          {field.kind === 'select' ? (
            <div className="mt-2">
              <span className="mb-1 block text-[11px] text-neutral-500">{t('fieldsOptions')}</span>
              <textarea
                className={`${inputClass} min-h-16`}
                value={field.options.map((o) => o.label).join('\n')}
                onChange={(e) => {
                  const options = e.target.value
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean)
                    .map((l) => ({ label: l, value: l }));
                  update(index, {
                    ...field,
                    options: options.length
                      ? options
                      : [{ label: t('fieldsDefaultOptionLabel'), value: t('fieldsDefaultOptionLabel') }],
                  });
                }}
              />
            </div>
          ) : (
            <label className="mt-2 block">
              <span className="mb-1 block text-[11px] text-neutral-500">{t('fieldsPlaceholder')}</span>
              <input
                className={inputClass}
                value={field.placeholder ?? ''}
                onChange={(e) => update(index, { ...field, placeholder: e.target.value })}
              />
            </label>
          )}

          <div className="mt-2 flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
              <Toggle
                checked={field.required}
                onChange={(v) => update(index, { ...field, required: v })}
                label={t('fieldsRequired')}
              />
              {t('fieldsRequired')}
            </label>
            {field.kind === 'input' ? (
              <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
                <Toggle
                  checked={field.multiline}
                  onChange={(v) => update(index, { ...field, multiline: v })}
                  label={t('fieldsMultiline')}
                />
                {t('fieldsMultiline')}
              </label>
            ) : null}
          </div>
        </div>
      ))}

      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => add('input')}>
          <IconPlus width={14} height={14} /> {t('fieldsTextField')}
        </Button>
        <Button variant="secondary" onClick={() => add('select')}>
          <IconPlus width={14} height={14} /> {t('fieldsDropdown')}
        </Button>
      </div>
    </div>
  );
}
